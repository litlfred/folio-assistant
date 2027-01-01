#!/usr/bin/env python3
"""
Exercise `lean-assertion-audits.py` on a small Lean tree: each audit finds its
worked cases, grades them, and leaves the sound declarations alone.

Run: python3 scripts/lean-assertion-audits.test.py
"""
from __future__ import annotations

import importlib.util
import pathlib
import subprocess
import sys
import tempfile

SCRIPT = pathlib.Path(__file__).with_name("lean-assertion-audits.py")
spec = importlib.util.spec_from_file_location("assertions", SCRIPT)
audits = importlib.util.module_from_spec(spec)
spec.loader.exec_module(audits)  # type: ignore[union-attr]

LEAN = {
    "Wide.lean": """
structure Shape where
  q : Real
  vals : Nat -> Real
structure IsBounded (S : Shape) : Prop where
  bound : S.q = 1
axiom bad_bound : ∀ (S : Shape) (i : Nat), S.vals i ≤ S.q
axiom given_bound (S : Shape) (h : IsBounded S) (i : Nat) : S.vals i ≤ S.q
axiom formula (zeros : List Real) (primes : Nat → Real) : total zeros primes
axiom Opaque : Type
axiom scalar (n : Nat) (h : 1 < n) : total n
/-- An old form:
axiom commented (S : Shape) : S.q = 1
-/
""",
    "Carrier.lean": """
class SaysNothing where
  holds : Prop
class AlsoNothing : Prop
class Extended extends SaysNothing
class Real where
  f : Nat → Nat
  holds : Prop
""",
    "Binder.lean": """
axiom markov :
    ∀ {n : ℕ} (x : Hecke n) (z : ℝ),
    trace (n + 1) (stab x) = z * trace n x
axiom unique :
    ∀ {n : ℕ} (sc : Pair n) (_h : obj Φ' = obj sc.best), Φ' = sc.best
axiom sum_one : ∀ (n : ℕ) (q : ℝ), (∑ lam ∈ parts n, weight lam q) = 1
axiom rows
    (rows_verified : ℕ)
    (first second : Prop) :
    first → second → 3 ≤ rows_verified
axiom duality : ∀ (lp : Program), lp.gap = 0
theorem bounded (n : ℕ) : 3 ≤ n := by sorry
theorem proved (n : ℕ) (c : ℕ) : f c = n := by exact foo
""",
    "Field.lean": """
class Picked where
  claim : Prop
  h_claim : claim
class Unused where
  open_input : Prop
  holds : open_input
class Relation where
  noble : Prop
  full : Prop
  iff_full : noble ↔ full
theorem from_field [c : Picked] : c.claim := c.h_claim
instance (priority := 100) given (C : Type) [Category C] : Relation where
  noble := True
def label : Nat → String
  | _ => "Unused is only text here"
""",
    "Word.lean": """
theorem poleCusp_bijection (z : R) : ∃ k, f k = z := foo
theorem root_unique (a b : R) (h : f a = f b) : a = b := foo
theorem same_iff (a b : R) : a ≤ b := foo
theorem mapContinuous : Continuous f := foo
""",
    ".lake/Skipped.lean": "axiom skipped (n : ℕ) : 3 ≤ n\n",
}
WANT = {
    "wide-axiom": {"bad_bound": {"strong"}, "formula": {"medium"}, "Opaque": {"medium"}},
    "empty-carrier": {"SaysNothing": {"strong"}, "AlsoNothing": {"strong"}},
    "one-sided-binder": {
        "markov": {"medium"}, "sum_one": {"weak"}, "rows": {"strong"}, "duality": {"medium"}, "bounded": {"strong"}},
    "self-proved-field": {"Picked.claim": {"strong"}, "Unused.open_input": {"weak"}},
    "structure-word": {"poleCusp_bijection": {"medium"}, "same_iff": {"medium"}},
    "uninhabited-class": {"Picked": {"weak"}, "Unused": {"weak"}},
}
FILE = {
    "wide-axiom": "Wide.lean", "empty-carrier": "Carrier.lean", "one-sided-binder": "Binder.lean",
    "self-proved-field": "Field.lean", "structure-word": "Word.lean", "uninhabited-class": "Field.lean"}

with tempfile.TemporaryDirectory() as tmp:
    root = pathlib.Path(tmp)
    empty = subprocess.run([sys.executable, str(SCRIPT), "--root", tmp], capture_output=True, text=True)
    if empty.returncode != 2:
        sys.exit(f"an empty directory exits {empty.returncode}, want 2")
    for name, text in LEAN.items():
        (root / name).parent.mkdir(exist_ok=True)
        (root / name).write_text(text, encoding="utf-8")
    read, findings = audits.run(root)
    _, wider = audits.run(root, ("one-sided-binder",), proved=True)

if read != len(LEAN) - 1:
    sys.exit(f"read {read} files, want {len(LEAN) - 1}")
for audit, want in WANT.items():
    got: dict[str, set] = {}
    for f in findings:
        if f["audit"] == audit and f["file"] == FILE[audit]:
            got.setdefault(f["decl"], set()).add(f["grade"])
    if got != want:
        sys.exit(f"{audit}: got {got}\n  want {want}")
if {f["grade"] for f in wider if f["decl"] in ("proved", "unique")} != {"weak"}:
    sys.exit("--proved must list a proved theorem and a constrained variable, as weak")
print(f"ok: {sum(map(len, WANT.values()))} candidates found and graded, every other declaration left alone")
