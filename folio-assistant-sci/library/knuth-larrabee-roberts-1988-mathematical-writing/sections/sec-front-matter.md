---
doc_id: knuth-larrabee-roberts-1988-mathematical-writing
doc_title: "Mathematical Writing"
section_id: sec-front-matter
section_title: "Front matter"
section_number: null
pages: 1-3
source_pdf: knuth-larrabee-roberts-1988-mathematical-writing.pdf
source_sha256: 9bf404c2c75633a1
toc_source: inferred
---
Mathematical Writing
by
Donald E. Knuth, Tracy Larrabee, and Paul M. Roberts
This report is based on a course of the same name given at Stanford University during
autumn quarter, 1987. Here’s the catalog description:
CS 209. Mathematical Writing—Issues of technical writing and the ef-
fective presentation of mathematics and computer science. Preparation of theses,
papers, books, and “literate” computer programs. A term paper on a topic of
your choice; this paper may be used for credit in another course.
The ﬁrst three lectures were a “minicourse” that summarized the basics. About two
hundred people attended those three sessions, which were devoted primarily to a discussion
of the points in §1 of this report. An exercise (§2) and a suggested solution (§3) were also
part of the minicourse.
The remaining 28 lectures covered these and other issues in depth. We saw many
examples of “before” and “after” from manuscripts in progress. We learned how to avoid
excessive subscripts and superscripts. We discussed the documentation of algorithms, com-
puter programs, and user manuals. We considered the process of refereeing and editing.
We studied how to make eﬀective diagrams and tables, and how to ﬁnd appropriate quota-
tions to spice up a text. Some of the material duplicated some of what would be discussed
in writing classes oﬀered by the English department, but the vast majority of the lectures
were devoted to issues that are speciﬁc to mathematics and/or computer science.
Guest lectures by Herb Wilf (University of Pennsylvania), JeﬀUllman (Stanford),
Leslie Lamport (Digital Equipment Corporation), Nils Nilsson (Stanford), Mary-Claire
van Leunen (Digital Equipment Corporation), Rosalie Stemer (San Francisco Chronicle),
and Paul Halmos (University of Santa Clara), were a special highlight as each of these
outstanding authors presented their own perspectives on the problems of mathematical
communication.
This report contains transcripts of the lectures and copies of various handouts that
were distributed during the quarter. We think the course was able to clarify a surprisingly
large number of issues that play an important part in the life of every professional who
works in mathematical ﬁelds. Therefore we hope that people who were unable to attend
the course might still beneﬁt from it, by reading this summary of what transpired.
The authors wish to thank Phyllis Winkler for the ﬁrst-rate technical typing that
made these notes possible.
Caveat: These are transcripts of lectures, not a polished set of essays on the subject.
Some of the later lectures refer to mistakes in the notes of earlier lectures; we have decided
to correct some (but not all) of those mistakes before printing this report. References to
such no-longer-existent blunders might be hard to understand. Understand?
Videotapes of the class sessions are kept in the Mathematical & Computer Sciences
Library at Stanford.
The preparation of this report was supported in part by NSF grant CCR-8610181.
Table of Contents
§. Minicourse on technical writing
. . . . . . . . . . . . . . .
1
§. An exercise on technical writing
. . . . . . . . . . . . . .
7
§. An answer to the exercise
. . . . . . . . . . . . . . . . .
8
§. Comments on student answers (1)
. . . . . . . . . . . . . .
9
§. Comments on student answers (2)
. . . . . . . . . . . . . .
11
§. Preparing books for publication (1)
. . . . . . . . . . . . .
14
§. Preparing books for publication (2)
. . . . . . . . . . . . .
15
§. Preparing books for publication (3)
. . . . . . . . . . . . .
18
§. Handy reference books
. . . . . . . . . . . . . . . . . . .
19
§. Presenting algorithms
. . . . . . . . . . . . . . . . . . .
20
§. Literate Programming (1)
. . . . . . . . . . . . . . . . .
22
§. Literate Programming (2)
. . . . . . . . . . . . . . . . .
26
§. User manuals
. . . . . . . . . . . . . . . . . . . . . . .
28
§. Galley proofs
. . . . . . . . . . . . . . . . . . . . . . .
30
§. Refereeing (1)
. . . . . . . . . . . . . . . . . . . . . .
31
§. Refereeing (2)
. . . . . . . . . . . . . . . . . . . . . .
34
§. Hints for Referees
. . . . . . . . . . . . . . . . . . . . .
36
§. Illustrations (1)
. . . . . . . . . . . . . . . . . . . . . .
37
§. Illustrations (2)
. . . . . . . . . . . . . . . . . . . . . .
40
§. Homework: Subscripts and superscripts
. . . . . . . . . . .
40
§. Homework: Solutions
. . . . . . . . . . . . . . . . . . .
43
§. Quotations
. . . . . . . . . . . . . . . . . . . . . . . .
47
§. Scientiﬁc American Saga (1)
. . . . . . . . . . . . . . . .
49
§. Scientiﬁc American Saga (2)
. . . . . . . . . . . . . . . .
51
§. Examples of good style
. . . . . . . . . . . . . . . . . .
54
§. Mary-Claire van Leunen on ‘hopefully’
. . . . . . . . . . . .
57
§. Herb Wilf on Mathematical Writing
. . . . . . . . . . . . .
59
§. Wilf’s ﬁrst extreme
. . . . . . . . . . . . . . . . . . . .
61
§. Wilf’s other extreme
. . . . . . . . . . . . . . . . . . .
62
§. JeﬀUllman on Getting Rich
. . . . . . . . . . . . . . . .
66
§. Leslie Lamport on Writing Papers
. . . . . . . . . . . . . .
69
§. Lamport’s handout on unnecessary prose
. . . . . . . . . . .
71
§. Lamport’s handout on styles of proof
. . . . . . . . . . . .
72
§. Nils Nilsson on Art and Writing
. . . . . . . . . . . . . .
73
§. Mary-Claire van Leunen on Calisthenics (1)
. . . . . . . . .
77
§. Mary-Claire’s handout on Composition Exercises
. . . . . . .
81
§. Comments on student work
. . . . . . . . . . . . . . . .
89
§. Mary-Claire van Leunen on Which vs. That
. . . . . . . . .
93
§. Mary-Claire van Leunen on Calisthenics (2)
. . . . . . . . .
98
§. Computer aids to writing
. . . . . . . . . . . . . . . . .
100
§. Rosalie Stemer on Copy Editing
. . . . . . . . . . . . . .
102
§. Paul Halmos on Mathematical Writing
. . . . . . . . . . . .
106
§. Final truths
. . . . . . . . . . . . . . . . . . . . . . .
112
