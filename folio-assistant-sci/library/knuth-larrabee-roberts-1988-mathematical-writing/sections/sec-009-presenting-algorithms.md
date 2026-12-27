---
doc_id: knuth-larrabee-roberts-1988-mathematical-writing
doc_title: "Mathematical Writing"
section_id: sec-009-presenting-algorithms
section_title: "§. Presenting algorithms"
section_number: null
pages: 22-24
source_pdf: knuth-larrabee-roberts-1988-mathematical-writing.pdf
source_sha256: 9bf404c2c75633a1
toc_source: inferred
---
boggling’ are explained.)
5. Webster’s New Word Speller Divider. Don said that people who don’t spell well ﬁnd
this book to be quite useful. [I saw no indication that he actually uses it, though.]
6. Roget’s Thesaurus. This book is a synonym dictionary. Don says that he owns two,
one for home and one for his Stanford oﬃce, and he uses them in many diﬀerent
ways: when he knows that a word exists but has forgotten it; when he wants to
avoid repetition; when he wants to deﬁne a new technical term or a new name for
a paper or program.
7. Webster’s Dictionary of English Usage. A wonderful new (1989) resource, which
goes well beyond the American Heritage usage notes. It’s ﬁlled with choice examples
and is a joy to read.
The issue of British versus American dialect came up. When writing for international
audiences, should we use British or American spellings and conventions? Don says he
agrees with the rule that Americans should write with their own spellings and the British
should do the same. The two styles should be mixed only when, say, an American writes
about the ‘labor of the British Labour Party’.
(Readers of these classnotes will now
understand why TLL and PMR spell some words diﬀerently.)
§.
Excerpts from class, October 19
[notes by TLL]
Should this course have been named “Computer Scientiﬁcal Writing” or “Informatical
Writing” rather than “Mathematical Writing”?
The Computer Science Department is
oﬀering this class, but until now we have been talking about topics that are generally of
concern to all writers who use mathematics. Today we begin to discuss topics speciﬁc to
the writing of Computer Science.
We are not abandoning mathematical concerns; Don says that a technical typist in Com-
puter Science must know all that a Math department typist must know plus quite a bit
more. He showed us two examples where mathematical journals had trouble presenting
programs, algorithms, or concrete mathematics in papers he wrote. In order to solve the
ﬁrst problem, Don had to convince the typesetters at Acta Arithmetica to create “ﬂoor”
and “ceiling” functions by carving oﬀsmall pieces of the metal type for square brackets.
The second problem had to do with typographic conventions for computer programs; The
American Mathematical Monthly was using diﬀerent fonts for the same symbol at diﬀerent
points in a procedure, was interchangeably using “:=”, “: =”, and “=:” to represent an
assignment symbol.
Stylistic conventions for programming languages originated with Algol 60. Prior to 1960,
FORTRAN and assembly languages were displayed using all uppercase letters in variable-
width fonts that did not mix letters and numbers in a pleasant manner. Fortunately, Algol’s
visual presentation was treated with more care: Myrtle Kellington of ACM worked from
the beginning with Peter Naur (editor of the Algol report) to produce a set of conventions
concerning, among other things, indentation and the treatment of reserved words.
[20
§. PRESENTING ALGORITHMS]
Don found the prevailing variable-width fonts unacceptable for use in the displayed com-
puter programs in Volume 1 of The Art of Computer Programming, and he insisted that
he needed ﬁxed-width type. The publishers initially said that it wasn’t possible, but they
eventually found a way to mix typewriter style with roman, bold, and italic.
Don says he had a diﬃcult time trying to decide how to present algorithms. He could
have used a speciﬁc programming language, but he was afraid that such a choice would
alienate people (either because they hated the language or because they had no access to
the language). So he decided to write his algorithms in English.
His Algorithms are presented rather like Theorems with labeled steps; often they have
accompanying (but very high-level) ﬂow charts (a technique he ﬁrst saw in Russian liter-
ature of the 1950s). The numbered steps have parenthetical remarks that we would call
comments; after 1968 these parenthetical remarks are often invariant relations that can be
used in a formal proof of program correctness.
Don has received many letters complimenting him on his approach, but he says it is not
really successful. Explaining why, he said, “People keep saying, ‘I’m going to present an
algorithm in Knuth’s style,’ and then they completely botch it by ignoring the conventions
I think are most important. This style must just be a personal style that works for me.
So get a personal style that works for you.” In recent papers he has used the pidgin Algol
style introduced by Aho, Hopcroft, and Ullman; but he will not change his style for the
yet-unﬁnished volumes of The Art of Computer Programming because he wants to keep
the entire series consistent.
Don says that a computer program is a piece of literature. (“I look forward to the day
when a Pulitzer Prize will be given for the best computer program of the year.”)
He
says that, apart from the beneﬁt to be gained for the readers of our programs, he ﬁnds
that treating programs in this manner actually helps to make them run smoothly on the
computer. (“Because you get it right when you have to think about it that way.”)
He gave us a reprint of “Programming Pearls” by Jon Bentley, from Communications of
the ACM 29 (May 1986), pages 364–369, and told us we had best read it by Wednesday
since it will be an important topic of discussion. Don, who was ‘guest oyster’ for this
installment of “Programming Pearls,” warned us that “this represents the best thing to
come out of the TEX project. If you don’t like it, try to conceal your opinions until this
course is over.”
Bentley published that article only after Don had ﬁrst published the idea of “literate
programming” in the British Computer Journal. (Don says that he chose the term in
hopes of making the originators of the term “structured programming” feel as guilty when
they write illiterate programs as he is made to feel when he writes unstructured programs.)
When Bentley wanted to know why Don did not publish this in America, Don said that
Americans are illiterate and wouldn’t care anyway. Bentley seems to have disagreed with
at least part of that statement. (As did many of his readers: The article was so popular
that there will now be three columns a year devoted to literate programming.)
As Don began explaining the “WEB” system, he restated two previously mentioned princi-
ples: The correct way to explain a complex thing is to break it into parts and then explain
[§. PRESENTING ALGORITHMS
21]
