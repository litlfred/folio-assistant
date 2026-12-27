#!/usr/bin/env python3
"""Six text audits for Lean declarations that assert too much, or nothing.

Each lists CANDIDATES for a reader, never verdicts, with a grade: `strong`,
`medium`, or `weak`, which is counted but not printed unless `--weak` is given.

wide-axiom
    An `axiom` stated for more than its subject: over every value of a structure
    of this folio that need not satisfy the claim's hypotheses (strong), over
    two functions or containers that may have to belong together (medium), or an
    `axiom X : Type` about which nothing can be said (medium). To decide, build
    the smallest value of the domain and evaluate the claim on it.

empty-carrier
    A class or structure with no field, or whose fields are all a bare `Prop`
    or `True`. Any instance satisfies it, so a theorem that assumes it is
    conditional on nothing. Always strong.

one-sided-binder
    A claim without a proof that ranges over what was meant to be fixed. In
    `axiom f (n : ℕ) : 3 ≤ n` a side of the relation is the bound variable
    itself, so `n = 0` proves `False` (strong). A relation between fields of an
    arbitrary structure (medium) is false when the fields are independent. In
    `∀ x (z : ℝ), tr (s x) = z * tr x` the left side cannot depend on `z`, so
    `tr` is zero (medium; weak when only the left side has the variable). A
    variable in a hypothesis is constrained and is not listed. `--proved` lists
    proved theorems and constrained variables too, all weak: they are true, and
    may only be stated oddly.

self-proved-field
    A class or structure with fields `claim : Prop` and `h : claim`. An instance
    chooses the claim and proves it, so `True` will do. Strong when some file
    uses `.h`, because a proof then rests on it; weak when none does, where it
    can be an honest open input. `claim` used inside the type of another field
    is a parameter, and is not listed.

structure-word
    A theorem named for a structure that its statement does not have, such as
    `..._bijection` with no equivalence in it (medium). `unique` and `injective`
    are met by an equation, which is how Mathlib states them. A name can also
    say that something is not the case: read it.

uninhabited-class
    A class that no instance, definition or theorem of the folio provides. What
    assumes it shows clean axioms and is conditional on it. Always weak: a named
    open input is the honest way to state one.

Usage:
    python3 lean-assertion-audits.py [--root DIR] [--audit NAME ...] [--proved] [--weak] [--json]

DIR is searched for `*.lean`, outside `.lake`. Exit 0 whatever is found, 2 when
no Lean file was read.
"""
from __future__ import annotations

import re
import sys

import lean_text

HEAD = re.compile(r"^(axiom|class|structure)\s+([A-Za-z_][\w'.]*)", re.M)
NEXT = re.compile(
    r"^(?:axiom|class|structure|theorem|lemma|def|abbrev|instance|noncomputable|example|end|namespace|open|section|@\[)",
    re.M)
CARRIER = re.compile(r"^(?:structure|class)\s+([A-Za-z_][\w']*)([^\n]*)", re.M)
CLAIM = re.compile(r"^(axiom|theorem|lemma)\s+([A-Za-z0-9_.']+)\s*((?:[^\n]|\n[ \t]+)*)", re.M)

# The type of a binder says what it is; its name does not.
TYPED_BINDER = re.compile(r"([\(\{\[])\s*([\w'\s₀-₉]+?)\s*:\s*([^\)\}\]]+)[\)\}\]]")
PROPOSITION = re.compile(r"[<>=≤≥≠∈∉∣]|∀|∃|¬|Prop\b|Nonempty\b")
FAMILY = re.compile(r"→|->|\b(?:List|Multiset|Finset|Array|Fin)\b")

EXPLICIT_BINDER = re.compile(r"([(\[{])\s*([A-Za-z0-9_'’ ]+?)\s*:\s*[^)\]}]+?[)\]}]")
BINDER_TYPE = re.compile(r"[(\[{][^:()\[\]{}]*:([^)\]}]*)[)\]}]")

CLASS = re.compile(r"^[ \t]*(?:@\[[^\]]*\]\s*)*(?:private\s+|protected\s+)?class\s+([A-Za-z0-9_'.]+)", re.M)
ANY_CARRIER = re.compile(
    r"^[ \t]*(?:@\[[^\]]*\]\s*)*(?:private\s+|protected\s+)?(?:class|structure)\s+([A-Za-z0-9_'.]+)", re.M)
FIELD = re.compile(r"^[ \t]+([a-zA-Z_][A-Za-z0-9_']*)[ \t]*:[ \t]*([^\n]*)$", re.M)
PROVIDER = re.compile(
    r"^[ \t]*(?:@\[[^\]]*\]\s*)*(?:private\s+|protected\s+|noncomputable\s+|partial\s+|unsafe\s+)*"
    r"(?:instance|def|theorem|abbrev)\b", re.M)
NEW_DECL = re.compile(
    r"\n(?:theorem|lemma|def|instance|abbrev|structure|class|inductive|end|namespace|open|section|variable|@\[)")
IDENT = re.compile(r"[A-Za-z_][A-Za-z0-9_'.]*")

# What a statement must have to earn each word in the name of the theorem.
EQUATION = r"∃!|Unique|Subsingleton|=|↔|HEq|≃"
WORDS = {word: re.compile(needs) for words, needs in {
    "biject bijection": r"Equiv|Bijective|≃|Bijection",
    "iff": r"↔|Iff",
    "injective": rf"Injective|InjOn|{EQUATION}",
    "surjective": r"Surjective|SurjOn|∃|Set\.range|Function\.range",
    "unique": EQUATION,
    "iso isomorphism": r"≅|Iso\b|Equiv|≃|=",
    "continuous": r"Continuous",
    "integrable": r"Integrable|IntegrableOn",
}.items() for word in words.split()}


def bodies(code: str):
    """(kind, name, line, text) of each axiom, class and structure."""
    for m in HEAD.finditer(code):
        end = NEXT.search(code, m.start() + 1)
        yield m[1], m[2], lean_text.line_of(code, m.start()), code[m.start():end.start() if end else len(code)]


def wide_axiom(files, proved):
    declared = {m[1]: bool(re.search(r":\s*Prop\b", m[2])) for f in files for m in CARRIER.finditer(f.code)}
    for path, code in ((f.path, f.code) for f in files):
        for kind, name, line, text in bodies(code):
            if kind != "axiom":
                continue
            signature = text.split(":=")[0]
            binders = TYPED_BINDER.findall(signature)
            if not binders and re.search(r":\s*Type\b", signature):
                yield path, line, name, "medium", "a type about which nothing is assumed"
                continue
            data = [(names.strip(), t.strip()) for bracket, names, t in binders
                    if bracket != "[" and not re.match(r"(?:Type|Sort)\b", t) and not PROPOSITION.search(t)]
            # True for a `Prop`-valued structure, which is a hypothesis; None for a type of a library.
            is_prop = [declared.get(t.split()[0].split(".")[-1]) for _, t in data]
            structures = [f"{n} : {t}" for (n, t), prop in zip(data, is_prop) if prop is False]
            families = [f"{n} : {t}" for n, t in data if FAMILY.search(t)]
            if structures and True not in is_prop:
                yield path, line, name, "strong", "for every " + ", ".join(structures)
            elif len(families) > 1:
                yield path, line, name, "medium", "independently for " + ", ".join(families)


def empty_carrier(files, proved):
    for path, code in ((f.path, f.code) for f in files):
        for kind, name, line, text in bodies(code):
            if kind == "axiom":
                continue
            first, *rest = text.split("\n")
            fields = [x.strip() for x in rest if x.startswith((" ", "\t")) and ":" in x]
            if not fields and "extends" not in first:
                yield path, line, name, "strong", "no field"
            elif fields and all(re.fullmatch(r"\w+\s*:\s*(?:Prop|True)", f) for f in fields):
                yield path, line, name, "strong", "only " + ", ".join(fields)


def top_level(text: str, opening="([{", closing=")]}"):
    """(index, character) of each character outside every bracket."""
    depth = 0
    for i, ch in enumerate(text):
        if ch in opening:
            depth += 1
        elif ch in closing:
            depth -= 1
        elif depth == 0:
            yield i, ch


def relation(text: str):
    """(left, relation, right) at the first `=`, `≤`, `≥`, `<` or `>` outside brackets, or None."""
    for i, ch in top_level(text):
        around = text[max(i - 1, 0):i], text[i + 1:i + 2]
        if ch in "≤≥" or (ch == "=" and around[0] not in tuple("<>!:=") and around[1] not in ("=", ">")) or (
                ch in "<>" and around[0].isspace() and around[1].isspace()):
            return text[:i], ch, text[i + 1:]
    return None


def quantified(statement: str):
    """(binders, body), from `∀ binders, body` or `binders : body`, or None."""
    if m := re.search(r"∀([^,]*),(.*)", statement, re.S):
        return m[1], m[2]
    for i, ch in top_level(statement, "([{⦃", ")]}⦄"):
        if ch == ":" and statement[i + 1:i + 2] not in ("=", ":") and statement[i - 1:i] != ":":
            return statement[:i], statement[i + 1:]
    return None


def one_sided_binder(files, proved):
    for path, code in ((f.path, f.code) for f in files):
        for m in CLAIM.finditer(code):
            kind, name, rest = m.groups()
            unproved = kind == "axiom" or "sorry" in rest or not (":=" in rest or re.search(r"\bby\b", rest))
            if not (unproved or proved) or not (split := quantified(rest.split(":=")[0])):
                continue
            binders, body = split
            arrows = [i for i, ch in top_level(body) if ch == "→"]
            start = arrows[-1] + 1 if arrows else 0
            if not (sides := relation(body[start:])):
                continue
            left, sign, right = sides
            given = body[:start] + " " + " ".join(BINDER_TYPE.findall(binders))
            for bracket, names in EXPLICIT_BINDER.findall(binders):
                for var in names.split() if bracket == "(" else ():
                    word = re.compile(rf"(?<![A-Za-z0-9_']){re.escape(var)}(?![A-Za-z0-9_'])")
                    on_left, on_right = bool(word.search(left)), bool(word.search(right))
                    constrained = bool(word.search(given))
                    if on_left == on_right or (constrained and not proved):
                        continue
                    if sign != "=" and (right if on_right else left).strip() == var:
                        grade, detail = "strong", f"`{var}` is a whole side of `{sign}`"
                    elif not arrows and re.search(rf"(?<![A-Za-z0-9_']){re.escape(var)}\.", left + sign + right):
                        grade, detail = "medium", f"`{sign}` between fields of an arbitrary `{var}`"
                    elif sign == "=" and len(var) <= 3:
                        # A long name on one side is usually the subject of a definition.
                        grade, detail = ("medium" if on_right else "weak"), f"`{var}` is only on the {'right' if on_right else 'left'} of `=`"
                    else:
                        continue
                    yield path, lean_text.line_of(code, m.start()), name, grade if unproved and not constrained else "weak", detail


def self_proved_field(files, proved):
    projected = {name for f in files for name in re.findall(r"\.\s*([A-Za-z_][A-Za-z0-9_']*)", f.code)}
    for path, code in ((f.path, f.code) for f in files):
        carriers = list(ANY_CARRIER.finditer(code))
        for m, after in zip(carriers, [*carriers[1:], None]):
            fields = [(x[1], x[2].strip(), x.start())
                      for x in FIELD.finditer(code, m.start(), after.start() if after else len(code))]
            for claim, kind, at in fields:
                if kind == "Prop" and (proofs := [name for name, t, _ in fields if t == claim]):
                    used = projected & set(proofs)
                    yield (path, lean_text.line_of(code, at), f"{m[1]}.{claim}", "strong" if used else "weak",
                           f"proved by its own field {', '.join(proofs)}, which {'a proof uses' if used else 'nothing uses'}")


def structure_word(files, proved):
    for f in files:
        for d in f.decls:
            if d.kind in lean_text.PROVABLE:
                name = re.sub(r"(?<=[a-z0-9])(?=[A-Z])", "_", d.name.split(".")[-1]).lower()
                for word in sorted(WORDS.keys() & set(name.split("_"))):
                    if not WORDS[word].search(d.statement):
                        yield f.path, d.line, d.name, "medium", f"`{word}`: {' '.join(d.statement.split())[:200]}"


def result_type(code: str, at: int) -> str:
    """The type a declaration gives, from its first `:` outside brackets to its body.

    What stands before that colon is in brackets, and is assumed, not given.
    """
    depth, start = 0, None
    for i in range(at, min(at + 4000, len(code))):
        ch = code[i]
        if ch in "([{":
            depth += 1
        elif ch in ")]}":
            if start is not None and depth == 0:
                return code[start:i]
            depth = max(0, depth - 1)
        elif depth == 0:
            if code.startswith(":=", i) or (ch == "\n" and NEW_DECL.match(code, i)) or (
                    start is not None and re.compile(r"where(?![A-Za-z0-9])").match(code, i)):
                return code[start:i] if start is not None else ""
            if ch == ":" and start is None:
                start = i + 1
    return code[start:at + 4000] if start is not None else ""


def uninhabited_class(files, proved):
    # A definition by cases has no `:=`, so its text answers would be read as part of its type.
    codes = [re.sub(r'"(?:\\.|[^"\\])*"', '""', f.code) for f in files]
    given = {name.split(".")[-1] for code in codes for m in PROVIDER.finditer(code)
             for name in IDENT.findall(result_type(code, m.end()))}
    for f in files:
        for m in CLASS.finditer(f.code):
            if m[1].split(".")[-1] not in given:
                yield f.path, lean_text.line_of(f.code, m.start()), m[1], "weak", "no declaration provides it"


AUDITS = {
    "wide-axiom": wide_axiom,
    "empty-carrier": empty_carrier,
    "one-sided-binder": one_sided_binder,
    "self-proved-field": self_proved_field,
    "structure-word": structure_word,
    "uninhabited-class": uninhabited_class,
}


def run(root, names=None, proved=False):
    return lean_text.run(AUDITS, root, names, proved=proved)


if __name__ == "__main__":
    sys.exit(lean_text.main(__doc__, AUDITS, graded=True, flags={
        "proved": "one-sided-binder: read proved theorems and constrained variables too"}))
