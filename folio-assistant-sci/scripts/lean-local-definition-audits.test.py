#!/usr/bin/env python3
"""
Exercise `lean-local-definition-audits.py` on a small Lean tree: each audit finds
its worked cases, grades them, and leaves the sound declarations alone.

Run: python3 scripts/lean-local-definition-audits.test.py
"""
from __future__ import annotations

import importlib.util
import pathlib
import subprocess
import sys
import tempfile

SCRIPT = pathlib.Path(__file__).with_name("lean-local-definition-audits.py")
spec = importlib.util.spec_from_file_location("local_definitions", SCRIPT)
audits = importlib.util.module_from_spec(spec)
spec.loader.exec_module(audits)  # type: ignore[union-attr]

LEAN = {
    "Collapsed.lean": """
import Mathlib
def count : ℕ := 0
def disc (i : ℕ) : ℝ := 1
/-- **Open input**: the body is `sorry`. -/
theorem no_blowup : count = 0 := rfl
theorem commented :
    -- Full proof requires the classification.
    disc 3 = 1 := by simp [disc]
theorem restated : disc 0 = 1 := by
  intro
  rfl
theorem minus_itself (i : ℕ) : disc i - (1) = 0 := by
  have h := rfl
  unfold disc
  skip
  ring
/-- Not yet proved in general. -/
theorem from_field (C : Ctx) [D : Law C] : C.a = count := by simp [count, D.rule]
theorem argued : 2 ≤ 3 := by
  exact Nat.le_succ 2
""",
    "Zero.lean": """
import Mathlib
def placeholder (a b : ℕ) : ℕ := 0 * (a + b)
def applied (p : ℕ → ℕ) (n : ℕ) : ℕ := p 0 * n
def linear (a b : ℕ) : ℕ := a * 1 + b * 0
""",
    "Seifert.lean": """
import Mathlib
def disks : Int := 2
def bands : Int := 3
def euler : Int := disks - bands
/-- The genuine check of Seifert's relation: PROVED. -/
theorem euler_relation : euler = disks - bands := by decide
/-- Seifert's relation. -/
theorem euler_value : euler = -1 := by decide
/-- Seifert's relation, by definition. PROVED. -/
theorem euler_restated : euler = disks - bands := rfl
/-- The Seifert relation: PROVED from the hypothesis. -/
theorem euler_given (h : Relation euler) : euler = -1 := by exact h.value
/-- PROVED. -/
theorem no_outside_name : euler = -1 := by decide
/-- Seifert against the other file: PROVED. -/
theorem euler_other : euler = elsewhere := by decide
/-- Seifert, with a long proof: PROVED. -/
theorem euler_long : euler = -1 := by
  have h := foo
  exact h
""",
    "Other.lean": "import Mathlib\ndef elsewhere : Int := -1\n",
    "Bare.lean": "def n : Nat := 1\ntheorem two : n + n = 2 := by decide\n",
    "NoDefinition.lean": "theorem plain : 1 + 1 = 2 := by decide\n",
    ".lake/Skipped.lean": "def n : Nat := 1\ntheorem skipped : n = 1 := rfl\n",
}
WANT = {
    "definition-collapsed": {
        "no_blowup": "strong", "commented": "strong", "restated": "weak", "minus_itself": "strong",
        "euler_restated": "weak"},
    "zero-placeholder": {"placeholder": "strong"},
    "borrowed-name": {
        "euler_relation": "strong", "euler_value": "medium", "euler_restated": "weak", "euler_given": "weak",
        "euler_long": "weak", "two": "strong"},
}

with tempfile.TemporaryDirectory() as tmp:
    root = pathlib.Path(tmp)
    empty = subprocess.run([sys.executable, str(SCRIPT), "--root", tmp], capture_output=True, text=True)
    if empty.returncode != 2:
        sys.exit(f"an empty directory exits {empty.returncode}, want 2")
    for name, text in LEAN.items():
        (root / name).parent.mkdir(exist_ok=True)
        (root / name).write_text(text, encoding="utf-8")
    read, findings = audits.run(root)
    listed = subprocess.run([sys.executable, str(SCRIPT), "--root", tmp], capture_output=True, text=True).stdout

if read != len(LEAN) - 1:
    sys.exit(f"read {read} files, want {len(LEAN) - 1}")
for audit, want in WANT.items():
    got = {f["decl"]: f["grade"] for f in findings if f["audit"] == audit}
    if got != want:
        sys.exit(f"{audit}: got {got}\n  want {want}")
if "euler_restated" in listed or "definition-collapsed: 3 strong, 0 medium, 2 weak" not in listed:
    sys.exit(f"the report must count the weak candidates and not list them:\n{listed}")
print(f"ok: {sum(map(len, WANT.values()))} candidates found and graded, every other declaration left alone")
