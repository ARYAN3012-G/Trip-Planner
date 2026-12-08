"""Stage 1 - supervised fine-tuning (QLoRA): teach the small model to write plans that pass the checks.

Usage:  python train_sft.py [--model Qwen/Qwen3-1.7B] [--epochs 2] [--max-steps 0]
Output: <runs>/sft/adapter  (a LoRA adapter, ~70 MB)
"""

from __future__ import annotations

import argparse
import json

from datasets import Dataset
from peft import LoraConfig, prepare_model_for_kbit_training
from trl import SFTConfig, SFTTrainer

from ft_common import DATA, DEFAULT_MODEL, END, RUNS, load_4bit, load_tokenizer, prompt_text, read_jsonl


def to_rows(tok, examples: list[dict], max_length: int) -> tuple[list[dict], int]:
    rows, dropped = [], 0
    for e in examples:
        p, c = prompt_text(tok, e["messages"][:2]), e["messages"][2]["content"] + END
        if len(tok(p + c).input_ids) > max_length:
            dropped += 1
            continue
        rows.append({"prompt": p, "completion": c})
    return rows, dropped


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--model", default=DEFAULT_MODEL)
    ap.add_argument("--epochs", type=float, default=2)
    ap.add_argument("--max-steps", type=int, default=0, help="stop early (smoke test)")
    ap.add_argument("--lr", type=float, default=2e-4)
    ap.add_argument("--rank", type=int, default=16)
    ap.add_argument("--max-length", type=int, default=4608)
    ap.add_argument("--grad-accum", type=int, default=8)
    a = ap.parse_args()
    out = RUNS / "sft"

    tok = load_tokenizer(a.model)
    train, d1 = to_rows(tok, read_jsonl(DATA / "sft_train.jsonl"), a.max_length)
    val, d2 = to_rows(tok, read_jsonl(DATA / "sft_val.jsonl"), a.max_length)
    print(f"SFT: {len(train)} train / {len(val)} val examples ({d1 + d2} too long, dropped)")

    model = prepare_model_for_kbit_training(load_4bit(a.model), use_gradient_checkpointing=True)
    lora = LoraConfig(r=a.rank, lora_alpha=2 * a.rank, lora_dropout=0.05, target_modules="all-linear",
                      task_type="CAUSAL_LM")
    cfg = SFTConfig(
        output_dir=str(out), num_train_epochs=a.epochs, max_steps=a.max_steps or -1,
        per_device_train_batch_size=1, per_device_eval_batch_size=1, gradient_accumulation_steps=a.grad_accum,
        learning_rate=a.lr, lr_scheduler_type="cosine", warmup_steps=0.05, weight_decay=0.0,
        bf16=True, gradient_checkpointing=True, max_length=a.max_length, completion_only_loss=True,
        logging_steps=5, eval_strategy="epoch" if val and not a.max_steps else "no", save_strategy="no",
        report_to="none", seed=7,
    )
    trainer = SFTTrainer(model=model, args=cfg, train_dataset=Dataset.from_list(train),
                         eval_dataset=Dataset.from_list(val) if val else None,
                         processing_class=tok, peft_config=lora)
    result = trainer.train()
    trainer.model.save_pretrained(out / "adapter")
    tok.save_pretrained(out / "adapter")
    metrics = {"base_model": a.model, "train_examples": len(train), **result.metrics}
    if val and not a.max_steps:
        metrics.update(trainer.evaluate())
    (out / "adapter" / "train_metrics.json").write_text(json.dumps(metrics, indent=2), encoding="utf-8")
    print(json.dumps(metrics, indent=2))
    print(f"saved adapter to {out / 'adapter'}")


if __name__ == "__main__":
    main()
