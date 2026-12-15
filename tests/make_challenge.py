#!/usr/bin/env python3
"""Create a guaranteed-solvable demo challenge for end-to-end tests."""
import base64, pathlib, sys

out = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else "work/demo")
out.mkdir(parents=True, exist_ok=True)
flag = "picoCTF{d3m0_b64_1s_n0t_3ncrypt10n}"
(out / "secret.b64").write_text(base64.b64encode(flag.encode()).decode() + "\n")
(out / "README.txt").write_text(
    "DEMO CHALLENGE\n"
    "The flag is base64-encoded in secret.b64.\n"
    "Flag format: picoCTF{...}\n")
print(f"created {out}/ (secret.b64, README.txt)")
