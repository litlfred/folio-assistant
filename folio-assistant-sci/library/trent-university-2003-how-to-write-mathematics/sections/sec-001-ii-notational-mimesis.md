---
doc_id: trent-university-2003-how-to-write-mathematics
doc_title: "How to write mathematics"
section_id: sec-001-ii-notational-mimesis
section_title: "Notational Mimesis:"
section_number: II
pages: 4-5
source_pdf: trent-university-2003-how-to-write-mathematics.pdf
source_sha256: b410f1952c2408be
toc_source: inferred
---
Notational Mimesis:
Notational relationships should reﬂect mathematical relation-
ships.
This mnemonic device helps the reader remember the meanings of myriad symbols.
In particular:
1. Use a speciﬁc font to denote objects of a particular type. For example, in linear alge-
bra, you might denote vectors by bold-faced lower-case letters (u, v, w, . . .), matrices
by bold-faced upper-case letters (A, B, C, . . .),
scalars by lower-case roman letters
(r, s, t, . . .), and vector (sub)spaces by upper-case ‘blackboard’ font (U, V, W, . . .).
2. Use letters which stand for descriptive words. Hence, ‘f’ stands for ‘function’;
‘n’
means ‘number’; ‘p’ means ‘prime’; ‘S’ stands for ‘set’; ‘G’ stands for ‘group’, etc.
3. Use alphabetically consecutive letters to denote similar objects. For example, if one
function is called ‘f’, then the next two functions could be ‘g’ and ‘h’.
Problem: One alphabetical sequence may run into another. For example, if functions
are f, g, h, . . ., and indexes are i, j, k, . . ., then one can’t represent more than three
diﬀerent functions.
4. Use letters from the same lexicographical family to denote objects which ‘belong’ to-
gether. For example:
(a) If S and T are sets, then elements of S should be s1, s2, s3, . . ., while elements of
T are t1, t2, t3, . . ..
(b) Use indexing variables which agree with their bounds. Reserve upper-case letters
(eg. J, K, L, M, N, . . .) for the bounds of intervals or indexing sets, and then use
the corresponding lower-case letters (eg. j, k, l, m, n, . . .) as indexes. For example:
Bad:
For all r ∈[1..n] and q ∈[1..m], let
A(r, q) =
k
X
i=1
ℓ
X
j=1
aij(r, q).
Good:
For all n ∈[1..N] and m ∈[1..M], let
A(n, m) =
J
X
j=1
K
X
k=1
ajk(n, m).
(c) If v is a vector, then its entries should be called v1, . . . , vN. If A is a matrix,
then its entries should be a11, . . . , aNM. If V is a vector space, then elements of
V should be v1, v2, v3.
Problem: The entries of vector v1 would be denoted with cumbersome double-
subscripts v11, v12, . . . , v1N. There are three solutions:
i. Distinguish elements of V with ‘decorations’, eg.
v, ev, bv, v′, v, v∗, v†, etc.
Thus, entries of ev would be denoted ev1, ev2, . . . , evN, etc.
Problem: This is impractical when there are more than six or seven distinct
elements. Also, some decorations have special meanings in some contexts.
For example, v′ might mean ‘derivative’, v might be ‘complex-conjugate’; v∗
might be ‘adjoint’; bv might be ‘Fourier transform’; etc.
ii. Distinguish elements of V with superscripts, eg. v(1), v(2), . . .. Thus, entries
of v(1) would be v(1)
1 , v(1)
2 , . . . , v(1)
N . This allows you to represent any number
of elements (including inﬁnite sequences),
Problem: The ‘double indexing’ can be very confusing.
Notation with
multiple indices is hard to read, and should be avoided when possible.
iii. Use alphabetically consecutive letters, eg. u, v, w, . . .. Thus, entries of u would
be u1, . . . , uN. We’ve already mentioned the shortcomings of this method.
Letters from the same lexicographical family should not be used to excess. For example,
a proof involving vectors v, v(1), v(2), v(3), ev, ev(1), ev(2), v′, ev′, bv, and v can become very
confusing; it would be better to use distinct letters u, v, w, . . ..
