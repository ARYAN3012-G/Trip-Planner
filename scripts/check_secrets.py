"""Stop a commit that would publish an API key, password or .env file.

Runs as a git pre-commit hook (see .githooks/pre-commit) on the staged version of each file.
It looks for two things:
  1. the real secret values from the local .env files (exact matches), and
  2. the shapes of common keys (Google, Groq, Supabase, Hugging Face, Langfuse, OAuth, private keys,
     database URLs with a password), so a key pasted from anywhere is caught too.

Usage:
  python trip-planner/scripts/check_secrets.py          # staged files (what the hook runs)
  python trip-planner/scripts/check_secrets.py --all    # every file git would include, staged or not

Standard library only, so it runs with any Python 3.9+.
"""

from __future__ import annotations

import re
import subprocess
import sys
from pathlib import Path

MAX_BYTES = 2_000_000

# Files that must never be committed, whatever they contain.
FORBIDDEN_NAME = re.compile(r"(^|/)(\.env(\.[^/]*)?|[^/]*\.pem|[^/]*\.p12|id_rsa[^/]*|service[-_]account[^/]*\.json)$")
ALLOWED_NAME = re.compile(r"(^|/)\.env\.example$")

PATTERNS: dict[str, re.Pattern[str]] = {
    "Google API key": re.compile(r"AIza[0-9A-Za-z_\-]{35}"),
    "Groq API key": re.compile(r"gsk_[0-9A-Za-z]{40,}"),
    "Supabase secret key": re.compile(r"sb_secret_[0-9A-Za-z_\-]{20,}"),
    "Hugging Face token": re.compile(r"hf_[0-9A-Za-z]{30,}"),
    "Langfuse secret key": re.compile(r"sk-lf-[0-9a-f\-]{30,}"),
    "Google OAuth client secret": re.compile(r"GOCSPX-[0-9A-Za-z_\-]{20,}"),
    "OpenAI-style key": re.compile(r"\bsk-(proj-)?[0-9A-Za-z_\-]{32,}"),
    "GitHub token": re.compile(r"\b(ghp|gho|ghs|github_pat)_[0-9A-Za-z_]{30,}"),
    "Private key": re.compile(r"-----BEGIN (RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----"),
    "Database URL with password": re.compile(r"postgres(?:ql)?://[^:/\s\"']+:([^@\s\"']{6,})@"),
}

# Values in .env files are matched exactly only when the name says secret; public ones are skipped.
SECRET_NAME = re.compile(r"(KEY|SECRET|TOKEN|PASSWORD|PASSWD|PWD|DATABASE_URL|DSN|CREDENTIAL)", re.I)
PUBLIC_NAME = re.compile(r"(ANON|PUBLISHABLE|^NEXT_PUBLIC_|CLIENT_ID)", re.I)
PLACEHOLDER = re.compile(r"(\.\.\.|YOUR[-_]|<[^>]+>|example|xxxx|changeme|\[YOUR)", re.I)


def git(*args: str) -> bytes:
    return subprocess.run(["git", *args], check=True, capture_output=True).stdout


def repo_root() -> Path:
    return Path(git("rev-parse", "--show-toplevel").decode().strip())


def env_secrets(root: Path) -> dict[str, str]:
    """Secret values from every local .env file in the repo (never printed)."""
    found: dict[str, str] = {}
    for f in list(root.rglob(".env")) + list(root.rglob(".env.local")) + list(root.rglob(".env.*.local")):
        if any(p in f.parts for p in ("node_modules", ".venv", ".next")):
            continue
        for line in f.read_text(encoding="utf-8", errors="ignore").splitlines():
            if "=" not in line or line.lstrip().startswith("#"):
                continue
            name, _, value = line.partition("=")
            name, value = name.strip(), value.strip().strip("\"'")
            if len(value) >= 12 and SECRET_NAME.search(name) and not PUBLIC_NAME.search(name) and not PLACEHOLDER.search(value):
                found[value] = f"{name} from {f.relative_to(root).as_posix()}"
    return found


def files_to_check(all_files: bool) -> list[str]:
    if all_files:
        out = git("ls-files", "-z", "--cached", "--others", "--exclude-standard")
    else:
        out = git("diff", "--cached", "--name-only", "--diff-filter=ACMR", "-z")
    return [p for p in out.decode("utf-8", "replace").split("\0") if p]


def read(path: str, root: Path, staged: bool) -> bytes | None:
    try:
        data = git("show", f":{path}") if staged else (root / path).read_bytes()
    except (subprocess.CalledProcessError, OSError):
        return None
    if len(data) > MAX_BYTES or b"\0" in data[:8000]:
        return None  # large or binary
    return data


def mask(s: str) -> str:
    return s[:6] + "..." if len(s) > 8 else "..."


def scan(all_files: bool = False) -> list[str]:
    root = repo_root()
    secrets = env_secrets(root)
    problems: list[str] = []
    for path in files_to_check(all_files):
        if FORBIDDEN_NAME.search(path) and not ALLOWED_NAME.search(path):
            problems.append(f"{path}: this file must not be committed (secrets file)")
            continue
        data = read(path, root, staged=not all_files)
        if data is None:
            continue
        text = data.decode("utf-8", "replace")
        for n, line in enumerate(text.splitlines(), 1):
            for value, where in secrets.items():
                if value in line:
                    problems.append(f"{path}:{n}: contains your real {where}")
            for label, pat in PATTERNS.items():
                m = pat.search(line)
                if not m:
                    continue
                hit = m.group(1) if m.groups() and m.group(1) else m.group(0)
                if PLACEHOLDER.search(line) or hit.lower() in {"password", "postgres"}:
                    continue
                problems.append(f"{path}:{n}: looks like a {label} ({mask(m.group(0))})")
    return sorted(set(problems))


def main() -> int:
    all_files = "--all" in sys.argv[1:]
    problems = scan(all_files)
    scope = "files git would include" if all_files else "staged files"
    if not problems:
        print(f"check_secrets: no keys found in {scope}.")
        return 0
    print(f"check_secrets: found {len(problems)} possible secret(s) in {scope}. Commit stopped.\n", file=sys.stderr)
    for p in problems:
        print(f"  - {p}", file=sys.stderr)
    print("\nMove the value into a git-ignored .env file and read it from there, then commit again.", file=sys.stderr)
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
