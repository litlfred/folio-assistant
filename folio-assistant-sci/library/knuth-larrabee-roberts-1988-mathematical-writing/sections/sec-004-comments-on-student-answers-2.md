---
doc_id: knuth-larrabee-roberts-1988-mathematical-writing
doc_title: "Mathematical Writing"
section_id: sec-004-comments-on-student-answers-2
section_title: "§. Comments on student answers (2)"
section_number: null
pages: 13-16
source_pdf: knuth-larrabee-roberts-1988-mathematical-writing.pdf
source_sha256: 9bf404c2c75633a1
toc_source: inferred
---
Excerpts from class, October 9
[notes by TLL]
“I’m thinking about running a contest for the best Pascal program that is also a sonnet,”
was the one of the ﬁrst sentences out of Don’s mouth on the topic of the exact deﬁnition
of “Mathematical Writing.”
He admitted that such a contest was “probably not the
right topic for this course.” However, a program (presumably even an iambic pentameter
program) is among the documents that he will accept as the course term paper.
He
will accept articles for professional journals, chapters of books or theses, term papers for
other courses, computer programs, user manuals or parts thereof: anything that falls into
a deﬁnite genre where you have a speciﬁc audience in mind and the technical aspect is
signiﬁcant.
We spent the rest of class continuing to examine the homework assignment. In the interest
of succinct notes, I have replaced many literal phrases by their generic equivalents. For
example, I might have replaced ‘A > B’ by ‘⟨relation⟩’. This time I have divided the com-
ments into two sets: those dealing with what I will call “form” (parentheses, capitalization,
fonts, etc.) and those dealing with “content” (wording, sentence construction, tense, etc.).
First, the comments concerning form:
Don’t overdo the use of colons. While the colon in ‘Deﬁne it as follows:’ is ﬁne, the
one in ‘We have: ⟨formula⟩’ should be omitted since the formula just completes the
sentence. Some papers had more colons than periods.
Should the ﬁrst word after a colon be capitalized?
Yes, if the phrase following
the colon is a full sentence. No, if it is a sentence fragment. (This is not “yet” a
standard rule, but Don has been trying it for several years and he likes it.)
While too many commas will interfere with the smooth ﬂow of a sentence, too
few can make a sentence diﬃcult to read. As examples, a sentence beginning with
‘Therefore, ’ does not need the comma following ‘therefore’.
But ‘Observe that
if ⟨symbol⟩is ⟨formula⟩then so is ⟨symbol⟩because ⟨reasoning⟩’ at least needs a
comma before ‘because’.
Putting too many things in parentheses is a stylistic thing that can get very tiring.
(When Don moves from his original, handwritten draft to a typed, computer-stored
version his most frequent change is to remove extra parentheses.)
Among the parentheses most in need of removal are nested parentheses. To this end,
it is better to write ‘(Deﬁnition 2)’ than ‘(deﬁnition (2))’. Unfortunately, however,
you can’t use the former if the deﬁnition was given in displayed formula (2). Then
it’s probably best to think of a way to avoid the outer parentheses altogether.
In some cases your audience may expect nested parentheses. In this case (or in any
other case when you feel you must have them), should the outer pair be changed to
brackets (or curly-braces)? This was once the prevailing convention, but it is now
not only obsolete but potentially dangerous; brackets and curly braces have semantic
content for many scientiﬁc professionals. (“The world is short of delimiters,” says
[§. COMMENTS ON STUDENT ANSWERS (2)
11]
Don.) Typographers help by using slightly larger parentheses for the outer pair in
a nested set.
An entire paper or proof in capital letters is distracting. It gives the impression of
sustained shouting. Same goes for boldface, etc.
Paul Halmos introduced the handy convention of placing a box at the end of a
proof; this box serves the same function as the initials ‘Q.E.D.’. If you use such a
box, it seems best to leave a space between it and the ﬁnal period.
Try to make it clear where new paragraphs begin. When using displayed formulas,
this can become confusing unless you are careful.
Using notational or typographic conventions can be helpful to your readers (as long
as your convention is appropriate to your audience). Boldface symbols or arrows
over your vectors are each appropriate in the correct context. When using a raised
‘st’ in phrases such as ‘the i+1st component’, it’s better to use roman type: ‘i+1st’.
Then it’s clear that you aren’t speaking of “1 raised to the power st.”
Avoid “psychologically bad” line breaks. This is subjective, but you can catch many
such awkward breaks by not letting the ﬁnal symbol lie on a line separate from the
rest of its sentence. If you are using TEX, a tilde (~) in place of a space will cause the
two symbols on either side of the tilde to be tied together. (Other text processors
also have methods to disallow line breaks at speciﬁc points.)
Some of us are much better at spelling than others of us. Those of us who are not
naturally wonderful spellers should learn to use spelling checkers.
Allowing formulas to get so long that they do not format well or are unnecessarily
confusing “violates the principle of ‘name and conquer’ that makes mathematics
readable.” For example, ‘v = c + u(ci −cj + 1)’ should be ‘v = c + ku, where
k = ci −cj + 1’, if you’re going to do a lot of formula manipulation in which
ci −cj + 1 remains as a unit.
Be stingy with your quotation marks. “Three cute things in quotes is a little too
cute.”
Remember to minimize subscripts. For example, ‘pi is an element of P’ could more
easily be ‘p is an element of P’.
Remember to capitalize words like theorem and lemma in titles like Lemma 1 and
Theorem 23.
Remember to place words between adjacent formulas. A particularly bad example
was, “Add p k times to c.”
Be careful to deﬁne symbols before you use them (or at least to deﬁne them very
near where you use them).
[12
§. COMMENTS ON STUDENT ANSWERS (2)]
Don’t get hung up on one or two styles of sentences. The following sort of thing
can become very monotonous:
Thus, – – – – .
Consequently, – – – – .
Therefore, – – – – .
And so, – – – – .
On the other hand, parallelism should be used when it is the point of the sentence.
Now the comments involving content:
Try to make sentences easily comprehensible from left to right. For example, “We
prove that ⟨grunt⟩and ⟨snort⟩implies ⟨blah⟩.” It would be better to write “We
prove that the two conditions ⟨grunt⟩and ⟨snort⟩imply ⟨blah⟩.” Otherwise it seems
at ﬁrst that ⟨grunt⟩and ⟨snort⟩are being proved.
While guidelines have been given for the use of the word ‘that’, the ﬁnal placement
must be dictated by cadence and clarity. Read your words aloud to yourself.
The word ‘shall’ seems to be a natural word for deﬁnitions to many mathematical
readers, but it is considered formal by younger members of the audience.
Be precise in your wording. If you mean “not nonincreasing,” don’t say “increasing”;
the former means that pj < pj+1 for some j, while the latter that pj < pj+1 for
all j.
Mixed tenses on the same subject are awkward. For example, “We assume now
⟨grunt⟩, hoping to show a contradiction,” is better than, “We assume now ⟨grunt⟩,
and will show that this leads to a contradiction.”
Many people used the ungainly phrase “Assume by contradiction that ⟨blah⟩.” It
is better to say, “The proof that ⟨blah⟩is by contradiction,” and even better to say
“To prove ⟨grunt⟩, let us assume the opposite and see what happens.”
In general, a conversational tone giving signposts and clearly written transition
paragraphs provides for pleasant reading. One especially easy-to-read proof con-
tained the phrases “The operative word is zero,” “The lemma is half proved,” and
“We divide the proof into two parts, ﬁrst proving ⟨blah⟩and then proving ⟨grunt⟩.”
You can give relations in two ways, either saying ‘pi < pj’ or ‘pj > pi’. The latter is
for “people who are into dominance,” Don says, but the former is much easier for a
reader to visualize after you’ve just said ‘p = (p1, p2, . . . , pn) and i < j’. Similarly,
don’t say ‘i < j and pj < pi’; keep i and j in the same relative position.
[§. COMMENTS ON STUDENT ANSWERS (2)
13]
