#!/usr/bin/env python3
"""Three text audits for Lean theorems that hold because of the file's own definitions.

Such a theorem compiles, has no `sorry` and shows clean axioms. Each audit lists
CANDIDATES for a reader, never verdicts, with a grade: `strong` is worth a look
first, `weak` is often a legitimate restatement and is counted but not printed
unless `--weak` is given.

definition-collapsed
    The proof is `rfl`, or a short `simp`/`unfold`/`rw` over a definition of the
    same file. Strong when the comments around it admit that the statement is
    open or not proved, when it states `f x - (body of f x) = 0`, or when the
    file imports nothing.

zero-placeholder
    A definition with a literal `0` factor, `0 * (a + b)`: it names its
    arguments and is zero for all of them. Always strong.

borrowed-name
    A theorem named after outside mathematics (Seifert, Verlinde, ...) that
    speaks only of definitions of its own file. Strong when its proof is a few
    restating tactics that cite no other file and its docstring claims a result
    and does not say it is definitional, and for every theorem of a file that
    defines its own objects and imports nothing. `medium` is the same without
    the claim. "Cheap" is about the proof's text: it may still be a real, short
    induction, so do not call it `rfl` unchecked.

Usage:
    python3 lean-local-definition-audits.py [--root DIR] [--audit NAME ...] [--weak] [--json]

DIR is searched for `*.lean`, outside `.lake` and `build`. Exit 0 whatever is
found, 2 when no Lean file was read.
"""
from __future__ import annotations

import re
import sys

import lean_text
from lean_text import PROVABLE

PLAIN_DEF = re.compile(
    rf"^\s*{lean_text.ATTRIBUTE}(?:private\s+|protected\s+|noncomputable\s+)*(?:def|abbrev)\s+([A-Za-z_][A-Za-z0-9_'.]*)")
IMPORT = re.compile(r"^[ \t]*import\s+\S+", re.M)
BINDER = re.compile(r"([({⦃\[])\s*([^:()\[\]{}]*?)\s*:\s*([^)\]}⦄]*)")
ASSUMES = re.compile(r"[=≠<≤>≥∈∉∣∀∃∧∨¬]|→|\bNe\b|\bNonempty\b")
IDENT = re.compile(r"[A-Za-z_][A-Za-z0-9_']*(?:\.[A-Za-z_][A-Za-z0-9_']*)*")
KEYWORDS = set(
    "by at fun let have show from with do then else if match this forall exists in where of "
    "Type Prop Sort sorry rfl and or not iff".split())

ADMITS_OPEN = re.compile(
    r"open input|open analytic|body is\s*`?sorry|not in mathlib|needs the|is the conjecture|open conjecture|"
    r"unproved|not yet proved|"
    r"(?:full|formal|complete|rigorous|actual|real)\s+proof\s+(?:requires|needs|is|would|remains)|"
    r"proof\s+sketch|sketch\s+of\s+(?:the\s+)?proof|(?:we|this)\s+do(?:es)?\s+not\s+prove|"
    r"not\s+(?:formali[sz]ed|formally\s+prove)", re.I)
UNFOLDS = re.compile(r"\b(?:simp|simp only|unfold|rw|delta|dsimp)\s*\[?([^\]\n]*)\]?")
MINUS_ITSELF = re.compile(r":\s*([^:=\n]+?)\s*-\s*\(.*\)\s*=\s*0\s*$", re.S)

# A whole factor: in `p 0 * n` the `0` is an argument.
ZERO_FACTOR = re.compile(r"(?:^|:=|[(\[,+\-*/=]|=>)\s*0\s*\*|\*\s*0\s*(?:$|[)\],+\-*/=]|--)")
# `a * 1 + b * 0` is a linear form that drops a term.
OTHER_COEFFICIENT = re.compile(r"\*\s*[1-9]\d*(?![\w.])")

OUTSIDE = [re.compile(rf"(?<![A-Za-z]){n}(?![A-Za-z])", re.I) for n in (
    "Donaldson Thomas Behrend Springer Seifert Verlinde Peter--?Weyl Kazhdan Lusztig Chebyshev Yang--?Baxter "
    "Schur Hoefsmit Wedderburn Ocneanu Wenzl Habiro Kashiwara Demazure Jones Alexander Milnor Bennequin "
    "Macdonald Plancherel Casimir Bloch Wigner Frobenius Markov Brauer Temperley Lieb Iwahori Hecke Seiberg "
    "Witten Reidemeister Bratteli Tauber Riemann Galois Noether Weyl Kac Moody Drinfeld Jimbo Faddeev Rogers "
    "Ramanujan Bernstein Gelfand Langlands").split()]
ABBREVIATIONS = "DT KL YBE TQFT WRT PBW RTT".split()
CLAIMS = re.compile(
    r"the real content|non-?trivial content|the unification|unifies|THE GENERAL|derives|derivation of|is derived|"
    r"proves that|establishes|the capstone|forced by|no longer conjectural|PROVED|now proved|closes the|"
    r"the key (?:step|identity|fact)", re.I)
DISCLAIMS = re.compile(
    r"by definition|definitional|is a definition|a restatement|restates|notation for|purely notational|unfolds to|"
    r"by construction|cosmetic|bookkeeping|no mathematical content|says nothing|placeholder type|"
    r"both .{0,40}types are|are the same type|provable without any class instance", re.I)
RESTATES = re.compile(
    r"^(?:rfl|trivial|decide|native_decide|norm_num|simp|simp_all|unfold|delta|rw|show|intro|intros|exact|refine|"
    r"constructor|omega|ring|ring_nf|field_simp|dsimp|and_intro|split|rcases|obtain)\b")

def docstring(lines: list[str], line: int) -> str:
    """The `/-- ... -/` above a declaration, past any `--` lines and blank lines between."""
    j = line - 2
    while j >= 0 and (not lines[j].strip() or lines[j].lstrip().startswith("--")):
        j -= 1
    if j < 0 or not lines[j].rstrip().endswith("-/"):
        return ""
    k = j
    while k >= 0 and not lines[k].lstrip().startswith(("/--", "/-!")):
        k -= 1
    return "\n".join(lines[k:j + 1]) if k >= 0 else ""


def comments(lines: list[str], decl: lean_text.Decl) -> str:
    """The docstring, the `--` lines above, and those inside the declaration."""
    above, j = [], decl.line - 2
    while j >= 0 and (not lines[j].strip() or lines[j].lstrip().startswith("--")):
        above.insert(0, lines[j])
        j -= 1
    inside = [x for x in lines[decl.line - 1:decl.line - 1 + decl.size] if x.lstrip().startswith("--")]
    return "\n".join([docstring(lines, decl.line), *filter(str.strip, above), *inside])


def binders(statement: str) -> list[tuple[str, bool]]:
    """(name, whether it states an assumption) for each bound name.

    A dot after a value (`n.succ`) is ordinary notation; after an assumption it
    uses what the theorem was given.
    """
    return [(name, bracket == "[" or bool(ASSUMES.search(kind) or re.match(r"h[A-Z_']|^h$|^h\d", name)))
            for bracket, names, kind in BINDER.findall(statement) for name in names.split()
            if re.fullmatch(r"[A-Za-z_][A-Za-z0-9_']*", name)]


def uses_assumption(decl: lean_text.Decl, before: str) -> bool:
    return any(re.search(rf"{before}{re.escape(name)}\.[A-Za-z_]", decl.proof)
               for name, assumes in binders(decl.statement) if assumes)


def short(name: str) -> str:
    return name.split(".")[-1]


def named(text: str) -> set[str]:
    return {short(name) for name in IDENT.findall(text)}


def one_line(text: str) -> str:
    return " ".join(text.split())[:200]


def definition_collapsed(files):
    for f in files:
        defined = {short(m[1]) for m in map(PLAIN_DEF.match, f.code.split("\n")) if m}
        for d in f.decls:
            if d.kind not in PROVABLE:
                continue
            proof = d.proof.strip()
            unfolded = sorted({short(t) for args in UNFOLDS.findall(d.proof) for t in re.split(r"[,\s]+", args)} & defined)
            minus_itself = False
            if re.fullmatch(r"(?:by\s+(?:intro[^\n]*\s*)?)?rfl", proof):
                why = "the proof is `rfl`"
            elif unfolded and proof.count("\n") < 3:
                why = "the proof unfolds " + ", ".join(unfolded[:4])
            elif unfolded and MINUS_ITSELF.search(d.statement.strip()) and re.search(r"\b(?:omega|ring|linarith|rfl)$", proof):
                minus_itself = True
                why = "states `f x - (body of f x) = 0` over " + ", ".join(unfolded[:4])
            else:
                continue
            if not minus_itself and uses_assumption(d, r"\b"):
                continue
            strong = minus_itself or ADMITS_OPEN.search(comments(f.lines, d)) or (unfolded and not IMPORT.search(f.code))
            yield f.path, d.line, d.name, "strong" if strong else "weak", why


def zero_placeholder(files):
    for f in files:
        for d in f.decls:
            first = d.proof.strip().split("\n")[0]
            if d.kind in ("def", "abbrev") and ZERO_FACTOR.search(first) and not OTHER_COEFFICIENT.search(first):
                yield f.path, d.line, d.name, "strong", first


def outside_names(name: str, doc: str) -> list[str]:
    text = re.sub(r"(?<=[a-z0-9])(?=[A-Z])", " ", name).replace("_", " ") + " " + doc
    return sorted({m[0].title() for rx in OUTSIDE if (m := rx.search(text))} | {
        a for a in ABBREVIATIONS if re.search(rf"(?<![A-Za-z]){a}(?![A-Za-z])", text)
        or re.search(rf"(?<![A-Za-z]){a.lower()}(?=[A-Z])", name)})


def borrowed_name(files):
    declared = {f.path: {short(d.name) for d in f.decls} for f in files}
    everywhere = set().union(*declared.values())
    for f in files:
        own = {short(d.name) for d in f.decls if d.kind in ("def", "abbrev", "structure", "class")}
        for d in f.decls if own else ():
            if d.kind not in PROVABLE:
                continue
            if not IMPORT.search(f.code):
                yield f.path, d.line, d.name, "strong", "the file imports nothing: " + one_line(d.statement)
                continue
            doc = docstring(f.lines, d.line)
            if not (names := outside_names(d.name, doc)):
                continue
            # A one-letter name is a bound variable, whatever another file calls `N`.
            used = {n for n in named(d.statement) - KEYWORDS - {n for n, _ in binders(d.statement)} if len(n) > 1}
            used.discard(short(d.name))
            elsewhere = everywhere - declared[f.path]
            if not used & own or used & elsewhere:
                continue
            steps = [re.sub(r"^by\s+", "", s.strip()) for s in re.split(r"[;\n<>]|\bthen\b", d.proof) if s.strip() not in ("", "by")]
            cheap = 0 < len(steps) <= 4 and all(map(RESTATES.match, steps)) and not named(d.proof) & elsewhere
            # A `@[simp]` lemma that unfolds a definition is what `simp` is for.
            restates = re.match(r"\s*@\[[^\]]*\bsimp\b", d.statement) or uses_assumption(d, r"(?<![\w.])")
            grade = "weak" if restates or not cheap or DISCLAIMS.search(doc) else "strong" if CLAIMS.search(doc) else "medium"
            yield f.path, d.line, d.name, grade, f"{', '.join(names)}; about {', '.join(sorted(used & own)[:6])}"


AUDITS = {
    "definition-collapsed": definition_collapsed,
    "zero-placeholder": zero_placeholder,
    "borrowed-name": borrowed_name,
}


def run(root, names=None):
    return lean_text.run(AUDITS, root, names)


if __name__ == "__main__":
    sys.exit(lean_text.main(__doc__, AUDITS, graded=True))
