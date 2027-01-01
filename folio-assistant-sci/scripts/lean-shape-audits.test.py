#!/usr/bin/env python3
"""
Exercise `lean-shape-audits.py` on a small Lean tree: each audit finds its worked
case and leaves the sound declaration beside it alone.

Run: python3 scripts/lean-shape-audits.test.py
"""
from __future__ import annotations

import importlib.util
import pathlib
import subprocess
import sys
import tempfile

SCRIPT = pathlib.Path(__file__).with_name("lean-shape-audits.py")
spec = importlib.util.spec_from_file_location("shapes", SCRIPT)
shapes = importlib.util.module_from_spec(spec)
spec.loader.exec_module(shapes)  # type: ignore[union-attr]

LEAN = {
    "Constant.lean": """
noncomputable def widget (A : Alg) (_lam : List Nat) : A.carrier :=
  Classical.ofNonempty
def rank (_q : Nat) : Nat := 1
-- axiom rank_quoted : rank 0 = 0
axiom widget_orthogonal : ∀ A lam mu, widget A lam = widget A mu
""",
    "Decoy.lean": """
class Decoy where
  premise : Prop
  premise_holds : premise
  impl_wide :
    premise → 0 < 1
structure Sound where
  premise : Prop
  other : 0 < 1
""",
    "Tautology.lean": """
theorem branching (chi : Nat)
    (h_chi : chi_actual = chi_actual) :
    let h := q - 1/q
    f h = 0 := by
  simp
theorem suffix (e : A) : f (e l) = e l := by
  simp
""",
    "Tactic.lean": """
theorem projected [ctx : Ctx] : 0 < 1 := by
  exact ctx.pos

theorem derived [ctx : Ctx] : 0 < 1 := by
  exact lt_of_pos ctx.pos

end Demo
""",
    ".lake/Skipped.lean": "theorem skipped (h : aa = aa) : True := trivial\n",
}
WANT = [
    ("constant-def", "widget"),
    ("decoy-hypothesis", "Decoy.premise"),
    ("tactic-projection", "projected"),
    ("tautology", "branching"),
]

with tempfile.TemporaryDirectory() as d:
    root = pathlib.Path(d)
    empty = subprocess.run([sys.executable, SCRIPT, "--root", d], capture_output=True, text=True)
    assert empty.returncode == 2 and "nothing was audited" in empty.stderr, empty
    for name, text in LEAN.items():
        (root / name).parent.mkdir(exist_ok=True)
        (root / name).write_text(text, encoding="utf-8")
    read, found = shapes.run(root)

got = sorted((f["audit"], f["decl"]) for f in found)
assert read == 4, read
assert got == WANT, got
lines = {f["decl"]: f["line"] for f in found}
assert lines == {"widget": 2, "Decoy.premise": 2, "projected": 2, "branching": 2}, lines
print("ok: each audit finds its worked case and nothing else")
