---
doc_id: trent-university-2003-how-to-write-mathematics
doc_title: "How to write mathematics"
section_id: sec-front-matter
section_title: "Front matter"
section_number: null
pages: 1-3
source_pdf: trent-university-2003-how-to-write-mathematics.pdf
source_sha256: b410f1952c2408be
toc_source: inferred
---
How to write mathematics
Eﬀective mathematical communication is an important skill, yet is rarely taught. Eﬀective
communication is important for three reasons:
1. It helps others (e.g. your peers, your teachers, your markers) to understand and ap-
preciate your ideas.
2. It enables you to understand your ideas, six months later, when you can’t remember
what you were thinking when you wrote them.
3. It enhances your ability to communicate in nonmathematical spheres:
• To clearly express scientiﬁc ideas.
• To write good computer code and clear documentation or speciﬁcations for such
code.
• To formulate clear and compelling arguments in any subject.
Eﬀective mathematical communication is based on several principles.
Words vs. symbols
Mathematical prose relies heavily on symbols, but it is important not to use symbols to
excess. Eﬀective communication requires complete, grammatically correct sentences. Sym-
bolism should never replace sentences.
Mathematical symbols are used to represent complex formulae or longwinded phrases
which appear repeatedly in the text.
By introducing a new symbol, the author avoids
constantly rewriting these formulae (and the reader avoids constantly rereading them). When
used judiciously in this fashion, symbolism can enhance clarity.
Mathematical symbols
should only be used in this way.
Introducing new symbols can simplify the exposition, but at a cost: it increases the
burden on the reader’s memory. Only introduce new symbols if the beneﬁt outweighs the
cost.
Any sequence of symbols should read like a fragment of an English sentence (eg. ‘a ∈B ⊂
C’ means ‘a is an element of B, which is a subset of C’). Thus, mathematical symbols should
be surrounded by enough English words to form a complete sentence. If a mathematical
assertion is nothing but symbols, it is entirely unreadable.
Most important are the stock phrases which indicate the logical role which an assertion
plays in your argument. For example:
Hypotheticals: ‘Assume that...’, ‘Suppose that...’, ‘Let...’, etc.
Consequences: ‘It follows that...’, ‘Thus...’, ‘Therefore....’, ‘But then....’, ‘...so...’, etc.
Logical Connectives: ‘...and...’, ‘...but...’, ‘either....or...’, ‘if....then....otherwise....’, ‘Since.....it
follows....’, etc.
Contradistinctions: ‘On the other hand...’, ‘However...’, etc.
Reminders: ‘Recall...’, ‘Observe that...’, ‘Note...’, ‘Now...’, ‘Remark’, etc.
Desiderata: ‘We want to show that...’, ‘I claim that...’, etc.
Conclusions: ‘We conclude that...’,
Appropriate use of these words can greatly clarify an argument. Omitting them can utterly
obscure it. A common mistake of novices is to write a ‘proof’ consisting of a sequence of
naked mathematical assertions, with not a single word explaining their logical role. This
is impossible to read: it is impossible to know which assertions are hypotheses, which are
consequences of these hypotheses, and which are conclusions.
Equalities
Many novices have a bad habit of ‘proving’ an equality by writing the equality ﬁrst, and
then ‘working backwards’. While this is sometimes an eﬀective problem-solving strategy,
it is not a correct proof. It gives the reader the impression that you are assuming what
you are trying to prove. For example, suppose we want to prove the trigonometric identity
sec2(θ) = 1 + tan2(θ)....
Bad:
sec2(θ)
=
1 + tan2(θ)
1
cos2(θ)
=
1 + sin2(θ)
cos2(θ)
1
cos2(θ)
=
cos2(θ)
cos2(θ) + sin2(θ)
cos2(θ)
1
cos2(θ)
=
cos2(θ) + sin2(θ)
cos2(θ)
1
=
cos2(θ) + sin2(θ)
1
=
1
Good:
sec2(θ)
=
1
cos2(θ)
=
cos2(θ) + sin2(θ)
cos2(θ)
=
cos2(θ)
cos2(θ) + sin2(θ)
cos2(θ)
=
1 + sin2(θ)
cos2(θ)
=
1 + tan2(θ)
Modules
A mathematical proof should be broken down into distinct modules, each of which solves
a particular problem or accomplishes a particular goal. These modules are comparable to
subroutines within a computer program.
Each module should begin by clearly stating its goal. Avoid the ‘abracadabra’ writing
style, where you ﬁrst present a confusing mass of technicalities, and then at the end, explain
what it was all about. For example:
Bad:
bleah bleah bleah bleah bleah bleah bleah bleah
bleah bleah bleah bleah bleah bleah bleah bleah
bleah bleah bleah bleah bleah bleah bleah bleah
bleah bleah bleah bleah bleah bleah... Thus we
see that all frobnitzes have the type II Siegel
property.
Good:
I claim that that all frobnitzes have the type II
Siegel property. To see this, observe that bleah
bleah bleah bleah bleah bleah bleah bleah bleah
bleah bleah bleah bleah bleah bleah bleah bleah
bleah bleah bleah bleah bleah bleah bleah bleah
bleah bleah bleah bleah bleah.
A module should have a logical development like a proper English essay: distinct paragraphs,
each developing a distinct idea, and each logically ﬂowing into the next.
Often, a proof has a hierarchical structure, with submodules nested within modules. This
hierarchical structure should be explicitly visible in the page layout. For example:
Bad:

I claim that that all frobnitzes have the type II Siegel property. To see this, first we must show
that frobnitzes are spurling. Bleah bleah bleah bleah bleah bleah bleah bleah bleah bleah bleah
bleah bleah bleah bleah bleah bleah bleah. Next I claim that spurling implies the bi-infinite receding
foobaz condition. bleah bleah bleah bleah bleah bleah bleah bleah bleah bleah bleah bleah bleah
bleah bleah bleah bleah bleah bleah bleah. Finally, note that the foobaz condition implies the Siegel
property: bleah bleah bleah bleah bleah bleah bleah bleah bleah bleah bleah bleah bleah bleah bleah
bleah bleah bleah bleah bleah.

Good:
Claim 1: All frobnitzes have the type II Siegel property.
Proof:

Claim 1.1: Frobnitzes are spurling.

Proof: Bleah bleah bleah bleah bleah bleah bleah bleah bleah bleah bleah bleah bleah bleah
bleah bleah bleah bleah bleah bleah bleah bleah. .............. 0s cece ences O [Claim 1.1]

Claim 1.2: Spurling implies the bi-infinite receding foobaz condition.

Proof: — bleah bleah bleah bleah bleah bleah bleah bleah bleah bleahbleah bleah bleah bleah
bleah bleah bleah bleah bleah bleah bleah bleah bleah bleah. .............. O [Claim 1.2]

Claim 1.3: The Foobaz condition implies the Siegel property

Proof: —bleah bleah bleah bleah bleah bleah bleah bleah bleah bleah bleah bleah bleah bleah
bleah bleah bleah bleah bleah bleah. 1.0.0.0... 0.0 cece cece cece ee eee eee eee O [Claim 1.3]

From Claims 1.1, 1.2, and 1.3, we conclude that frobnitzes have the Siegel property O [Claim 1]

INTUITION PUMPS

At the beginning, sketch out the strategy of your proof in broad, intuitive terms. This sketch
need not be rigorous, precise, or even mathematically correct (though you must clearly
acknowledge where you bend the truth). The sketch should involve as little notation as
possible. It should provide the reader with a rough ‘mental framework’, upon which to
‘attach’ the technicalities of of the proof. Generally, there are only two reasons why you
would be unwilling to provide such a sketch:

1. You don’t want to reveal your ‘secret insight’, which enabled you to solve the problem.

2. You don’t really understand what you’ve done... you just cobbled together a bunch of
machinery, and it all works, somehow.

Neither of these will endear you to the reader.

NOTATION Good notation is crucial for effective communication, and depends upon three
principles: Simplicity, Mimesis, and Consistency.
