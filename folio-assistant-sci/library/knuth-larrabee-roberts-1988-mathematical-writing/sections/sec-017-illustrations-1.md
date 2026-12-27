---
doc_id: knuth-larrabee-roberts-1988-mathematical-writing
doc_title: "Mathematical Writing"
section_id: sec-017-illustrations-1
section_title: "§. Illustrations (1)"
section_number: null
pages: 39-41
source_pdf: knuth-larrabee-roberts-1988-mathematical-writing.pdf
source_sha256: 9bf404c2c75633a1
toc_source: inferred
---
Excerpts from class, November 4
[notes by PMR]
Today, Don said, we are going to talk about the use of pictures and illustrations in math-
ematical writing, and about the problem of “getting across the feeling of complicated
algorithms.”
But ﬁrst, by popular demand, Don showed us his ﬁrst publication. This was a description
of a system of weights and measures known as the Potrzebie System, which appeared in
the pages of MAD magazine in 1957. Any resemblance to the Metric System is purely
coincidental. It is an extremely natural and logical system, Don told us. For example,
the units of time were named after the editors of MAD (the new editors substituted their
own names). He felt there was also a need for new units of counting, and so coined the
MAD; 48 things constitute one MAD (or 49, a baker’s MAD). Don didn’t publish a better
illustrated work until The TEXbook, he claimed, nor another paid one until he wrote for
ACM Computing Surveys some 12 years later. MAD forked over no less than $25 for this
research paper, no mean sum thirty years ago. ‘The Potrzebie System’ still heads the list
of publications on his C.V.
MAD inexplicably declined Don’s second article, “RUNCIBLE: Algebraic Translation on
a Limited Computer,” which was picked up by Communications of the ACM in 1959.
Perhaps this was because it contained what even Don admits is probably one of the worst
“spaghetti” ﬂow charts ever drawn.
Not only does the chart attempt to illustrate the
entire algorithm, but it contains an error (a misdirected arrow).
The article included
a play-by-play account of the algorithm, which helped ameliorate the obscurity of the
chart. Back in those days, Don now admits, he didn’t know any better. Likewise, full of
youthful enthusiasm at being able to communicate improvements on a previously published
algorithm (Don was a Junior then), he failed to mention his co-authors in the paper; Don
did the writing but other students contributed illustrations and most of the ideas of the
algorithm. At the time he had no notion there was academic prestige to be gained through
publication, Don confessed. This is, he said, a common mistake among young authors who
frequently overlook proper acknowledgments in their haste to get the news out. At the
other extreme, he recalled, Paul Erd˝os once cited a railroad car porter as a co-author.
Diagrams are good if they are kept small, said Don. As an example of a useful one that
is not small, he showed us a fold-out syntax chart for a slightly extended version of the
Algol 60 language. It does convey quite a good impression of what the language is, and
gives computer scientists something to hang on the wall where chemists put their Periodic
Tables.
Don’s “Programming Pearls” article came up again. He had ended that paper with the
observation that the only fair test of his WEB system would be this: Someone should provide
a challenge problem, and Don would use WEB to write an ultra-elegant solution to it. Jon
Bentley responded to this challenge; he devised such a problem and invited Don to submit
his solution for publication. Holding Don to his claim that WEB programs should be works
of literature, Jon then published the solution along with a literary critique. In this review
Jon commented that Don could have eased the exposition of his data structure with a
suitable diagram. Don agreed that this would have helped the reader get a handle on
it (he had described the data structure in words only). He told us that diagrams were
[§. ILLUSTRATIONS (1)
37]
actually quite easy to do in WEB, a claim that was greeted with a certain skeptical laughter
from the class (all doubtless recalling hours spent wasted trying to get tables just right).
Referring again to his ‘optimal prepaging’ paper (which included a diagram in which two
approximately diagonal lines crawled across the page, touching occasionally to indicate a
page fault) Don told us that the referee had complained that the ﬁgure was too detailed.
Don disagreed with this, saying that the detail was there for those who want to see it, but
could easily be ignored by those who don’t. Don confessed that he always has been very
concerned with the minutiæ of his subject, and seldom thought any detail too triﬂing to
bother with.
Don discussed a paper he had written with Michael Plass on TEX’s algorithm for placing
line-breaks in a paragraph [Software—Practice & Experience 11 (1981), 1119–1184]. The
main diﬃculty in writing the paper was: How to describe the problem and the new al-
gorithm? First of all, they chose a paragraph from one of Grimms’ Fairy Tales as “test
data” with which to illustrate the process. As Don remarked once before, it is better to
use “real” data than “sample data” that have in fact been cooked up solely to use as an
example. [Grimms’ Fairy Tales, along with the text of Harold and Maude, are kept online
on SAIL, an ancient and eccentric CSD computer.] Corresponding to each line of any right-
and-left-justiﬁed paragraph is a real number, positive or negative, indicating the degree to
which the line had to be stretched or compressed to ﬁt the space exactly. In his paper,
Don prints these numbers in a column beside his typeset paragraph. Don used a couple of
lines of the paper itself to show how bad it looks if these adjustments are too extreme (and
of course had to tell the printers that this was a deliberate mistake, lest they “correct” it).
Don outlined three basic algorithms: ﬁrst ﬁt (which essentially packs the text as tightly as
possible one line at a time); best ﬁt (which can loosen it up if this works better, but still
works line by line); and optimum ﬁt (optimal in the sense that it minimizes the sum of the
“demerits” earned by the various distortions of each line, taken over the paragraph as a
whole). To describe this last algorithm, Don drew a diagram. It is essentially a graph, each
node on level p corresponding to a diﬀerent word after which the pth line might be broken.
Edges run between nodes on successive levels, and are labeled by the demerits scored by
the line of text they deﬁne. The problem of ﬁnding an optimal ﬁt thus reduces to ﬁnding
a least-cost path from the top to the bottom node; well-understood search techniques can
be used for this. Don commented that certain “demerit-cutoﬀs” will limit the number of
nodes on each level and thus speed the algorithm. This means that a solution in which
one very distorted line permits all the rest to be displayed perfectly might be missed.
If the above account is opaque, it only goes to show why diagrams can be so useful.
The article includes histograms to illustrate how frequently TEX generates more-or-less
distorted lines of text. As he explained, this was biased by the fact that he would usually
re-write any particularly ugly paragraph. A second histogram conﬁrmed that the text was
considerably more distorted when it hadn’t been hand-crafted to the line width that TEX
was generating, yet the new algorithm was signiﬁcantly better than Brands X and Y .
Finally, we saw an old Bible whose printers were so keen to ﬁll out the page width that
they inserted strings of o’s to ﬁll up any gaps.
[38
§. ILLUSTRATIONS (1)]
