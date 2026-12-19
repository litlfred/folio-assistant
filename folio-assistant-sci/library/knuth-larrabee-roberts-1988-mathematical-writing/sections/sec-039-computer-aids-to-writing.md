---
doc_id: knuth-larrabee-roberts-1988-mathematical-writing
doc_title: "Mathematical Writing"
section_id: sec-039-computer-aids-to-writing
section_title: "§. Computer aids to writing"
section_number: null
pages: 102-104
source_pdf: knuth-larrabee-roberts-1988-mathematical-writing.pdf
source_sha256: 9bf404c2c75633a1
toc_source: inferred
---
isn’t totally crazy—and that the exercises that she did give us are worth doing.
§.
Excerpts from class, December 4
[notes by PMR]
“All the oﬃcer patients in the ward were forced to censor letters written by all
the enlisted-men patients, who were kept in residence in wards of their own. It
was a monotonous job, and Yossarian was disappointed to learn that the lives of
enlisted men were only slightly more interesting than the lives of oﬃcers. After
the ﬁrst day he had no curiosity at all.
To break the monotony, he invented
games. Death to all modiﬁers, he declared one day, and out of every letter that
passed through his hands went every adverb and every adjective. The next day he
made war on articles. He reached a much higher plane of creativity the following
day when he blacked everything in the letters but a, an and the. That erected
more dynamic intralinear tensions, he felt, and in just about every case left a
message far more universal.”
— Joseph Heller, Catch-22
Don rewarded today’s early birds with the chance to participate in a referendum. We
voted to decide the due-date for the term papers, Monday 14th or Wednesday 16th. UN
observers were not surprised to ﬁnd the latter date was favoured by the populace; the only
surprise was that the vote was not quite unanimous. Very well then, said Don: All papers
to be handed to him, his secretary or TAs, by 5pm (Paciﬁc Standard Time) on Wednesday
16th December. (The real early birds were rewarded with some cookies that Sherry was
handing round. And very good they were, too.)
It was of course too much to hope that we could get through the whole of a CS class
without computers rearing their ugly heads; today they did. Don’s topic was computer
programs that are supposed to help us with our writing. Two such—style and diction—
are available on Navajo (a CSD Unix machine). These are relatively old programs. State-
of-the-art systems cost a lot of money, and so naturally Stanford doesn’t have them. There
is a program called sexist, for example, which attempts to alert us to controversial word
usage. Don recalled the occasion when the (London) Times quoted him as saying that it
wasn’t appropriate to talk about ‘mother and daughter’ nodes in a tree structure, and he
received a lot of irate mail as a result. People seem to be less uptight about such things
these days, he said.
The style program takes a piece of text and scores it according to ‘readability’. The
analysis is very superﬁcial—way below the level of human critiquing. However, said Don,
these programs are kind of fun. And they do provide an excuse to read the document
from another point of view. Even if the analysis is wrong it does prompt you to re-read
your prose, and this has to be a good thing. Don recalled Richard Feynman’s anecdote
about his ﬁrst day at Oak Ridge Laboratories: Having no idea what he was supposed to
be doing, Feynman pointed to a random symbol in the blueprints and said, “What about
this then?” A technician immediately agreed that Feynman had spotted a signiﬁcant and
potentially dangerous oversight in the design.
[100
§. COMPUTER AIDS TO WRITING]
To illustrate the programs, Don had run them on a dozen or so sample texts. For instance,
he used a passage from the rather ponderous introduction to a book by Alonzo Church;
samples of PMR’s and TLL’s notes for CS 209; versions of his own exposition of binomial
coeﬃcients, vintage 1965 and 1985; Wuthering Heights; Grimms’ Fairy Tales; and part
of a book about the Bible that Don is writing on weekends. The style routine produces
four diﬀerent readability grades for any piece of text. Each is literally a “grade” in that
it indicates what level of education the piece suggests. The basis of the grading is very
straightforward; it’s a linear formula whose variables are the average number of syllables
(or letters) per word and the average number of words per sentence (or sometimes the
reciprocal of this value). For example, there are constants α, β, γ such that
grade = α (words/sentence) + β (syllables/word) + γ.
How were α, β, and γ determined? The authors of each readability index simply look at
a large number of pieces of writing and assign them a grade-level ‘by eye’—that is, they
estimate the age of the intended reader. Each piece of text is then characterised by three
real numbers: the average number of words per sentence, the average number of syllables
per word, and the subjective grade level. So each piece determines a single point in 3-space
(plotted against three orthogonal axes); the set of pieces determines a scatter of points in
3-space. Standard linear regression techniques are used to ﬁnd the plane that is the “best
ﬁt” for these points. The three parameters above deﬁne this plane.
Someone asked whether we should be shooting for some speciﬁc grade level, and if so, what
level? Don replied that his usual aim is to minimise the level, although overdoing this will
defeat the purpose.
In addition to the raw scores, a variety of other parameters come out of a style analysis:
average length of sentences, percentage of sentences that are much shorter or longer than
the average, percentage of sentences that begin with various parts of speech, etc. The
program also attempts to classify sentences into types and tabulate their frequencies, as well
as telling us the percentages of nouns, adjectives, verbs (active or passive), etc. A sentence
is considered “passive” if a passive verb appears in it anywhere, even in a subclause.
Curiously, style classiﬁes any sentence that begins ‘It . . . ’ or ‘There . . . ’ as an “expletive.”
This seems a little strange to those of us who are old enough to remember Watergate. We
always thought that it was quite a diﬀerent class of words that the transcribers of Tricky
Dicky’s tapes felt the need to delete.
Don’s theological piece stood out as being pitched at a signiﬁcantly lower grade level than
the other specimens.
He was initially surprised by this, and double checked the data
to make sure there was no mistake. But on reﬂection he concluded that we usually write
more obscurely when writing about our own ﬁeld. The two versions of his binomial chapter
had very similar scores, despite their having been written twenty years apart. Church’s
piece scored high. Don said that the statistics were misleading here; although Church’s
sentences are quite long, they are not ugly but musical. Still they were not a special joy
for the reader.
The style output also noted a lot of passive voice in Church (perhaps not surprising in a
[§. COMPUTER AIDS TO WRITING
101]
