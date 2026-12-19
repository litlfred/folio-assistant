---
doc_id: knuth-larrabee-roberts-1988-mathematical-writing
doc_title: "Mathematical Writing"
section_id: sec-003-comments-on-student-answers-1
section_title: "§. Comments on student answers (1)"
section_number: null
pages: 11-13
source_pdf: knuth-larrabee-roberts-1988-mathematical-writing.pdf
source_sha256: 9bf404c2c75633a1
toc_source: inferred
---
Excerpts from class, October 7
[notes by TLL]
Our ﬁrst serious business involved examining “the worst abusers of the ‘Don’t use symbols
in titles’ rule.” Professor Knuth (hereafter known as Knuth) displayed a paper by Gauss
that had a long displayed formula in the title. He showed us a bibliography he’s preparing
that references not only that paper but another with even more symbols in the title.
(Such titles make more than bibliographies diﬃcult; they make bibliographic data retrieval
systems and keyword-in-context produce all sorts of hiccups.)
In his bibliography Knuth has tried to keep his citations true to the original sources.
The bibliography contains mathematical formulas, full name spellings (even alternative
spellings when common), and completely spelled-out source journal names.
(This last
may be unusual enough that some members of a ﬁeld may be surprised to see the full
journal name written out, but it’s a big help to novices who want to ﬁnd it in the library.)
We spent the rest of class going over some of the solutions that students had turned in for
the exercise of §(each sample anonymous). He cautioned us that while he was generally
pleased by the assignments, he was going to be pointing out things that could be improved.
The following points were all made in the process of going through these samples.
In certain instances, people did not understand what constitutes a proof. Fluency
in mathematics is important for Computer Science students but will not be taught
in this class.
Not all formulas are equations. Depending on the formula, the terms ‘relation’,
‘deﬁnition’, ‘statement’, or ‘theorem’ might be used.
Computer Scientists must be careful to distinguish between mathematical notation
and programming language notation. While it may be appropriate to use p[r] in a
program, in a formal paper it is probably better to use p with a subscript of r. As
another example, it is not appropriate to use a star (∗) to denote multiplication in
a paper about mathematics. Just say xy.
Some people called p an element of P and pr an element of p. Everything was an
“element.” It’s better to call pr a “component” of p, thus distinguishing two kinds
of subsidiary relationships.
It is natural in mathematics to hold oﬀsome aspects of your deﬁnition—to “place
action before deﬁnition” (as in ‘p(x) < p(y) for some x < y’). But it is possible
to carry this too far, if too much is being held back. The best location for certain
deﬁnitions is a subjective matter.
Remember to put words between adjacent formulas.
When you use ellipses, such as (P1, . . . , Pn), remember to put commas before and
after the three dots. When placing ellipses between commas the three dots belong
on the same level as the commas, but when the ellipsis is bracketed by symbols such
as ‘+’ or ‘<’ the dots should be at mid-level.
[§. COMMENTS ON STUDENT ANSWERS (1)
9]
Be careful with the spacing around ellipses. The character string ‘. . .;’ looks strange
(it should have more space after the last dot). All kinds of accidents happen con-
cerning spaces in formulas. Typesetting systems like TEX have built-in rules to
cover 99% of the cases, but if you write a lot of mathematics you will get bitten.
Linebreaks in the middle of formulas are undesirable. There are ways to enforce
this with TEX (as well as other text formatting systems). People who use TEX and
wish to use the vertical bar and the empty set symbol in notation like ‘{c | c ∈∅}’
should be aware of the TEX commands \mid and \emptyset.
Comments such as, “We demonstrate the second conclusion by contradiction,” and
“There must be a witness to the unsortedness of P,” are useful because they tell the
reader what is going on or bring in new and helpful vocabulary.
Numbering all displayed formulas is usually a bad idea; number the important ones
only. Extraneous parentheses can also be distracting. For example, in the phrase
“let k be (ci −cj) + 1,” the parentheses should be omitted.
You can overdo the use of any good tool. For instance, you could overuse typo-
graphic tools by having 20 diﬀerent fonts in one paper.
Two more topics were touched on (and are sure to be discussed further): the use of ‘I’ in
technical writing, and the use of past or present tense in technical writing.
Knuth says that Mary-Claire van Leunen defends the use of ‘I’ in scholarly articles, but
that he disagrees (unless the identity of the author is important to the reader). Knuth
likes the “teamwork” aspect of using ‘we’ to represent the author and reader together. If
there are multiple authors, they can either “revel in the ambiguity” of continuing to use
‘we’, or they can use added disambiguating text. If one author needs to be mentioned
separately, the text can say ‘one of the authors (DEK)’, or ‘the ﬁrst author’, but not ‘the
senior author’.
Knuth (hereafter known as Don) recommends that one of two approaches be used with
respect to tenses of verbs: Either use present tense throughout the entire paper, or write
sequentially. Sequential writing means that you say things like, “We saw this before. We
will see this later.” The sequential approach is more appropriate for lengthy papers. You
can use it even more eﬀectively by using words of duration: “We observed this long ago.
We saw the other thing recently. We will prove something else soon.”
[10
§. COMMENTS ON STUDENT ANSWERS (1)]
