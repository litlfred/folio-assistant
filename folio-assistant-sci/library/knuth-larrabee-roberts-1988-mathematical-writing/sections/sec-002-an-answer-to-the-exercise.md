---
doc_id: knuth-larrabee-roberts-1988-mathematical-writing
doc_title: "Mathematical Writing"
section_id: sec-002-an-answer-to-the-exercise
section_title: "§. An answer to the exercise"
section_number: null
pages: 10-11
source_pdf: knuth-larrabee-roberts-1988-mathematical-writing.pdf
source_sha256: 9bf404c2c75633a1
toc_source: inferred
---
An Answer
Here is one way to complete the exercise in the previous section. (But please try to work
it yourself before reading this.) Note that a few clauses have been inserted to help
keep the reader synchronized with the current goals and subgoals and strategies of the
proof. Furthermore the notation (b1, . . . , bn) is used instead of (p1, . . . , pn), in the second
paragraph below, to avoid confusion with formula (2).
Proof. Assume that L(C, P) ⊆An. Since C is always contained in L(C, P), we must
have C ⊆An; therefore only the condition P ⊆An needs to be veriﬁed.
If P is not contained in An, there must be a vector (b1, . . . , bn) ∈P such that bi < bj
for some i < j. We want to show that this leads to a contradiction.
Since the set C is nonempty, it contains some element (c1, . . . , cn). We know that the
components of this vector satisfy c1 ≥· · · ≥cn, because C ⊆An.
Now (c1, . . . , cn)+k(b1, . . . , bn) is an element of L(C, P) for all k ≥0, and by hypoth-
esis it must therefore be an element of An. But if we take k = ci −cj + 1, we have k ≥1
and
ci + kbi ≥cj + kbj,
hence
ci −cj ≥k(bj −bi).
(3)
This is impossible, since ci −cj = k −1 is less than k, yet bj −bi ≥1. It follows that
(b1, . . . , bn) must be an element of An.
Note that the hypothesis C̸ = ∅is necessary in Lemma 1, for if C is empty the set
L(C, P) is also empty regardless of P.
[This was the “minor slip.”]
BUT . . . don’t always use the ﬁrst idea you think of.
The proof above actually
commits another sin against mathematical exposition, namely the unnecessary use of proof
by contradiction. It would have been better to use a direct proof:
Let (b1, . . . , bn) be an arbitrary element of P, and let i and j be ﬁxed subscripts with i < j;
we wish to prove that bi ≥bj. Since C is nonempty, it contains some element (c1, . . . , cn).
Now the vector (c1, . . . , cn) + k(b1, . . . , bn) is an element of L(C, P) for all k ≥0, and by
hypothesis it must therefore be an element of An. But this means that ci + kbi ≥cj + kbj,
i.e.,
ci −cj ≥k(bj −bi),
(3)
for arbitrarily large k. Consequently bj −bi must be zero or negative.
We have proved that bj −bi ≤0 for all i < j, so the vector (b1, . . . , bn) must be an
element of An.
This form of the proof has other virtues too: It doesn’t assume that the bi’s are
integer-valued, and it doesn’t require stating that c1 ≥· · · ≥cn.
[8
§. AN ANSWER TO THE EXERCISE]
