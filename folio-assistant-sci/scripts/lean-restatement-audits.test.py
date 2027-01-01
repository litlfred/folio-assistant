#!/usr/bin/env python3
"""
Exercise `lean-restatement-audits.py` on a small Lean tree: each audit finds its
worked cases and leaves the declarations that do work alone.

Run: python3 scripts/lean-restatement-audits.test.py
"""
from __future__ import annotations

import importlib.util
import pathlib
import subprocess
import sys
import tempfile

SCRIPT = pathlib.Path(__file__).with_name("lean-restatement-audits.py")
spec = importlib.util.spec_from_file_location("restatements", SCRIPT)
restatements = importlib.util.module_from_spec(spec)
spec.loader.exec_module(restatements)  # type: ignore[union-attr]

LEAN = {
    "Assuming.lean": """
structure Jet (R : Type)
    [Ring R] where
  zero : R
  hγ₁ : ∀ (s : R), s = zero
  bound : 0 < 1
class HasClaim (X : Type) : Prop where
  claim : X = X
theorem bare (h : 0 < 1) : 0 < 1 := h
theorem named {X : Type} [c : HasClaim X] : X = X := c.claim
theorem field (j : Jet R) : ∀ (s : R), s = j.zero := j.hγ₁
theorem unnamed (X : Type) [HasClaim X] : X = X := HasClaim.claim
theorem fields (j : Jet R) : (∀ s, s = j.zero) ∧ 0 < 1 := ⟨j.hγ₁, j.bound⟩
theorem pair (e : Nat) (h_pos : 0 < e) (h_inf : e < 1) : 0 < e ∧ e < 1 := ⟨h_pos, h_inf⟩
theorem intro (ha : a) (hb : b) : a ∧ b := And.intro ha hb
theorem tactic (ha : a) (hb : b) (hc : c) : a ∧ (b ∧ c) := by exact ⟨ha, hb, hc⟩
theorem found {R : Type} [Nonempty R] : Nonempty R := by
  infer_instance
theorem rewrite (h₁ : s = e) (h₂ : t = e) : s = t := by
  rw [h₁, ← h₂]
theorem iff (c : Ctx) : A ↔ B := ⟨c.forward, c.backward⟩
theorem permuted (h_pos : 0 < e) (h_inf : e < 1) : e < 1 ∧ 0 < e := ⟨h_pos, h_inf⟩
theorem applied (ha : a) (hab : a → b) : a ∧ b := ⟨ha, hab ha⟩
theorem lemma_used (h : s = c * t) : s = t * c := by
  rw [h, Nat.mul_comm]
theorem not_equation (h : a ≤ b) : a ≤ b := by
  rw [h]
-- theorem commented (h : 0 < 1) : 0 < 1 := h
""",
    "chapter/bound.lean": "theorem weil (Z : Weil) [IsWeil Z] : ∀ i, ‖Z.eigen i‖ = Z.q := by\n  sorry\n",
    "chapter/line.lean": """
theorem on_line (W : Weil) (hw : ∀ i, ‖W.eigen i‖ = W.q) : True := trivial
theorem uses_q (q : ℝ) (hq : q ≠ 0) : q * q ≠ 0 := mul_ne_zero hq hq
""",
    "chapter/generic.lean": "theorem q_ne_zero (q : ℝ) (h : 1 < q) : q ≠ 0 := by\n  positivity\n",
    "lean/Library.lean": "theorem on_library (W : Weil) (hw : ∀ i, ‖W.eigen i‖ = W.q) : True := trivial\n",
    "lean/Other.lean": "theorem weil (Z : Weil) : ∀ i, ‖Z.eigen i‖ = Z.q := by\n  sorry\n",
    "Exists.lean": """
theorem ascii : ∃ a : ℝ, a = f n := ⟨_, rfl⟩
theorem greek : ∃ (κ : ℝ), κ = gram n := ⟨_, rfl⟩
theorem subscript : ∃ τ_k, τ_k = τ * z^k := ⟨_, rfl⟩
theorem under_forall : ∀ x : R, ∃ y : R, y = x * u := fun x => ⟨_, rfl⟩
theorem conjunct : ∃ x, x = e ∧ P x := foo
theorem reversed : ∃ x, e = x := foo
theorem two : ∃ x y, x = e := foo
theorem other_side : ∃ x : ℝ, y = e := foo
theorem forall_conjunct : ∀ x, ∃ y, y = e ∧ P y := foo
theorem no_exists : ∀ x : ℝ, f x = g x := foo
""",
    ".lake/Skipped.lean": "theorem skipped (h : 0 < 1) : 0 < 1 := h\n",
}
WANT = {
    "self-assuming": {
        "bare": "hypothesis", "named": "field", "field": "field", "unnamed": "field", "fields": "fields",
        "pair": "hypotheses", "intro": "hypotheses", "tactic": "hypotheses", "found": "instance",
        "rewrite": "rewrite"},
    "sibling-hypothesis": {"on_line": "(hw "},
    "vacuous-existential": {"ascii": "∃", "greek": "∃", "subscript": "∃", "under_forall": "∀"},
}

with tempfile.TemporaryDirectory() as tmp:
    root = pathlib.Path(tmp)
    empty = subprocess.run([sys.executable, str(SCRIPT), "--root", tmp], capture_output=True, text=True)
    if empty.returncode != 2:
        sys.exit(f"an empty directory exits {empty.returncode}, want 2")
    for name, text in LEAN.items():
        (root / name).parent.mkdir(exist_ok=True)
        (root / name).write_text(text, encoding="utf-8")
    read, findings = restatements.run(root)

got = {audit: {f["decl"]: f["detail"] for f in findings if f["audit"] == audit} for audit in WANT}
if read != len(LEAN) - 1:
    sys.exit(f"read {read} files, want {len(LEAN) - 1}")
for audit, want in WANT.items():
    wrong = {d for d in want.keys() | got[audit].keys()
             if d not in want or not got[audit].get(d, "").startswith(want[d] + (":" if audit == "self-assuming" else ""))}
    if wrong:
        sys.exit(f"{audit}: wrong on {sorted(wrong)}\n  got {got[audit]}")
print(f"ok: {sum(map(len, WANT.values()))} candidates found, every other declaration left alone")
