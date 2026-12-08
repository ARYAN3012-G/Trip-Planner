"""LLM access: JSON out, validated with pydantic, Gemini first and Groq as backup.

A provider is any callable (system, user) -> raw text. If a provider raises (rate limit,
outage, missing key) the next one is tried. If its JSON fails validation it gets one retry
with the validation error, then the next provider is tried.
"""

from __future__ import annotations

import json
import logging
import re
import time
from collections.abc import Callable
from typing import TypeVar

from pydantic import BaseModel, ValidationError

from . import tracing
from .config import Settings

log = logging.getLogger(__name__)

T = TypeVar("T", bound=BaseModel)
ProviderFn = Callable[[str, str], str]


class LLMError(RuntimeError):
    """Every provider failed."""


def extract_json(text: str) -> str:
    """Return the JSON object in a reply, tolerating ```json fences or leading prose."""
    text = text.strip()
    fence = re.search(r"```(?:json)?\s*(.*?)```", text, re.DOTALL)
    if fence:
        text = fence.group(1).strip()
    if not text.startswith("{"):
        start, end = text.find("{"), text.rfind("}")
        if start != -1 and end > start:
            text = text[start : end + 1]
    return text


def parse_json_object(text: str) -> object:
    """Parse the first JSON value in a reply and ignore anything after it."""
    obj, _ = json.JSONDecoder().raw_decode(extract_json(text))
    return obj


def daily_quota_cooldown(e: Exception) -> float | None:
    """Seconds until a used-up daily quota resets, or None if this is not a daily-quota error."""
    msg = str(e)
    low = msg.lower()
    if not any(k in low for k in ("perday", "per day", "requests per day", "tokens per day", "(rpd)", "(tpd)")):
        return None
    m = re.search(r"retryDelay'?\"?:\s*'?\"?(\d+)s", msg)
    if m:
        return float(m.group(1))
    m = re.search(r"(?:retry|try again) in (?:(\d+)h)?(?:(\d+)m)?(?:([\d.]+)s)?", msg, re.IGNORECASE)
    if m and any(m.groups()):
        h, mi, sec = (float(x) if x else 0.0 for x in m.groups())
        return h * 3600 + mi * 60 + sec
    return 3600.0


def is_transient(e: Exception) -> bool:
    """Overload / per-minute rate-limit errors worth a short retry on the same model."""
    if daily_quota_cooldown(e) is not None:
        return False  # waiting seconds will not help; move to the next model
    msg = str(e).lower()
    return any(k in msg for k in ("503", "unavailable", "high demand", "overloaded", "429", "rate limit", "resource_exhausted"))


def retry_after(e: Exception, default: float) -> float:
    """The wait the provider asks for ("try again in 7.5s"), capped at 30 s; else `default`."""
    m = re.search(r"(?:try again|retry) in ([\d.]+)\s*(ms|s)\b", str(e), re.IGNORECASE)
    if not m:
        return default
    secs = float(m.group(1)) / (1000 if m.group(2).lower() == "ms" else 1)
    return min(max(secs, default), 30.0)


def gemini_provider(api_key: str, model: str, settings: Settings | None = None) -> ProviderFn:
    from google import genai
    from google.genai import types

    client = genai.Client(api_key=api_key)

    def call(system: str, user: str) -> str:
        resp = client.models.generate_content(
            model=model,
            contents=user,
            config=types.GenerateContentConfig(
                system_instruction=system,
                response_mime_type="application/json",
                temperature=0.6,
            ),
        )
        u = getattr(resp, "usage_metadata", None)
        if settings and u:
            tracing.update_generation(settings, usage_details={
                "input": u.prompt_token_count or 0, "output": u.candidates_token_count or 0})
        if not resp.text:
            raise LLMError("Gemini returned an empty reply")
        return resp.text

    return call


def groq_provider(api_key: str, model: str, settings: Settings | None = None) -> ProviderFn:
    from groq import Groq

    client = Groq(api_key=api_key)

    def call(system: str, user: str) -> str:
        resp = client.chat.completions.create(
            model=model,
            messages=[{"role": "system", "content": system}, {"role": "user", "content": user}],
            response_format={"type": "json_object"},
            temperature=0.6,
        )
        if settings and resp.usage:
            tracing.update_generation(settings, usage_details={
                "input": resp.usage.prompt_tokens, "output": resp.usage.completion_tokens})
        text = resp.choices[0].message.content
        if not text:
            raise LLMError("Groq returned an empty reply")
        return text

    return call


class LLM:
    def __init__(
        self,
        providers: list[tuple[str, ProviderFn]],
        retry_delays: tuple[float, ...] = (2.0, 5.0),
        settings: Settings | None = None,
    ):
        if not providers:
            raise LLMError("No AI model configured: set GEMINI_API_KEY or GROQ_API_KEY in .env")
        self.providers = providers
        self.retry_delays = retry_delays
        self.settings = settings  # for tracing; None = no tracing
        self._cooldown_until: dict[str, float] = {}  # provider -> time its daily quota resets

    def _call(self, call: ProviderFn, system: str, user: str) -> str:
        """Call one provider, retrying briefly on overload / rate-limit errors."""
        for delay in (*self.retry_delays, None):
            try:
                return call(system, user)
            except Exception as e:
                if delay is None or not is_transient(e):
                    raise
                wait = retry_after(e, delay)
                log.info("model busy, retrying in %.0fs: %s", wait, str(e)[:120])
                time.sleep(wait)
        raise AssertionError("unreachable")

    @classmethod
    def from_settings(cls, s: Settings) -> LLM:
        providers: list[tuple[str, ProviderFn]] = []
        if s.gemini_api_key:
            for model in dict.fromkeys(m for m in (s.gemini_model, s.gemini_fallback_model) if m):
                providers.append((f"gemini:{model}", gemini_provider(s.gemini_api_key, model, s)))
        if s.groq_api_key:
            providers.append((f"groq:{s.groq_model}", groq_provider(s.groq_api_key, s.groq_model, s)))
        return cls(providers, settings=s)

    def _traced_call(self, name: str, call: ProviderFn, system: str, user: str, attempt: int) -> str:
        if self.settings is None:
            return self._call(call, system, user)
        with tracing.observation(
            self.settings, f"llm {name}", as_type="generation", model=name.split(":", 1)[-1],
            input=[{"role": "system", "content": system}, {"role": "user", "content": user}],
            metadata={"provider": name, "attempt": attempt},
        ) as gen:
            raw = self._call(call, system, user)
            tracing.safe_update(gen, output=raw)
            return raw

    def json(self, system: str, user: str, model: type[T]) -> tuple[T, str]:
        """Ask for JSON matching `model`. Returns (parsed object, provider name)."""
        errors: list[str] = []
        for name, call in self.providers:
            if self._cooldown_until.get(name, 0) > time.time():
                errors.append(f"{name}: daily quota used up")
                continue
            prompt = user
            for attempt in range(2):
                try:
                    raw = self._traced_call(name, call, system, prompt, attempt + 1)
                except Exception as e:  # rate limit, network, auth: move to next provider
                    cool = daily_quota_cooldown(e)
                    if cool is not None:
                        self._cooldown_until[name] = time.time() + cool
                        log.warning("provider %s daily quota used up; skipping it for %.0f min", name, cool / 60)
                    else:
                        log.warning("provider %s failed: %s", name, str(e)[:300])
                    errors.append(f"{name}: {type(e).__name__}: {str(e)[:200]}")
                    break
                try:
                    return model.model_validate(parse_json_object(raw)), name
                except (json.JSONDecodeError, ValidationError) as e:
                    log.warning("provider %s gave invalid JSON (attempt %d): %s", name, attempt + 1, e)
                    errors.append(f"{name}: invalid JSON: {str(e)[:200]}")
                    prompt = (
                        f"{user}\n\nYour previous reply was not valid. Error:\n{str(e)[:1500]}\n"
                        "Reply again with ONLY the corrected JSON object."
                    )
        raise LLMError("All AI models failed. " + " | ".join(errors))
