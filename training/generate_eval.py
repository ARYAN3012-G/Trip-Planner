"""Have a model (base, or base + adapter) write a plan for every held-out test trip.

Usage:  python generate_eval.py --name base
        python generate_eval.py --name sft --adapter <runs>/sft/adapter
        python generate_eval.py --name dpo --adapter <runs>/dpo/adapter
Writes outputs/eval_<name>.jsonl; score it with score_eval.py (API venv).
"""

from __future__ import annotations

import argparse
import json
import time
from pathlib import Path

import torch
from peft import PeftModel

from ft_common import DATA, DEFAULT_MODEL, ROOT, load_4bit, load_bf16, load_tokenizer, prompt_text, read_jsonl


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--name", required=True)
    ap.add_argument("--model", default=DEFAULT_MODEL)
    ap.add_argument("--adapter", default="")
    ap.add_argument("--limit", type=int, default=0)
    ap.add_argument("--max-new-tokens", type=int, default=4096)
    ap.add_argument("--batch", type=int, default=4, help="trips generated together (memory permitting)")
    ap.add_argument("--prompts", default=str(DATA / "eval_prompts.jsonl"))
    ap.add_argument("--4bit", dest="four_bit", action="store_true", help="load the base in 4-bit (bigger models)")
    a = ap.parse_args()

    tok = load_tokenizer(a.model)
    model = load_4bit(a.model) if a.four_bit else load_bf16(a.model)
    if a.adapter:
        model = PeftModel.from_pretrained(model, a.adapter)
        if not a.four_bit:
            model = model.merge_and_unload()  # folding LoRA into the weights makes generation much faster
    model.eval()
    prompts = read_jsonl(Path(a.prompts))[: a.limit or None]
    out_path = ROOT / "outputs" / f"eval_{a.name}.jsonl"
    out_path.parent.mkdir(exist_ok=True)
    tok.padding_side = "left"  # batched generation: prompts end at the same position
    with out_path.open("w", encoding="utf-8", newline="\n") as f:
        for start in range(0, len(prompts), a.batch):
            chunk = prompts[start : start + a.batch]
            enc = tok([prompt_text(tok, p["messages"]) for p in chunk], return_tensors="pt", padding=True)
            enc = enc.to(model.device)
            t0 = time.time()
            with torch.inference_mode():
                gen = model.generate(**enc, max_new_tokens=a.max_new_tokens, do_sample=False,
                                     pad_token_id=tok.pad_token_id)
            secs = round(time.time() - t0, 1)
            new = gen[:, enc.input_ids.shape[1]:]
            for p, row_ids in zip(chunk, new, strict=True):
                n = int((row_ids != tok.pad_token_id).sum())
                answer = tok.decode(row_ids, skip_special_tokens=True).strip()
                row = {"id": p["id"], "request": p["request"], "answer": answer, "new_tokens": n, "seconds": secs}
                f.write(json.dumps(row, ensure_ascii=False) + "\n")
            f.flush()
            done = start + len(chunk)
            print(f"[{done}/{len(prompts)}] {len(chunk)} trips in {secs:.0f}s", flush=True)
    print(f"wrote {out_path}")


if __name__ == "__main__":
    main()
