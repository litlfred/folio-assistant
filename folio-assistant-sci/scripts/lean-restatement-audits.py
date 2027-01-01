#!/usr/bin/env python3
"""Three text audits for Lean theorems that restate what they are given.

Each lists CANDIDATES for a reader, never verdicts:

self-assuming
    The proof hands a hypothesis back as the conclusion. Six forms, named in
    the finding: the proof is a hypothesis, an instance found again, a field of
    a carrier, a tuple of fields, a tuple of hypotheses, or a rewrite that uses
    only the theorem's own equations. An `Iff` built from two implications, a
    tuple that permutes its fields, an applied hypothesis and a rewrite that
    uses a lemma all do work, and are not listed. A carrier is resolved in the
    file that declares it, so the count is a floor.

sibling-hypothesis
    An explicit hypothesis whose text is the conclusion of a theorem in another
    file of the same directory, up to the names of the parameters. Files under
    a directory named `lean` are a library, where a file can import the other,
    and are skipped. Side conditions that name nothing specific (`q ≠ 0`) are
    dropped. The two files may still assume different things: read both.

vacuous-existential
    A conclusion `∃ x, x = e`, also under one `∀`. It holds for every
    well-typed `e`, so it says nothing about `e`. State the equation instead.

Usage:
    python3 lean-restatement-audits.py [--root DIR] [--audit NAME ...] [--json]

DIR is searched for `*.lean`, outside `.lake`. Exit 0 whatever is found, 2 when
no Lean file was read.
"""
from __future__ import annotations

import pathlib
import re
import sys

import lean_text

OPEN, CLOSE = "([{⟨⦃", ")]}⟩⦄"
# Lean names are Unicode: an ASCII class misses `hγ₁` and `κ`, and then reports nothing.
IDENT = r"[^\W\d][\w'!?]*"

DECL = re.compile(
    r"^(?P<kind>theorem|lemma|def|example)\s+(?P<name>[A-Za-z_][A-Za-z0-9_.']*)\s*(?P<rest>.*?)"
    r"(?=^\s*(?:@\[|/--|--|theorem|lemma|def|structure|class|instance|abbrev|noncomputable|end|namespace|\Z))",
    re.S | re.M)
EXPLICIT = re.compile(r"\((?P<names>[^():]+?)\s*:\s*(?P<type>(?:[^()]|\([^()]*\))*)\)")
INSTANCE = re.compile(r"\[(?P<names>[^\[\]:]+?)\s*:\s*(?P<type>(?:[^\[\]]|\[[^\[\]]*\])*)\]")
ANONYMOUS = re.compile(r"\[(?P<type>[^\[\]:]+?)\]")
IMPLICIT = re.compile(r"\{(?P<names>[^{}:]+?)\s*:\s*(?P<type>(?:[^{}]|\{[^{}]*\})*)\}")

# The parameters of a carrier may take several lines before `where`.
CARRIER = re.compile(
    r"^\s*(?:@\[[^\]]*\]\s*)?(?:class|structure)\s+(?P<name>[A-Za-z_][A-Za-z0-9_.']*)"
    r"(?:(?:[^\n]*\n(?=[ \t]*\S)){0,6}?[^\n]*?)\bwhere\b"
    r"(?P<body>(?:\n(?:[ \t]+[^\n]*|[ \t]*))*)", re.M)
FIELD = re.compile(rf"^[ \t]+(?P<field>{IDENT})\s*:\s*(?P<type>.+)$")

PROJECTION = re.compile(rf"^(?P<binder>{IDENT})\.(?P<field>{IDENT})$")
APPLIED_PROJECTION = re.compile(rf"^(?P<binder>{IDENT})\.(?P<field>{IDENT})(?:\s.*)?$", re.S)
NAME = r"[A-Za-z_][A-Za-z0-9_'₀-₉]*"
FOUND_INSTANCE = re.compile(r"by\s+(?:exact\s+)?infer_instance|inferInstance|by\s+exact\s+inferInstance")
REWRITE_ONLY = re.compile(r"by\s+(?:rw|rewrite)\s*\[(?P<rules>[^\[\]]+)\]")

DATA_TYPE = re.compile(r"Type\*?|Type \S+|Sort \S+|ℕ|ℤ|ℚ|ℝ|ℂ|Prop|Bool")
GENERIC = set(
    "Real Nat Int Rat Complex Set Finset Function sqrt exp log abs sin cos sinh cosh card Fin "
    "True False fun Type Prop Even Odd".split())

EXISTS_EQ = re.compile(
    r"^∃\s*\(?\s*(?P<var>[^\W\d][\w']*)\s*(?::\s*[^,)]+?)?\s*\)?\s*,\s*(?P=var)\s*=\s*(?P<rhs>.+)$", re.S)


def norm(s: str) -> str:
    return re.sub(r"\s+", " ", s).strip()


def closing(s: str, i: int) -> int:
    """Index of the bracket that closes the one at `s[i]`, or -1."""
    depth = 0
    for j in range(i, len(s)):
        depth += (s[j] in OPEN) - (s[j] in CLOSE)
        if depth == 0:
            return j
    return -1


def split_top(text: str, *seps: str) -> list[str]:
    """Split `text` at each separator that stands outside every bracket."""
    parts, depth, start, i = [], 0, 0, 0
    while i < len(text):
        step = 1
        if text[i] in OPEN:
            depth += 1
        elif text[i] in CLOSE:
            depth -= 1
        elif depth == 0 and (hit := next((s for s in seps if text.startswith(s, i)), None)):
            parts.append(text[start:i])
            step = len(hit)
            start = i + step
        i += step
    return [p.strip() for p in [*parts, text[start:]]]


def unwrap(s: str) -> str:
    """Drop parentheses around the whole of `s`."""
    s = s.strip()
    while s.startswith("(") and closing(s, 0) == len(s) - 1:
        s = s[1:-1].strip()
    return s


def signature(sig: str):
    """(binder text, conclusion), split at the first `:` outside brackets, or None.

    The first, not the last: a conclusion may have a colon of its own
    (`∀ x : T, P x`), while the colons of binders are inside brackets.
    """
    depth = 0
    for i, ch in enumerate(sig):
        depth += (ch in "([{") - (ch in ")]}")
        if ch == ":" and depth == 0 and not sig.startswith(":=", i):
            return sig[:i], norm(sig[i + 1:])
    return None


def proof_starts(body: str) -> list[int]:
    """Every `:=` outside brackets; `(x := y)` is a named argument."""
    at, depth = [], 0
    for i, ch in enumerate(body):
        if ch in OPEN:
            depth += 1
        elif ch in CLOSE:
            depth = max(0, depth - 1)
        elif depth == 0 and body.startswith(":=", i):
            at.append(i)
    return at


def skip_binders(s: str, i: int, end: str) -> tuple[list[str], int]:
    """The names bound from `s[i]` up to `end`, and the index after `end`."""
    names = []
    while i < len(s):
        if s[i].isspace():
            i += 1
        elif s.startswith(end, i):
            i += len(end)
            break
        elif s[i] in "({[":
            j = closing(s, i)
            if j < 0:
                break
            names.append(split_top(s[i + 1:j], ":")[0])
            i = j + 1
        else:
            start = i
            while i < len(s) and s[i] not in ":({[" and not s.startswith(end, i):
                i += 1
            names.append(s[start:i].strip())
            if i < len(s) and s[i] == ":":
                depth = 0
                while i < len(s) and not (depth == 0 and s.startswith(end, i)):
                    depth += (s[i] in OPEN) - (s[i] in CLOSE)
                    i += 1
                i = min(i + len(end), len(s))
                break
    return [n for n in names if n], i


def drop_binder_types(s: str) -> str:
    """`∀ (x : T), P` -> `∀ x, P` and `fun j : U => e` -> `fun j => e`.

    A field spells the type out and the theorem leaves Lean to infer it, so
    this equates two spellings of one proposition and nothing more.
    """
    out, i = [], 0
    while i < len(s):
        if s[i] in "∀∃":
            word, end, size = s[i], ",", 1
        elif s[i] == "λ":
            word, end, size = "fun", "=>", 1
        elif re.compile(r"(?<![\w'])fun(?![\w'])").match(s, i):
            word, end, size = "fun", "=>", 3
        else:
            out.append(s[i])
            i += 1
            continue
        names, i = skip_binders(s, i + size, end)
        out.append(f"{word} {' '.join(names)}{', ' if end == ',' else ' => '}")
    return norm("".join(out))


def same(a: str, b: str) -> bool:
    a, b = norm(unwrap(a)), norm(unwrap(b))
    return a == b or drop_binder_types(a) == drop_binder_types(b)


def tuple_parts(proof: str):
    """The components of an anonymous constructor that is the whole term, or None."""
    t = proof.strip()
    return split_top(t[1:-1], ",") if t.startswith("⟨") and closing(t, 0) == len(t) - 1 else None


def conjuncts(statement: str):
    """The conjuncts of `statement`, or None. A top-level `↔`, `→` or quantifier is not one."""
    c = unwrap(statement)
    if len(split_top(c, "↔", "<->", "→", "->", ",")) > 1:
        return None
    parts = split_top(c, "∧", "/\\")
    return parts if len(parts) > 1 and all(parts) else None


def flatten(parts: list[str], expand) -> list[str]:
    """Splice the right end only: `⟨a, ⟨b, c⟩⟩` is `⟨a, b, c⟩`, `⟨⟨a, b⟩, c⟩` is not."""
    while (sub := expand(parts[-1])) and len(sub) > 1:
        parts = parts[:-1] + sub
    return parts


def carriers(src: str) -> dict[str, dict[str, str]]:
    """The fields of each class and structure declared in `src`, with their types."""
    found = {}
    for m in CARRIER.finditer(src):
        fields, last = {}, None
        for line in filter(str.strip, m["body"].split("\n")):
            if f := FIELD.match(line):
                last = f["field"]
                fields[last] = f["type"].strip()
            elif last:
                fields[last] += " " + line.strip()
            else:
                break
        found[m["name"]] = fields
    return found


def field_type(binder: str, field: str, fields: dict[str, str]) -> str | None:
    """The type of `binder.field` as the theorem writes it, with the binder on each sibling."""
    if field not in fields:
        return None
    text = norm(fields[field])
    for other in fields:
        if other != field:
            text = re.sub(rf"(?<![.\w]){re.escape(other)}\b", f"{binder}.{other}", text)
    return text


def is_equation(t: str) -> bool:
    return len(split_top(re.sub(r"(?<=[:<>≤≥!=])=|=(?=[=>])", "·", t), "=")) > 1


def restated(proof: str, conclusion: str, binder_text: str, classes: dict):
    """(form, what is handed back) when the proof only restates a hypothesis, or None."""
    binders = {name: norm(b["type"]) for rx in (EXPLICIT, INSTANCE, IMPLICIT)
               for b in rx.finditer(binder_text) for name in b["names"].split()}
    unnamed = [norm(b["type"]) for b in ANONYMOUS.finditer(binder_text)]
    for t in filter(None, unnamed):
        # Lean projects a field of an unnamed instance through the class name.
        if (name := t.split()[0].lstrip("@")) in classes:
            binders.setdefault(name, t)

    def field(binder, name):
        """The two spellings of the type of `binder.name`."""
        fields = classes.get((binders.get(binder) or "?").split()[0].lstrip("@"), {})
        return [norm(fields[name]), field_type(binder, name, fields)] if name in fields else []

    if FOUND_INSTANCE.fullmatch(proof):
        named = [norm(b["type"]) for b in INSTANCE.finditer(binder_text)]
        return ("instance", conclusion) if conclusion in named + unnamed else None
    if re.fullmatch(IDENT, proof):
        return ("hypothesis", proof) if binders.get(proof) == conclusion else None
    if m := APPLIED_PROJECTION.match(proof):
        return ("field", f"{m['binder']}.{m['field']}") if conclusion in field(m["binder"], m["field"]) else None
    if (parts := tuple_parts(proof)) is not None:
        wanted = conjuncts(conclusion)
        if wanted is None:
            return None
        shapes = [(parts, wanted), (flatten(parts, tuple_parts), flatten(wanted, conjuncts))]
        shapes = [(p, w) for p, w in shapes if len(p) == len(w) > 1]
        for p, w in shapes:
            ms = [PROJECTION.match(x) for x in p]
            if all(ms) and len({m["binder"] for m in ms}) == 1 and all(
                    any(same(t, c) for t in field(m["binder"], m["field"])) for m, c in zip(ms, w)):
                return "fields", ", ".join(p)
        for p, w in shapes:
            if all(re.fullmatch(NAME, x) and x in binders and same(binders[x], c) for x, c in zip(p, w)):
                return "hypotheses", ", ".join(p)
        return None
    # A `:=` left in the conclusion belongs to a `have`, not to this theorem.
    if (m := REWRITE_ONLY.fullmatch(proof)) and ":=" not in conclusion:
        rules = [r.strip().lstrip("←").strip() for r in m["rules"].split(",")]
        if all(r in binders and is_equation(binders[r]) for r in rules):
            return "rewrite", ", ".join(rules)
    return None


def self_assuming(files):
    for path, code in ((f.path, f.code) for f in files):
        classes = carriers(code)
        for m in DECL.finditer(code):
            at = proof_starts(m["rest"]) if m["kind"] in ("theorem", "lemma") else []
            if not at or not (split := signature(m["rest"][:at[-1]])) or not split[1]:
                continue
            proof = norm(m["rest"][at[-1] + 2:])
            # Two other spellings of the anonymous constructor.
            proof = re.sub(r"^by\s+exact\s+(⟨.*⟩)$", r"\1", proof)
            proof = re.sub(rf"^And\.intro\s+({NAME})\s+({NAME})$", r"⟨\1, \2⟩", proof)
            if hit := restated(proof, split[1], split[0], classes):
                yield path, lean_text.line_of(code, m.start()), m["name"], f"{hit[0]}: {hit[1]}  ⊢  {split[1]}"


def rename(text: str, names: set[str]) -> str:
    """Number the parameter names of a declaration in the order they appear."""
    order: dict[str, str] = {}
    return re.sub(rf"(?<![.\w]){NAME}",
                  lambda m: order.setdefault(m[0], f"#{len(order)}") if m[0] in names else m[0], text)


def sibling_hypothesis(files):
    directories: dict[pathlib.PurePath, list] = {}
    for path, code in ((f.path, f.code) for f in files):
        directory = pathlib.PurePath(path).parent
        if "lean" not in directory.parts:
            directories.setdefault(directory, []).append((path, code))
    for _, siblings in sorted(directories.items()):
        concluded: dict[str, list] = {}
        assumed = []
        for path, code in siblings:
            for m in DECL.finditer(code):
                at = proof_starts(m["rest"])
                if m["kind"] not in ("theorem", "lemma") or not (split := signature(m["rest"][:at[0]] if at else m["rest"])):
                    continue
                groups = sorted((b.start(), b["names"].split(), norm(b["type"]), rx is EXPLICIT)
                                for rx in (EXPLICIT, INSTANCE, IMPLICIT) for b in rx.finditer(split[0]))
                names = {name for _, group, _, _ in groups for name in group}
                if split[1]:
                    concluded.setdefault(rename(split[1], names), []).append((path, m["name"]))
                line = lean_text.line_of(code, m.start())
                assumed += [(path, line, m["name"], name, kind, rename(kind, names))
                            for _, group, kind, explicit in groups if explicit and not DATA_TYPE.fullmatch(kind)
                            for name in group]
        for path, line, decl, name, kind, key in assumed:
            if set(re.findall(r"[A-Za-z_][A-Za-z0-9_']{2,}", key)) - GENERIC:
                for other, theorem in concluded.get(key, []):
                    if other != path:
                        yield path, line, decl, f"({name} : {kind}) is proved by {theorem} in {pathlib.PurePath(other).name}"


def vacuous_existential(files):
    for path, code in ((f.path, f.code) for f in files):
        for m in DECL.finditer(code):
            at = m["rest"].rfind(":=")
            if at < 0 or not (split := signature(m["rest"][:at])):
                continue
            statement = split[1]
            if statement.startswith("∀") and len(parts := split_top(statement, ",")) > 1:
                statement = ", ".join(parts[1:])
            hit = EXISTS_EQ.match(statement)
            # A connective outside the equation may carry the content.
            if hit and len(split_top(hit["rhs"], "∧", "∨", "→", "↔")) == 1:
                yield path, lean_text.line_of(code, m.start()), m["name"], split[1]


AUDITS = {
    "self-assuming": self_assuming,
    "sibling-hypothesis": sibling_hypothesis,
    "vacuous-existential": vacuous_existential,
}


def run(root, names=None):
    return lean_text.run(AUDITS, root, names)


if __name__ == "__main__":
    sys.exit(lean_text.main(__doc__, AUDITS))
