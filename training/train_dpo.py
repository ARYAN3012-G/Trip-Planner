"""Stage 2 - DPO on top of the SFT adapter: prefer the plan after fixing over the first draft.

The reference model is a frozen copy of the SFT adapter (TRL makes it when given a PEFT model).
Usage:  python train_dpo.py [--epochs 1] [--beta 0.1] [--max-steps 0]
Output: <runs>/dpo/adapter
"""

from __future__ import annotations

import argparse
import json

from datasets import Dataset
from peft import PeftModel, prepare_model_for_kbit_training
from trl import DPOConfig, DPOTrainer

from ft_common import DATA, DEFAULT_MODEL, END, RUNS, load_4bit, load_tokenizer, prompt_text, read_jsonl


def to_rows(tok, examples: list[dict], max_length: int) -> tuple[list[dict], int]:
    rows, dropped = [], 0
    for e in examples:
        p = prompt_text(tok, e["prompt"])
        ch, rj = e["chosen"][0]["content"] + END, e["rejected"][0]["content"] + END
        if len(tok(p + max(ch, rj, key=len)).input_ids) > max_length:
            dropped += 1
            continue
        rows.append({"prompt": p, "chosen": ch, "rejected": rj})
    return rows, dropped


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--model", default=DEFAULT_MODEL)
    ap.add_argument("--sft", default=str(RUNS / "sft" / "adapter"))
    ap.add_argument("--epochs", type=float, default=1)
    ap.add_argument("--max-steps", type=int, default=0)
    ap.add_argument("--lr", type=float, default=5e-6)
    ap.add_argument("--beta", type=float, default=0.1)
    # Chosen and rejected go through the model together; 3584 tokens keeps the peak under 8 GB.
    ap.add_argument("--max-length", type=int, default=3584)
    ap.add_argument("--grad-accum", type=int, default=8)
    a = ap.parse_args()
    out = RUNS / "dpo"

    tok = load_tokenizer(a.model)
    train, d1 = to_rows(tok, read_jsonl(DATA / "dpo_train.jsonl"), a.max_length)
    val, d2 = to_rows(tok, read_jsonl(DATA / "dpo_val.jsonl"), a.max_length)
    print(f"DPO: {len(train)} train / {len(val)} val pairs ({d1 + d2} too long, dropped)")

    base = prepare_model_for_kbit_training(load_4bit(a.model), use_gradient_checkpointing=True)
    model = PeftModel.from_pretrained(base, a.sft, is_trainable=True)
    cfg = DPOConfig(
        output_dir=str(out), num_train_epochs=a.epochs, max_steps=a.max_steps or -1,
        per_device_train_batch_size=1, per_device_eval_batch_size=1, gradient_accumulation_steps=a.grad_accum,
        learning_rate=a.lr, lr_scheduler_type="cosine", warmup_steps=0.1, beta=a.beta,
        bf16=True, gradient_checkpointing=True, max_length=a.max_length, precompute_ref_log_probs=True,
        logging_steps=5, eval_strategy="epoch" if val and not a.max_steps else "no", save_strategy="no",
        report_to="none", seed=7,
    )
    trainer = DPOTrainer(model=model, args=cfg, train_dataset=Dataset.from_list(train),
                         eval_dataset=Dataset.from_list(val) if val else None, processing_class=tok)
    result = trainer.train()
    trainer.model.save_pretrained(out / "adapter", selected_adapters=["default"])
    tok.save_pretrained(out / "adapter")
    metrics = {"base_model": a.model, "sft_adapter": a.sft, "train_pairs": len(train), **result.metrics}
    if val and not a.max_steps:
        metrics.update(trainer.evaluate())
    (out / "adapter" / "train_metrics.json").write_text(json.dumps(metrics, indent=2), encoding="utf-8")
    print(json.dumps(metrics, indent=2))
    print(f"saved adapter to {out / 'adapter'}")


if __name__ == "__main__":
    main()
