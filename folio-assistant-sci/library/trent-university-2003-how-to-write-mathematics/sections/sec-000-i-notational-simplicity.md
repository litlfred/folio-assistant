---
doc_id: trent-university-2003-how-to-write-mathematics
doc_title: "How to write mathematics"
section_id: sec-000-i-notational-simplicity
section_title: "Notational Simplicity:"
section_number: I
pages: 3-4
source_pdf: trent-university-2003-how-to-write-mathematics.pdf
source_sha256: b410f1952c2408be
toc_source: inferred
---
essential information. Avoid attaching extra subscripts, superscripts, tildes, hats, primes,

arguments, or other dongles, unless they are strictly necessary to avoid ambiguity.
Sometimes, you must choose between:

(A) Notation which is technically correct, but horribly complex and confusing.
(B) Notation which is technically incorrect, but much simpler to read, and whose meaning
is obvious to anyone with half a brain.
In such a situation, you should always choose (B), but you must explicitly point out that
you are using a ‘technically incorrect’ notation. This is sometimes called ‘abusing notation’.
Some common examples:
• If X and Y are two sets (groups, topological spaces, etc.) and f : X−→Y is an injection
that embeds X as a subset (subgroup, subspace, etc.) of Y, then we sometimes identify
X with its image f(X), and identify each point x ∈X with its image f(x) ∈f(X).
• In analysis, one often sees arguments involving sequences, subsequences, subsubse-
quences, etc. The standard ‘reindexing’ trick allows one to avoid introducing subsub-
scripts, subsubsubscripts, etc. For example:
Bad:
Let {xn}∞
n=1 be a sequence in X. Since X has the
type II Siegel property, we can ﬁnd a subsequence
{xni}∞
i=1 satisfying the bi-inﬁnite receding foobaz
condition. Next, by Gromwald’s Other Theorem,
we can ﬁnd a subsubsequence {xnij }∞
j=1 which is
strongly frobnitz. But then Lemma 18(c) yields
a subsubsubsequence {xnijk }∞
k=1 converging to a
ﬁxed point.
Good:
Let {xn}∞
n=1 be a sequence in X. Now, X has
the type II Siegel property; so by dropping to a
subsequence and reindexing, we can assume that
{xn}∞
n=1 satisﬁes the bi-inﬁnite receding foobaz
condition. Next, by Gromwald’s Other Theorem,
we can drop to a subsequence which is strongly
frobnitz. By Lemma 18(c), we can drop to a fur-
ther subsequence and reindex, and assume that
{xn}∞
n=1 converges to a ﬁxed point.
