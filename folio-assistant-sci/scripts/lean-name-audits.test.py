#!/usr/bin/env python3
"""
Exercise `lean-name-audits.py` on a small Lean tree: each audit finds its worked
cases, grades them, and leaves names that do not meet alone.

Run: python3 scripts/lean-name-audits.test.py
"""
from __future__ import annotations

import importlib.util
import pathlib
import subprocess
import sys
import tempfile

SCRIPT = pathlib.Path(__file__).with_name("lean-name-audits.py")
sys.path.insert(0, str(SCRIPT.parent))
spec = importlib.util.spec_from_file_location("names", SCRIPT)
audits = importlib.util.module_from_spec(spec)
spec.loader.exec_module(audits)  # type: ignore[union-attr]

FILES = {
    "lean/One.lean": """
namespace Knot
noncomputable section
def writhe (n : ℕ) : ℕ := n
def σ₀ : ℕ := 0
private def hidden : ℕ := 1
end
theorem closes : writhe 1 = 1 := rfl
axiom assumed : writhe 2 = 2
inductive Move
  | flip
end Knot
theorem _root_.outside : 1 = 1 := rfl
/- namespace Commented -/
def plain : ℕ := 3
""",
    "lean/Two.lean": """
namespace Knot.Inner
def writhe : ℕ := 0
end Knot.Inner
namespace Knot
namespace Inner
end Knot.Inner
def writhe : ℕ := 5
namespace Knot
def writhe
    (n : ℕ) : ℕ := n -- the same words
def σ₁ : ℕ := 0
def hidden : ℕ := 2
def outside : ℕ := 0
end Knot
""",
    "chapter/block.lean": """
namespace Knot
def writhe (n : ℕ) : ℕ := n + 1
lemma closes : writhe 1 = 1 := by
  simp [writhe]
theorem assumed : writhe 2 = 2 := rfl
def own : ℕ := 1
inductive Move
  | flip
  | slide
end Knot
""",
    "chapter/other.lean": "def Knot.own : ℕ := 2\n",
    ".lake/Skipped.lean": "def plain : ℕ := 3\n",
}
WANT = {
    "block-copy": {
        ("chapter/block.lean", "Knot.writhe", "medium", "other text"),
        ("chapter/block.lean", "Knot.closes", "weak", "same text"),
        ("chapter/block.lean", "Knot.assumed", "strong", "theorem here, axiom there"),
        ("chapter/block.lean", "Knot.Move", "medium", "other text")},
    "block-clash": {("chapter/other.lean", "Knot.own", "weak", "other text")},
}

with tempfile.TemporaryDirectory() as tmp:
    root = pathlib.Path(tmp)
    empty = subprocess.run([sys.executable, str(SCRIPT), "--root", tmp], capture_output=True, text=True)
    if empty.returncode != 2:
        sys.exit(f"an empty directory exits {empty.returncode}, want 2")
    for name, text in FILES.items():
        (root / name).parent.mkdir(exist_ok=True)
        (root / name).write_text(text, encoding="utf-8")
    for block in ("block", "other"):
        (root / f"chapter/{block}.ts").write_text("", encoding="utf-8")
    read, findings = audits.lean_text.run(audits.AUDITS, root)
    listed = subprocess.run([sys.executable, str(SCRIPT), "--root", tmp], capture_output=True, text=True).stdout

if read != len(FILES) - 1:
    sys.exit(f"read {read} files, want {len(FILES) - 1}")
for audit, want in WANT.items():
    got = {(f["file"], f["decl"], f["grade"], f["detail"].rpartition("(")[2].rstrip(")")) for f in findings if f["audit"] == audit}
    if got != want:
        sys.exit(f"{audit}: got {sorted(got)}\n  want {sorted(want)}")
if "Knot.closes" in listed or "block-copy: 1 strong, 2 medium, 1 weak" not in listed:
    sys.exit(f"the report must count the weak candidates and not list them:\n{listed}")
print(f"ok: {sum(map(len, WANT.values()))} candidates found and graded, every other name left alone")
