---
doc_id: knuth-larrabee-roberts-1988-mathematical-writing
doc_title: "Mathematical Writing"
section_id: sec-001-an-exercise-on-technical-writing
section_title: "§. An exercise on technical writing"
section_number: null
pages: 9-10
source_pdf: knuth-larrabee-roberts-1988-mathematical-writing.pdf
source_sha256: 9bf404c2c75633a1
toc_source: inferred
---
An Exercise on Technical Writing
In the following excerpt from a term paper, N denotes the nonnegative integers, N n denotes
the set of n-tuples of nonnegative integers, and An = {(a1, . . . , an) ∈N n | a1 ≥· · · ≥an}.
If C, P ⊂N n, then L(C, P) is deﬁned to be {c + p1 + · · · + pm | c ∈C, m ≥0, and pj ∈P
for 1 ≤j ≤m}. We want to prove that L(C, P) ⊆An implies C, P ⊆An.
The following proof, directly quoted from a sophomore term paper, is mathematically
correct (except for a minor slip) but stylistically atrocious:
L(C, P) ⊂An
C ⊂L ⇒C ⊂An
Spse p ∈P, p /∈An ⇒pi < pj for i < j
c + p ∈L ⊂An
... ci + pi ≥cj + pj but ci ≥cj ≥0, pj ≥pi ... (ci −cj) ≥(pj −pi)
but ∃a constant k ∋c + kp /∈An
let k = (ci −cj) + 1
c + kp ∈L ⊂An
... ci + kpi ≥cj + kpj ⇒(ci −cj) ≥k(pj −pi)
⇒k −1 ≥k · m
k, m ≥1
Contradiction
... p ∈An
... L(C, P) ⊂An ⇒C, P ⊂An and the
lemma is true.
A possible way to improve the quality of the writing:
Let N denote the set of nonnegative integers, and let
N n = { (b1, . . . , bn) | bi ∈N for 1 ≤i ≤n }
be the set of n-dimensional vectors with nonnegative integer components. We shall be
especially interested in the subset of “nonincreasing” vectors,
An = {(a1, . . . , an) ∈N n | a1 ≥· · · ≥an} .
(1)
If C and P are subsets of N n, let
L(C, P) = {c + p1 + · · · + pm | c ∈C, m ≥0, and pj ∈P for 1 ≤j ≤m}
(2)
be the smallest subset of N n that contains C and is closed under the addition of elements
of P. Since An is closed under addition, L(C, P) will be a subset of An whenever C and P
are both contained in An. We can also prove the converse of this statement.
Lemma 1. If L(C, P) ⊆An and C̸ = ∅, then C ⊆An and P ⊆An.
Proof. (Now it’s your turn to write it up beautifully.)
[§. AN EXERCISE ON TECHNICAL WRITING
7]
