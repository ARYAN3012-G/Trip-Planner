"""Shared bits for the GPU scripts (train_sft.py, train_dpo.py, generate_eval.py).

These run in the training venv (torch, transformers, peft, trl), not the API venv.
"""

from __future__ import annotations

import json
import os
from pathlib import Path

# Hub kernels (Liger etc.) need Triton, which this Windows setup does not have; use plain PyTorch.
os.environ.setdefault("USE_HUB_KERNELS", "NO")

import torch  # noqa: E402
from transformers import AutoModelForCausalLM, AutoTokenizer, BitsAndBytesConfig  # noqa: E402

ROOT = Path(__file__).resolve().parent
DATA = ROOT / "data"
# Checkpoints are big: keep them out of OneDrive and git.
RUNS = Path(os.environ.get("TRIPPILOT_RUNS", Path(os.environ.get("LOCALAPPDATA", Path.home())) / "trippilot" / "runs"))
DEFAULT_MODEL = "Qwen/Qwen3-1.7B"
END = "<|im_end|>\n"


def read_jsonl(path: Path) -> list[dict]:
    return [json.loads(line) for line in path.read_text(encoding="utf-8").splitlines() if line.strip()]


def load_tokenizer(model_name: str):
    tok = AutoTokenizer.from_pretrained(model_name)
    if tok.pad_token is None:
        tok.pad_token = tok.eos_token
    return tok


def prompt_text(tok, messages: list[dict]) -> str:
    """System + user turn, ending where the assistant's answer starts (thinking turned off)."""
    return tok.apply_chat_template(messages, tokenize=False, add_generation_prompt=True, enable_thinking=False)


def load_4bit(model_name: str):
    """The base model in 4-bit (QLoRA), so a 1.7B-4B model trains in 8 GB of GPU memory."""
    quant = BitsAndBytesConfig(load_in_4bit=True, bnb_4bit_quant_type="nf4",
                               bnb_4bit_compute_dtype=torch.bfloat16, bnb_4bit_use_double_quant=True)
    return AutoModelForCausalLM.from_pretrained(model_name, quantization_config=quant, dtype=torch.bfloat16,
                                                device_map={"": 0}, attn_implementation="sdpa")


def load_bf16(model_name: str):
    """The base model unquantised, for faster generation (a 1.7B model fits in 8 GB as bf16)."""
    return AutoModelForCausalLM.from_pretrained(model_name, dtype=torch.bfloat16, device_map={"": 0},
                                                attn_implementation="sdpa")
