---
doc_id: knuth-larrabee-roberts-1988-mathematical-writing
doc_title: "Mathematical Writing"
section_id: sec-006-preparing-books-for-publication-2
section_title: "§. Preparing books for publication (2)"
section_number: null
pages: 17-20
source_pdf: knuth-larrabee-roberts-1988-mathematical-writing.pdf
source_sha256: 9bf404c2c75633a1
toc_source: inferred
---
programs that were improved by scrapping everything after six months and starting from
scratch. He said that this exact approach was used at Burroughs on their Algol compiler
in 1960 and the result was what Don considers to be one of the best computer programs
he has ever seen. On the limits of the usefulness of rewriting, he did say, “Any writing can
be improved. But eventually you have to put something out the door.”
The last part of class was spent discussing the font used in the coming book: Euler.
The Euler typeface was designed by Hermann Zapf (“probably the greatest living type
designer”) and is an especially appropriate font to use in a book that is all about Euler’s
work. The idea of the face is to look a bit handwritten. For example, the zero to be used
for mathematics has a point at the apex because “when people write zeros, they never
really close them.” This zero is diﬀerent from the zero used in the text (for example, in a
date), so book preparation with Euler needs more care than usual. You have to distinguish
mathematical numerals from English-language numerals in the manuscript.
Somebody asked about ‘all’ versus ‘all of’. Which should it be? Answer: That’s a very
good question. Sometimes one way sounds best, sometimes the other. You have to use
your ear. Another tricky business is the position of ‘only’ and ‘also’; Don says he keeps
shifting those words around when he edits for ﬂow.
§.
Excerpts from class, October 14
[notes by PMR]
Don discussed the labours of the book designer and showed us specimen “page plans” and
example pages. The former are templates for the page and show the exact dimensions of
margins, paragraphs, etc. His designer also suggested a novel scheme for equations: They
are to be indented much like paragraphs rather than being centered in the traditional
way. We also saw conventions for the display of algorithms and tables. Although Don
is doing his own typesetting, he is using the services of the designer and copy editor.
These professionals are well worth their keep, he said. Economists in the audience were
not surprised to hear that the prices of books bear almost no relation to their production
costs. Hardbacks are sometimes cheaper to produce than paperbacks. For those interested
in such things, Don recommended a paperback entitled One Book / Five Ways (available in
the Bookstore) that describes the entire production process by means of actual documents.
Returning to the editing of his Concrete Maths text, Don went through more of the Before
and After pages he began to show us on Monday, picking out speciﬁc examples that
illustrate points of general interest.
He exhorted writers to try to put themselves in their readers’ shoes: “Ask yourself what
the reader knows and expects to see next at some point in the text.” Ideally, the ﬁnished
version reads so simply and smoothly that one would never suspect that it had been
rewritten at all. For example, part of the Concrete Maths draft said
(Before) The general rule is ( . . . ) and it is particularly valuable because ( . . . ).
The transformation in (5.12) is called ( . . . ). It is easily proved since
( . . . and . . . ).
[§. PREPARING BOOKS FOR PUBLICATION (2)
15]
Reading this at speed and in context made it clear that readers would be hanging on their
chairs wondering why the rule was true; so we should ﬁrst tell them why, before stressing
the rule’s signiﬁcance:
(After) The general rule is ( . . . ) and it is easily proved since ( . . . and . . . ).
[new paragraph] Identity (5.12) is particularly valuable because ( . . . ).
It is called ( . . . ).
Don’s favorite dictionary was of no help on the question of ‘replace with’ vs. ‘replace by’.
The phrase ‘by replacing – – by – – ’ is bad (due to the repetition), and ‘by replacing – –
with – – ’ seems worse. In this case the solution is to choose another word: ‘by changing
– – to – – ’.
As a very general rule, try reading at speed. You will often get a much better sense of the
rhythm of the sentence than you did when you wrote it.
It is a bad idea to display false equations. The reader’s eye is apt to alight upon them in
the text and treat them as gospel. It is much better to put them into the text, as in “So
the equation ‘ . . . ’ is always false!”
Be sure that the antecedent of any pronoun that you use is clear. For example, the previous
paragraph has two sentences beginning ‘It is . . . ’; they are ﬁne. But sometimes such a
sentence structure is troublesome because ‘it’ seems to be referring to an object under
discussion. For example,
(Before) Two things about the derivation are worthy of note. First, it’s a great
convenience to be summing . . . .
(After) Two things about this derivation are worthy of note. First, we see again
the great convenience of summing . . . .
Towards the end of the editing process you will need to ensure that you don’t have a page
break in the middle of a displayed formula. Often you’ll simply have to think up something
else to say to ﬁll up the page, thus pushing the displayed formula entirely onto the next
page. Try to think of this as a stimulus to research!
Let proofs follow the same order as deﬁnitions, e.g., where you have to deal with several
separate cases.
Hyphens, dashes, and minus signs are distinct and should not be used interchangeably.
The shortest is the hyphen. The next is the en-dash, as in ‘lines 10–18’. Longer still is the
minus sign, used in formulæ: ‘10 −18 = −8’. The longest of all is the em-dash—used in
sentences.
When proofreading you may catch technical errors as well as stylistic errors. Think about
the mathematics too, not just the prose. For example, the book was discussing a purported
argument that 00 should be undeﬁned “because the functions x0 and 0x have diﬀerent
limiting values when x →0.” Don revised this statement to “. . . when x decreases to 0,”
because 0x is undeﬁned when x →0 through negative values.
[16
§. PREPARING BOOKS FOR PUBLICATION (2)]
When you use the word ‘instead’, be clear about the contrast you are drawing. The reader
should immediately understand what you are referring to:
(Before) And when x = −1 instead, . . .
(After) And when x = −1 instead of +1, . . .
Notice the helpful use of a redundant ‘+’ sign here.
Use the present tense for timeless facts. Things that we proved some time ago are never-
theless still true.
Try to avoid repeating words in a sentence.
(Before) – – approach the values – – ﬁll in the values – – .
(After) – – approach the values – – ﬁll in the entries – – .
In answer to a question from the class, Don suggested giving page numbers only for remote
references (to equations, say). Usually it is enough to say ‘using Equation 5.14’ or whatever.
It becomes unwieldy to give page numbers for every single such reference. A member of
the class suggested the ‘freeway method’ for numbering tables; number them with the page
number on which they appear. Don confessed that he hadn’t thought of this one. Sounds
like a neat idea.
The formula
(Before)
X
k≤m
r
k
 
k −r
2

= −m + 1
2

r
m + 1

looks a bit confusing because of the minus sign on the right, so Don
changed it to
(After)
X
k≤m
r
k
 r
2 −k

= m + 1
2

r
m + 1

.
There may be many ways to write a formula; you have the freedom to select the best.
(This change also propagated into the subsequent text, where a reference to ‘the factor
(k −r/2)’ had to be changed to ‘the factor (r/2 −k)’.)
Somebody saw an integral sign on that page and asked about the relative merits of
Z a
−∞
f(x) dx
versus other notations like
a
Z
−∞
f(x) dx
x=a
Z
x=−∞
f(x) dx .
Don said that putting limits above and below, instead of at the right, traded vertical space
for horizontal space, so it depends on how wide your formulas are. Both forms are used.
[§. PREPARING BOOKS FOR PUBLICATION (2)
17]
