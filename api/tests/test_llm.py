import pytest
from pydantic import BaseModel

from app.llm import LLM, LLMError, extract_json


class Thing(BaseModel):
    name: str
    n: int


def test_extract_json_handles_fences_and_prose():
    assert extract_json('```json\n{"a": 1}\n```') == '{"a": 1}'
    assert extract_json('Sure! Here it is: {"a": 1} hope it helps') == '{"a": 1}'


def test_falls_back_when_first_provider_raises():
    def broken(system, user):
        raise RuntimeError("429 rate limited")

    llm = LLM([("main", broken), ("backup", lambda s, u: '{"name": "x", "n": 1}')], retry_delays=(0, 0))
    obj, provider = llm.json("sys", "user", Thing)
    assert obj == Thing(name="x", n=1) and provider == "backup"


def test_retries_once_with_validation_error():
    calls = []

    def flaky(system, user):
        calls.append(user)
        return '{"name": "x"}' if len(calls) == 1 else '{"name": "x", "n": 2}'

    obj, _ = LLM([("main", flaky)]).json("sys", "user", Thing)
    assert obj.n == 2 and "not valid" in calls[1]


def test_all_fail_raises():
    with pytest.raises(LLMError):
        LLM([("main", lambda s, u: "not json")]).json("sys", "user", Thing)


def test_no_providers():
    with pytest.raises(LLMError):
        LLM([])


def test_ignores_text_after_the_json():
    obj, _ = LLM([("m", lambda s, u: '{"name": "x", "n": 1}\n{"extra": true}')]).json("s", "u", Thing)
    assert obj.n == 1


def test_retries_busy_model_before_moving_on():
    calls = []

    def busy_once(system, user):
        calls.append(1)
        if len(calls) == 1:
            raise RuntimeError("503 UNAVAILABLE: high demand")
        return '{"name": "x", "n": 3}'

    obj, provider = LLM([("main", busy_once), ("backup", lambda s, u: "{}")], retry_delays=(0,)).json("s", "u", Thing)
    assert obj.n == 3 and provider == "main" and len(calls) == 2


def test_does_not_retry_permanent_errors():
    calls = []

    def gone(system, user):
        calls.append(1)
        raise RuntimeError("404 NOT_FOUND model retired")

    _, provider = LLM([("main", gone), ("backup", lambda s, u: '{"name": "x", "n": 1}')], retry_delays=(0,)).json("s", "u", Thing)
    assert provider == "backup" and len(calls) == 1


GEMINI_DAILY = ("429 RESOURCE_EXHAUSTED. {'error': {'code': 429, 'message': 'Quota exceeded for metric: "
                "generate_content_free_tier_requests, limit: 20. Please retry in 4h1m4.6s.', 'details': "
                "[{'quotaId': 'GenerateRequestsPerDayPerProjectPerModel-FreeTier'}, {'retryDelay': '14464s'}]}}")
GROQ_TPM = ("Error code: 429 - Rate limit reached for model `openai/gpt-oss-120b` on tokens per minute (TPM): "
            "Limit 8000, Used 7000, Requested 2500. Please try again in 11.25s.")


def test_daily_quota_skips_the_model_until_it_resets():
    from app.llm import daily_quota_cooldown, is_transient

    assert daily_quota_cooldown(RuntimeError(GEMINI_DAILY)) == 14464
    assert not is_transient(RuntimeError(GEMINI_DAILY))
    calls = []

    def used_up(system, user):
        calls.append(1)
        raise RuntimeError(GEMINI_DAILY)

    llm = LLM([("gemini", used_up), ("groq", lambda s, u: '{"name": "x", "n": 1}')], retry_delays=(0, 0))
    assert llm.json("sys", "u", Thing)[1] == "groq"
    assert llm.json("sys", "u", Thing)[1] == "groq"
    assert len(calls) == 1  # not retried, and skipped on the second request


def test_per_minute_limit_waits_as_asked():
    from app.llm import daily_quota_cooldown, is_transient, retry_after

    e = RuntimeError(GROQ_TPM)
    assert daily_quota_cooldown(e) is None and is_transient(e)
    assert retry_after(e, 2.0) == 11.25
    assert retry_after(RuntimeError("try again in 90s"), 2.0) == 30.0
    assert retry_after(RuntimeError("503 overloaded"), 5.0) == 5.0
