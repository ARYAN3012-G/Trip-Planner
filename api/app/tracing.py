"""Optional Langfuse tracing. Every helper is a no-op when keys are missing or Langfuse fails:
tracing must never break trip planning."""

from __future__ import annotations

import logging
from collections.abc import Iterator
from contextlib import contextmanager
from typing import Any

from .config import Settings

log = logging.getLogger(__name__)

_client: Any = None
_client_key: tuple[str, str, str] | None = None


def get_client(s: Settings) -> Any:
    """Langfuse client for these settings, or None if tracing is off."""
    global _client, _client_key
    if not (s.langfuse_public_key and s.langfuse_secret_key):
        return None
    key = (s.langfuse_public_key, s.langfuse_secret_key, s.langfuse_host)
    if _client_key != key:
        try:
            from langfuse import Langfuse

            _client = Langfuse(public_key=key[0], secret_key=key[1], base_url=key[2] or None,
                               environment=s.app_env)
            _client_key = key
        except Exception as e:
            log.warning("Langfuse disabled: %s", e)
            _client, _client_key = None, key
    return _client


@contextmanager
def observation(s: Settings, name: str, as_type: str = "span", **kw: Any) -> Iterator[Any]:
    """Context manager yielding a Langfuse observation, or None when tracing is off."""
    client = get_client(s)
    if client is None:
        yield None
        return
    try:
        cm = client.start_as_current_observation(name=name, as_type=as_type, **kw)
        obs = cm.__enter__()
    except Exception as e:
        log.warning("Langfuse observation failed: %s", e)
        yield None
        return
    try:
        yield obs
    except BaseException as e:
        safe_update(obs, level="ERROR", status_message=f"{type(e).__name__}: {str(e)[:300]}")
        cm.__exit__(type(e), e, e.__traceback__)
        raise
    else:
        cm.__exit__(None, None, None)


def safe_update(obs: Any, **kw: Any) -> None:
    if obs is None:
        return
    try:
        obs.update(**kw)
    except Exception as e:
        log.debug("Langfuse update failed: %s", e)


def update_generation(s: Settings, **kw: Any) -> None:
    """Add details (e.g. token usage) to the generation currently open, if any."""
    client = get_client(s)
    if client is None:
        return
    try:
        client.update_current_generation(**kw)
    except Exception as e:
        log.debug("Langfuse update failed: %s", e)


def langgraph_callbacks(s: Settings) -> list[Any]:
    """LangChain callback that turns each graph step into a span."""
    if get_client(s) is None:
        return []
    try:
        from langfuse.langchain import CallbackHandler

        return [CallbackHandler(public_key=s.langfuse_public_key)]
    except Exception as e:
        log.warning("Langfuse LangGraph callback unavailable: %s", e)
        return []


def flush(s: Settings) -> None:
    client = get_client(s)
    if client is not None:
        try:
            client.flush()
        except Exception as e:
            log.debug("Langfuse flush failed: %s", e)
