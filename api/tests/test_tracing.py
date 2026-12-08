from app import tracing
from app.config import Settings


class Exploding:
    def start_as_current_observation(self, **kw):
        raise RuntimeError("langfuse down")

    def update_current_generation(self, **kw):
        raise RuntimeError("langfuse down")

    def flush(self):
        raise RuntimeError("langfuse down")


def test_tracing_off_without_keys():
    s = Settings(_env_file=None)
    assert tracing.get_client(s) is None
    with tracing.observation(s, "x") as obs:
        assert obs is None
    assert tracing.langgraph_callbacks(s) == []


def test_broken_langfuse_never_breaks_the_app(monkeypatch):
    s = Settings(_env_file=None)
    monkeypatch.setattr(tracing, "get_client", lambda s: Exploding())
    with tracing.observation(s, "x") as obs:
        assert obs is None
    tracing.update_generation(s, usage_details={"input": 1})
    tracing.flush(s)
