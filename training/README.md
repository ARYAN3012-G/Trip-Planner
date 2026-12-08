# TripPilot fine-tuning

Teach a small open model (default **Qwen3-1.7B**) to write trip plans that pass TripPilot's
real-world checks, using the full agent as the teacher.

```
make_requests.py ─► requests.json (450 train trips, 50 test trips in 12 cities never used for training)
generate.py      ─► data/runs.jsonl   teacher runs: prompt, first draft + checks, fixed plan + checks
build_datasets.py─► data/sft_*.jsonl  plans that passed (score ≥ 85, no errors, ≥ 70 % places on the map)
                    data/dpo_*.jsonl  pairs: fixed plan (chosen) over first draft (rejected), gain ≥ 10
                    data/eval_prompts.jsonl
train_sft.py     ─► SFT adapter   (QLoRA, completion-only loss)
train_dpo.py     ─► DPO adapter   (starts from SFT; reference = frozen copy of the SFT adapter)
generate_eval.py ─► outputs/eval_<model>.jsonl   plans for the 50 test trips
score_eval.py    ─► eval_summary.json   each plan checked like a first draft in the app (no fixing)
```

## Two environments

| | Venv | Used by |
|---|---|---|
| API | `api/.venv` (see api/README) | make_requests, generate, build_datasets, score_eval, tests |
| GPU | `%LOCALAPPDATA%\trippilot\train-venv` (outside OneDrive) | train_sft, train_dpo, generate_eval |

GPU setup (RTX 4070 Laptop, 8 GB, CUDA 13 driver):

```bash
py -3.14 -m venv %LOCALAPPDATA%\trippilot\train-venv
%LOCALAPPDATA%\trippilot\train-venv\Scripts\pip install torch==2.14.1 --index-url https://download.pytorch.org/whl/cu130
%LOCALAPPDATA%\trippilot\train-venv\Scripts\pip install -r requirements.txt
```

Checkpoints go to `%LOCALAPPDATA%\trippilot\runs` (override with `TRIPPILOT_RUNS`).

## Run it

```bash
API=../api/.venv/Scripts/python
GPU=$LOCALAPPDATA/trippilot/train-venv/Scripts/python

$API make_requests.py                 # once; deterministic
$API generate.py                      # hours; resumable; stops itself when the free AI quota runs out
$API generate.py --split test         # teacher runs for the 50 test trips
$API build_datasets.py                # prints counts and average scores

$GPU train_sft.py                     # ~30 min for ~400 plans x 2 epochs
$GPU train_dpo.py                     # ~20-40 min

$GPU generate_eval.py --name base
$GPU generate_eval.py --name sft --adapter $LOCALAPPDATA/trippilot/runs/sft/adapter
$GPU generate_eval.py --name dpo --adapter $LOCALAPPDATA/trippilot/runs/dpo/adapter
$API score_eval.py outputs/eval_base.jsonl outputs/eval_sft.jsonl outputs/eval_dpo.jsonl
```

## What was measured while building this (8 GB GPU)

| Step | Peak GPU memory | Speed |
|---|---|---|
| SFT, 4,608-token examples | 6.9 GB | ~2 s per example |
| DPO, 3,584-token pairs, reference precomputed | 7.6 GB | ~3 s per pair |
| Generation, bf16 + merged adapter, batch 4 | 4.7 GB | ~36 s per trip |

Notes:
- Prompts are rendered with Qwen's chat template with thinking turned off, both in training and
  at generation, so the model sees exactly the same text.
- Hub kernels (Liger) are turned off: they need Triton, which this Windows setup lacks.
- DPO pairs longer than 3,584 tokens (6-day plans) are dropped to stay under 8 GB; SFT keeps them.
- The base model copies the `//` comments from the example shape and so writes invalid JSON; the
  evaluation counts that as a failed plan, because the app cannot use it either.

## Free-tier limits met while generating data

- Gemini 3.5 Flash: **20 requests/day** on the free tier. Flash-Lite and Groq `gpt-oss-120b`
  (1,000 requests/day, 8,000 tokens/minute) carry most runs. The agent now skips a model whose
  daily quota is used up until it resets, and waits as long as a per-minute limit asks.

## Tests

```bash
../api/.venv/Scripts/python -m pytest tests -q
```
