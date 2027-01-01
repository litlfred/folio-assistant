#!/usr/bin/env python3
"""Seed check for QA criterion `misstatement-knot-link-census`.

Reads a folio's Markdown, finds the knots and links each line names (census
names such as 4_1, 7^2_1, L7a6, K4a1; torus notation T(2,5); nicknames such as
"figure-eight" or "Whitehead"), the braid words it writes (\\sigma_i^{k}) and
the hyperbolic volumes it quotes, and checks with SnapPy that they agree with
one another on that line:

- a nickname denotes one of the census objects named on its line;
- a braid word closes to one of the objects named on its line;
- a quoted volume is the volume of one of the objects on its line, to the
  digits quoted.

It writes a witness (`knot-link-census-witness/v1`) that the sweep checker in
pipeline/qa-checkers-misstatement.ts reads. A disagreement is a CANDIDATE for
the `misstatement` reviewer, never a verdict: the line may compare two
different objects on purpose. A check SnapPy cannot settle (a non-hyperbolic
link outside the torus table; anything needing Sage) is recorded with
`agree: null` and a note, never as agreement.

Skill: misstatement-audit-folio-assistant-sci.

Usage:
  python3 scripts/knot-link-census-probe.py --root <folio repo> \\
      --out <site dir>/audits/knot-link-census.witness.json [paths...]

Paths default to every *.md under --root, skipping library/ (a source's own
text is the source's, not the folio's) and node_modules/.
"""
from __future__ import annotations

import argparse
import datetime as _dt
import hashlib
import json
import os
import re
import sys
import warnings

warnings.filterwarnings("ignore")

try:
    import snappy  # type: ignore
except ImportError:  # pragma: no cover - environment dependent
    snappy = None

SCHEMA = "knot-link-census-witness/v1"

# A file that names a knot or link at all. Every such file is recorded in the
# witness, with its hash, even when no line pairs two objects, so the sweep
# checker can tell "checked, nothing paired" from "never checked". Keep in
# step with NAMES_A_KNOT in pipeline/qa-checkers-misstatement.ts.
NAMES_A_KNOT = re.compile(
    r"\d\^\{?\d\}?_\{?\d|(?<![\w\\^{}])\d{1,2}_\{?\d|(?<![\w])[LK]\d{1,2}[an]\d|\\sigma_|T[_(]\{?\(?\d,\s*\d"
    r"|[Ww]hitehead|[Bb]orromean|figure[- ]eight|trefoil|cinquefoil|Hopf link|Solomon"
)

SUP = str.maketrans("⁰¹²³⁴⁵⁶⁷⁸⁹", "0123456789")
SUB = str.maketrans("₀₁₂₃₄₅₆₇₈₉", "0123456789")

# Census names. A Rolfsen link 7^2_1 in TeX or Unicode, a Rolfsen knot 4_1,
# a Hoste-Thistlethwaite / LinkInfo name. The look-behind keeps \sigma_1,
# q_0, m_e and the like out: a census name starts at a non-word boundary
# with a digit.
RE_ROLFSEN_LINK = re.compile(
    r"(?<![\w\\^{])(\d{1,2})\^\{?(\d)\}?_\{?(\d{1,3})\}?(?![\w}])"
    r"|(?<![\w\\^{])(\d{1,2})_\{?(\d{1,3})\}?\^\{?(\d)\}?(?![\w}])"
    r"|(?<![\w])(\d{1,2})([²³⁴⁵])([₀-₉]{1,3})"
)
RE_ROLFSEN_KNOT = re.compile(r"(?<![\w\\^{}])(\d{1,2})_\{?(\d{1,3})\}?(?![\w}^])")
RE_HT = re.compile(r"(?<![\w])([LK])(\d{1,2})([an])(\d{1,5})(?![\w])")
RE_TORUS = re.compile(r"T[_(]\{?\(?(\d),\s*(\d{1,2})\)?\}?")

# Nicknames, each to the census name it denotes.
NICKNAMES = [
    (re.compile(r"\bfigure[- ]eight\b", re.I), "4_1"),
    (re.compile(r"\btrefoil\b", re.I), "3_1"),
    (re.compile(r"\bcinquefoil\b", re.I), "5_1"),
    (re.compile(r"\bseptafoil\b", re.I), "7_1"),
    (re.compile(r"\bWhitehead\b"), "5^2_1"),
    (re.compile(r"\bBorromean\b", re.I), "6^3_2"),
    (re.compile(r"\bHopf link\b", re.I), "2^2_1"),
    (re.compile(r"\bSolomon\b", re.I), "4^2_1"),
    (re.compile(r"\bstevedore\b", re.I), "6_1"),
    (re.compile(r"\bthree[- ]twist\b", re.I), "5_2"),
]

RE_SIGMA = re.compile(r"(\\bar\s*|\\overline\{\s*)?\\sigma_\{?(-?\d+)\}?\}?(?:\^\{?(-?\d+)\}?)?")
THIN_SPACE = re.compile(r"\\[,;!: ]")
RE_DOTS = re.compile(r"\\[cl]?dots")
RE_BRAID_GROUP = re.compile(r"B_\{?(\d+)\}?")
# The keyword, an optional argument "(4_1)", then only equalities up to the
# number: "Vol(5^2_1) = 4G \approx 3.6639" yes, "Vol(4_1)/\hbar^2 \approx
# 206.77" no (a ratio is not the volume).
_EQ = r"(?:=|\\approx|≈|\\simeq)"
RE_VOLUME = re.compile(
    r"(?<![/\w])\s*(?:\b[Vv]ol(?:ume)?\b|\\mathrm\{Vol\}|\\operatorname\{Vol\}|\\rm vol)"
    r"(?:\s*(\([^()\n]{0,24}\)))?[\s$}]*"
    r"(?:" + _EQ + r"\s*[^\s/=≈$]{1,8}\s*)*" + _EQ + r"?\s*\$?\s*(?<![\d.])(\d+\.\d{3,})"
)

# Torus knots and links SnapPy cannot identify (not hyperbolic): one alias
# set per object, so two names can still be compared.
TORUS = {
    (2, 2): {"2^2_1", "L2a1", "T(2,2)"},
    (2, 3): {"3_1", "K3a1", "T(2,3)"},
    (2, 4): {"4^2_1", "L4a1", "T(2,4)"},
    (2, 5): {"5_1", "K5a2", "T(2,5)"},
    (2, 6): {"6^2_1", "L6a3", "T(2,6)"},
    (2, 7): {"7_1", "K7a7", "T(2,7)"},
    (3, 4): {"8_19", "K8n3", "T(3,4)"},
    (3, 5): {"10_124", "T(3,5)"},
}
ALIAS = {name: frozenset(names) for names in TORUS.values() for name in names}


class Obj:
    """One knot or link a line mentions, with what SnapPy says it is."""

    def __init__(self, label: str, kind: str):
        self.label = label
        self.kind = kind  # name | nickname | torus | braid
        self.names: set[str] = set()
        self.volume: float | None = None
        self.error: str | None = None

    def as_json(self) -> dict:
        return {
            "label": self.label,
            "kind": self.kind,
            "identified_as": sorted(self.names),
            "volume": None if self.volume is None else round(self.volume, 10),
            **({"error": self.error} if self.error else {}),
        }


def _identify(obj: Obj, link) -> None:
    ext = link.exterior()
    vol = float(ext.volume())
    if vol > 0.1:
        obj.volume = vol
        obj.names = {str(m).split("(")[0] for m in ext.identify()}
    else:
        obj.volume = 0.0
    obj.names.add(obj.label) if obj.kind == "name" else None
    if obj.label in ALIAS:
        obj.names |= ALIAS[obj.label]


def torus_names(p: int, q: int) -> set[str]:
    p, q = sorted((abs(p), abs(q)))
    key = f"T({p},{q})"
    return set(ALIAS.get(key, {key}))


def named(label: str, kind: str = "name") -> Obj:
    obj = Obj(label, kind)
    if label.startswith("T("):
        p, q = (int(x) for x in label[2:-1].split(","))
        obj.names = torus_names(p, q)
        obj.volume = 0.0
        return obj
    try:
        _identify(obj, snappy.Link(label))
    except Exception as e:  # unknown name, or SnapPy cannot build it
        obj.error = f"{type(e).__name__}: {e}"
    return obj


def destabilize(gens: list[int]) -> list[int]:
    """Markov destabilisation: while the highest (or, by the flip
    sigma_i -> sigma_{n-i}, the lowest) generator occurs exactly once, with
    exponent +-1, drop it. The closure is unchanged, and a closure SnapPy
    cannot identify (a torus link on three strands) often lands in the torus
    table on two."""
    while True:
        used = {abs(g) for g in gens}
        if len(used) < 2:
            return gens
        hi, lo = max(used), min(used)
        if sum(abs(g) == hi for g in gens) == 1:
            gens = [g for g in gens if abs(g) != hi]
        elif sum(abs(g) == lo for g in gens) == 1:
            gens = [(1 if g > 0 else -1) * (abs(g) - lo) for g in gens if abs(g) != lo]
        else:
            return gens


def braid(word: list[tuple[int, int]], strands_hint: int | None, label: str) -> Obj:
    obj = Obj(label, "braid")
    zero_based = any(i == 0 for i, _ in word)
    gens: list[int] = []
    for i, k in word:
        g = i + 1 if zero_based else i
        if g <= 0:
            obj.error = f"generator index {i} out of range"
            return obj
        gens += [g if k > 0 else -g] * abs(k)
    if not gens:
        obj.error = "empty word"
        return obj
    strands = max(abs(g) for g in gens) + 1
    if strands_hint and strands_hint > strands:
        strands = strands_hint
    obj.label = f"{label} (indexing {'0' if zero_based else '1'}-based, {strands} strands)"
    # A word in B_n that does not use the last generator adds unlinked
    # unknots; SnapPy's braid_closure only knows the generators used.
    if strands > max(abs(g) for g in gens) + 1:
        obj.error = f"word uses fewer strands than B_{strands}: closure has a split unknot"
        return obj
    gens = destabilize(gens)
    # (sigma_1 ... sigma_{p-1})^q closes to the torus link T(p, q), and a
    # single generator on two strands to T(2, n).
    top = max(abs(g) for g in gens)
    run = list(range(1, top + 1))
    for sign in (1, -1):
        cycle = [sign * g for g in run]
        if len(gens) % top == 0 and gens == cycle * (len(gens) // top):
            obj.names = torus_names(top + 1, len(gens) // top)
            obj.volume = 0.0
            return obj
    try:
        _identify(obj, snappy.Link(braid_closure=gens))
    except Exception as e:
        obj.error = f"{type(e).__name__}: {e}"
    return obj


def same(a: Obj, b: Obj) -> bool | None:
    """True or False when SnapPy (or the torus table) can say; None when not."""
    if a.error or b.error:
        return None
    if a.names & b.names:
        return True
    ta = {n for n in a.names if n.startswith("T(")}
    tb = {n for n in b.names if n.startswith("T(")}
    if ta and tb:
        return False  # two different torus knots or links
    if (a.volume or 0) > 0.1 and (b.volume or 0) > 0.1:
        return False if abs(a.volume - b.volume) > 1e-6 else None
    if (a.volume or 0) > 0.1 or (b.volume or 0) > 0.1:
        return False  # one hyperbolic, one not
    return None  # two non-hyperbolic objects outside the table


def names_on(seg: str) -> list[tuple[int, int, str]]:
    """Census names in a segment, as (start, end, canonical name)."""
    out: list[tuple[int, int, str]] = []
    for m in RE_ROLFSEN_LINK.finditer(seg):
        if m.group(1):
            n = f"{m.group(1)}^{m.group(2)}_{m.group(3)}"
        elif m.group(4):
            n = f"{m.group(4)}^{m.group(6)}_{m.group(5)}"
        else:
            n = f"{m.group(7)}^{m.group(8).translate(SUP)}_{m.group(9).translate(SUB)}"
        out.append((m.start(), m.end(), n))
    taken = [(a, b) for a, b, _ in out] + [(m.start(), m.end()) for m in RE_SIGMA.finditer(seg)]
    for m in RE_ROLFSEN_KNOT.finditer(seg):
        if 3 <= int(m.group(1)) <= 12 and not any(a <= m.start() < b for a, b in taken):
            out.append((m.start(), m.end(), f"{m.group(1)}_{m.group(2)}"))
    for m in RE_HT.finditer(seg):
        out.append((m.start(), m.end(), "".join(m.groups())))
    for m in RE_TORUS.finditer(seg):
        p, q = sorted((int(m.group(1)), int(m.group(2))))
        out.append((m.start(), m.end(), f"T({p},{q})"))
    return sorted(out)


RE_POWER_AFTER = re.compile(r"^\s*\)\s*\^\s*\{?(\d+)\}?")


def braids_on(seg: str) -> list[tuple[int, int, str, list[tuple[int, int]]]]:
    """Braid words in a segment: consecutive \\sigma tokens, with a
    parenthesised power (\\sigma_0\\sigma_1^{-1})^2 expanded."""
    words = []
    tokens = list(RE_SIGMA.finditer(seg))
    groups: list[list[re.Match]] = []
    dots: set[int] = set()  # token positions preceded by \cdots
    for t in tokens:
        between = THIN_SPACE.sub("", seg[groups[-1][-1].end():t.start()]).strip() if groups else "x"
        if groups and not between:
            groups[-1].append(t)
        elif groups and RE_DOTS.fullmatch(between):
            groups[-1].append(t)
            dots.add(t.start())
        else:
            groups.append([t])
    for g in groups:
        # A barred letter is read as having no fixed crossing sign (an
        # averaged letter in one folio, an inverse in another): the word is
        # checked on both uniform branches, every bar +1 and every bar -1.
        word = []
        for t in g:
            i, k, bar = int(t.group(2)), int(t.group(3) or 1), bool(t.group(1))
            if t.start() in dots and word:
                # sigma_1 sigma_2 \cdots sigma_5: fill the run between.
                step = 1 if i > word[-1][0] else -1
                word += [(j, 1, False) for j in range(word[-1][0] + step, i, step)]
            word.append((i, k, bar))
        a, b = g[0].start(), g[-1].end()
        pw = RE_POWER_AFTER.match(seg[b:])
        if pw and seg[:a].rstrip().endswith("("):
            word = word * int(pw.group(1))
            b += pw.end()
        if len(word) >= 2:
            words.append((a, b, seg[a:b], word))
    return words


def segments(line: str) -> list[str]:
    """Table cells for a table row, otherwise clauses: the unit a pairing
    may not cross."""
    if line.lstrip().startswith("|"):
        return [c for c in line.strip().strip("|").split("|")]
    return re.split(r"(?<=[.;:])\s+(?=[A-Z$\\])|\s---\s|\s—\s", line)


def _gap(a: tuple[int, int], b: tuple[int, int]) -> int:
    return max(a[0], b[0]) - min(a[1], b[1])


def _is_alternative(seg: str, start: int) -> bool:
    before = seg[max(0, start - 28):start]
    return bool(re.search(r"\balt\b|\bcf\b|\bvs\b", before)) or bool(
        re.search(r"\b(or|not|and|than)\s*[$({]*\s*$", before))


# What may stand between two things for the sentence to be saying that they
# are the same object. FORWARD is the text after the subject (a nickname or
# a braid) and before the name: "Whitehead link $5^2_1$",
# "$\sigma_0\sigma_1\sigma_0 \to 2^2_1$". BACKWARD is the text after the name
# and before the subject: "$7^2_1$ (Whitehead-pair)", "$4^2_1 = T(2,4)$,
# closure of $\sigma_0^4\sigma_1^{-1}$". A bare parenthesis after a braid is
# NOT an identification: "($4_1$ period coupling)" names another object, and
# reading it as one was the largest source of false candidates on the first
# corpus run.
_S = r"[\s$(){},;]*"
_B = r"(?:\\in\s*B_\{?\d+\}?)?"
RE_FORWARD_NICK = re.compile(
    r"^(?:[- ](?:knot|link|rings?|pair|torus link|torus knot))?" + _S
    + r"(?:(?:=|\\cong|is the|is)" + _S + r")?$")
RE_BACKWARD_NICK = re.compile(r"^[\s$]*\(\s*$")
RE_FORWARD_BRAID = re.compile(
    "^" + _S + _B + _S + r"(?:(?:=|\\to|→|\\cong|closes to|is the|is)"
    + r"|\(\s*(?:[A-Z][\w-]*\s+)?closure)" + _S + "$")
RE_BACKWARD_BRAID = re.compile(
    "^" + r"(?:\^\{?-1\}?)?" + _S + r"(?:=|\\cong|(?:the\s+)?closure of|\()" + _S + "$")
# Vol(<name>) <value>, or <name> ... volume <value>, with nothing between
# that changes the object: a union with an axis, a complement, a surgery, a
# cover.
RE_VOLUME_FORWARD = re.compile(r"^[\s$(){}]*$")
RE_VOLUME_BACKWARD = re.compile(
    r"^(?!.*(?:\\cup|∪|axis|complement|surgery|cover|double|branched|ratio|/)).*$")
PAIR_GAP = 40


def check_line(line: str, cache: dict) -> tuple[list[dict], list[Obj]]:
    def get(key, make):
        if key not in cache:
            cache[key] = make()
        return cache[key]

    segs = segments(line)
    out: list[dict] = []
    seen: list[Obj] = []
    for si, seg in enumerate(segs):
        names = [(a, b, get(("n", n), lambda n=n: named(n))) for a, b, n in names_on(seg)]
        names = [(a, b, o) for a, b, o in names if not o.error and not _is_alternative(seg, a)]
        braids = []
        for a, b, t, w in braids_on(seg):
            # The braid group a word is written in is the one named right
            # after it ("... \in B_3"), not any B_n elsewhere on the line.
            hint_m = re.match(r"^[\s$]*\\in\s*" + RE_BRAID_GROUP.pattern, seg[b:])
            hint = int(hint_m.group(1)) if hint_m else None
            branches = [[(i, k) for i, k, _ in w]]
            if any(bar for _, _, bar in w):
                branches.append([(i, -k if bar else k) for i, k, bar in w])
            objs = [get(("b", tuple(br), hint), lambda br=br, t=t: braid(br, hint, t.strip())) for br in branches]
            if len(objs) == 2:
                objs[0].label += ", barred letters +1"
                objs[1].label += ", barred letters -1"
            braids.append((a, b, objs))
        seen += [o for _, _, o in names] + [o for _, _, os_ in braids for o in os_]

        def nearest(span, pool, forward, backward, limit=PAIR_GAP):
            best = None
            for a, b, o in pool:
                g = _gap(span, (a, b))
                if g > limit or (best is not None and g >= best[0]):
                    continue
                if a >= span[1]:
                    ok = forward.match(seg[span[1]:a])
                else:
                    ok = backward.match(seg[b:span[0]])
                if ok:
                    best = (g, o)
            return best[1] if best else None

        for rx, census in NICKNAMES:
            for m in rx.finditer(seg):
                target = nearest((m.start(), m.end()), names, RE_FORWARD_NICK, RE_BACKWARD_NICK)
                if target is None:
                    continue
                o = get(("n", census), lambda c=census: named(c))
                nick = Obj(m.group(0), "nickname")
                nick.names, nick.volume, nick.error = o.names, o.volume, o.error
                out.append(_assertion("nickname", nick, [target], [same(nick, target)]))
        for a, b, brs in braids:
            target = nearest((a, b), names, RE_FORWARD_BRAID, RE_BACKWARD_BRAID)
            if target is None and not names and line.lstrip().startswith("|") and si + 1 < len(segs):
                # A table whose next column names what this column's braid
                # closes to: only when that cell OPENS with the name.
                nxt_seg = segs[si + 1]
                nxt = names_on(nxt_seg)
                if nxt and not nxt_seg[: nxt[0][0]].strip(" $"):
                    o = get(("n", nxt[0][2]), lambda n=nxt[0][2]: named(n))
                    target = None if o.error else o
            if target is not None:
                verdicts = [same(br, target) for br in brs]
                best = next((br for br, v in zip(brs, verdicts) if v is True), brs[0])
                v = True if True in verdicts else (False if all(x is False for x in verdicts) else None)
                out.append(_assertion("braid-closure", best, [target], [v]))
        for m in RE_VOLUME.finditer(seg):
            quoted = m.group(2)
            if m.group(1):
                # Vol(<argument>): the argument is the object, and only a
                # census name inside it is checked.
                inside = [(x, y, o) for x, y, o in names if m.start(1) <= x and y <= m.end(1)]
                target = inside[0][2] if len(inside) == 1 else None
            else:
                target = nearest((m.start(), m.start(2)), names, RE_VOLUME_FORWARD, RE_VOLUME_BACKWARD, limit=30)
            if target is None or target.volume is None or target.volume <= 0.1:
                continue
            digits = len(quoted.split(".")[1])
            agree = abs(target.volume - float(quoted)) <= 10 ** (-digits)
            out.append({
                "kind": "volume",
                "claimed": quoted,
                "against": [target.as_json()],
                "agree": agree,
                "note": "" if agree else f"{target.label} has volume {target.volume:.{digits + 2}f}, not {quoted}",
            })
    return out, seen


def _assertion(kind: str, subject: Obj, objs: list[Obj], verdicts: list) -> dict:
    if any(v is True for v in verdicts):
        agree, note = True, ""
    elif all(v is False for v in verdicts):
        agree = False
        found = ", ".join(sorted(subject.names)[:3]) or "unidentified"
        note = f"{subject.label} is {found}, which is none of {', '.join(o.label for o in objs)} on this line"
    else:
        agree, note = None, "SnapPy could not settle this (non-hyperbolic outside the torus table, or a build error)"
    return {
        "kind": kind,
        "claimed": subject.label,
        "subject": subject.as_json(),
        "against": [o.as_json() for o in objs],
        "agree": agree,
        "note": note,
    }


def sha12(path: str) -> str:
    with open(path, "rb") as f:
        return hashlib.sha256(f.read()).hexdigest()[:12]


def md_files(root: str) -> list[str]:
    out = []
    for d, dirs, files in os.walk(root):
        rel = os.path.relpath(d, root)
        parts = rel.split(os.sep)
        if parts[0] in {"library", "node_modules", ".git"} or any(p.startswith(".") and p != "." for p in parts):
            dirs[:] = []
            continue
        out += [os.path.join(d, f) for f in files if f.endswith(".md")]
    return sorted(out)


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("--root", required=True, help="the folio repository root; witness keys are relative to it")
    ap.add_argument("--out", required=True, help="witness path, conventionally <site dir>/audits/knot-link-census.witness.json")
    ap.add_argument("paths", nargs="*", help="Markdown files or directories (default: all under --root)")
    args = ap.parse_args(argv)
    if snappy is None:
        print("could-not-run: SnapPy is not installed (pip install snappy)", file=sys.stderr)
        return 2
    root = os.path.abspath(args.root)
    files: list[str] = []
    for p in args.paths or [root]:
        p = os.path.abspath(p)
        files += md_files(p) if os.path.isdir(p) else [p]

    cache: dict = {}
    witness_files: dict = {}
    counts = {"files": 0, "assertions": 0, "disagree": 0, "unsettled": 0}
    for path in files:
        try:
            with open(path, encoding="utf-8") as f:
                lines = f.read().split("\n")
        except (OSError, UnicodeDecodeError):
            continue
        if not NAMES_A_KNOT.search("\n".join(lines)):
            continue
        assertions = []
        for n, line in enumerate(lines, 1):
            if "\\sigma" not in line and not re.search(r"\d|[Ww]hitehead|[Bb]orromean|foil|eight|Hopf|Solomon", line):
                continue
            found, _ = check_line(line, cache)
            for a in found:
                a["line"] = n
                a["text"] = line.strip()[:240]
                assertions.append(a)
        rel = os.path.relpath(path, root)
        witness_files[rel] = {"md_sha": sha12(path), "assertions": assertions}
        counts["files"] += 1
        counts["assertions"] += len(assertions)
        counts["disagree"] += sum(a["agree"] is False for a in assertions)
        counts["unsettled"] += sum(a["agree"] is None for a in assertions)

    witness = {
        "$schema": SCHEMA,
        "generated_at": _dt.datetime.now(_dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "snappy_version": getattr(snappy, "__version__", "unknown"),
        "probe": "folio-assistant-sci/scripts/knot-link-census-probe.py",
        "summary": counts,
        "files": witness_files,
    }
    os.makedirs(os.path.dirname(os.path.abspath(args.out)), exist_ok=True)
    with open(args.out, "w", encoding="utf-8") as f:
        json.dump(witness, f, indent=1, ensure_ascii=False)
        f.write("\n")
    print(json.dumps(counts))
    for rel, entry in witness_files.items():
        for a in entry["assertions"]:
            if a["agree"] is False:
                print(f"{rel}:{a['line']}: {a['kind']}: {a['note']}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
