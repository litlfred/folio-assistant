---
doc_id: knuth-larrabee-roberts-1988-mathematical-writing
doc_title: "Mathematical Writing"
section_id: sec-012-user-manuals
section_title: "§. User manuals"
section_number: null
pages: 30-32
source_pdf: knuth-larrabee-roberts-1988-mathematical-writing.pdf
source_sha256: 9bf404c2c75633a1
toc_source: inferred
---
as a kind of Truth in Naming. Verbs are for procedures, not data.
The last student had written a program to handle graph structures based on encounters
between the characters in novels. He too had made the ”quote mistake”. The student gave
a nice characterization of the input and output of the program, using the typewriter font
to illustrate data as it appears in a ﬁle.
This student also showed a bit of inconsistency in the use of ‘it’ and ‘we’ as the personiﬁ-
cation of his program. We seem to be ﬁnding the same old faults over and over now, Don
said, so perhaps that indicates that we have found them all. Discuss.
§.
Excerpts from class, October 26
[notes by PMR]
We moved on to the subject of user manuals. Don was disappointed that nobody had
responded to his request in a previous lecture to give him glaring examples of bad ones—
either they are being much better written these days or we hadn’t taken him seriously. So
instead, Don produced mini-sized user manuals written by CS graduate students for his
class CS 304 earlier this year. The students had had to tackle ﬁve weird and wonderful
problems in ten weeks; one of the problems had been to design and implement some
software and to write a one-page user manual for the ‘Digiﬂash’ display system. This is
the kind of thing you see in Times Square, and increasingly in bars and post oﬃces, in
which news and advertising ﬂows across a sort of dot-matrix screen.
In this case, the
screen was to be a simple array of 8 by 256 pixels. The students had only two weeks in
which to write the system and manual, which were then subject to the ultimate test, the
truly Na¨ıve User. The idea was that the user would need no understanding of computers
or of writing, but should still be able to use the system to produce a variety of visual
eﬀects. The students divided themselves into four teams and so we saw four solutions to
the problem.
A common failing was that terminology that seemed perfectly transparent meant nothing to
Don’s wife: “Menu” and “Scrolling” for example. Such terms are so familiar to CS people,
it never occurs to them that these are actually technical terms.
Don went through the solutions in ascending order of competence. The class reaction to
this discussion might almost have led one to believe that some of the authors were sitting
amongst us.
Don digressed on the subject of ‘i.e.’. Is it formal, he asked, or is it part of the language?
He confessed that he was considering taking all the ‘i.e.’s out of his new book. One thing
he does know: You should always put a comma after ‘i.e.’. (Except in this instance.)
The ﬁrst solution could be described as a very logical approach, almost an archetypically CS
solution. The manual was essentially a hierarchy of deﬁnitions. The writers talked about
MESSAGES (or MESSAGEs—consistency was not their watchword) when they wanted to
say: ‘here are objects that have a special meaning for us and whose deﬁnition you ought to
know’. But, said Don, formal deﬁnitions are not the way to explain something to a novice.
This write-up apparently thought the phrase LEFT-INDENTED to be self-explanatory,
although it meant ‘ﬂush with the left margin’. (Left unindented?) The user was prompted
[28
§. USER MANUALS]
to enter data by the words ‘Type of message (1-6):’.
Why should there be numeric
types? Sentences like “And now you should ENTER the data” do nothing to help the user
relax—the capitals look too much like DANGER SIGNS.
Don’s wife commented that one thing she always needs to know is “How do I get out of
a mess if I do something wrong?” Don said that this is something manuals almost never
explain—perhaps it never occurs to their authors that somebody will eventually want to
stop playing with their program. The solution we were looking at did have a one-line
description of how to EXIT, but Don said even this is jargon.
The second solution was DigiﬂashTM. It had a good introductory and motivational para-
graph, albeit with a whole crowd of ‘which’s that should have been ‘that’s. Unfortunately
it claimed that the system was very easy to use and understand—a claim that can rebound
by making the user feel stupid. There was a major ﬂaw in the program in that one was ex-
pected to hit OPTION-B to enter ‘bold’ mode, and then OPTION-B again to leave it. Don
thought it would be far more natural to type OPTION-N (for ‘normal’) instead. Option-V
was “reverse video”—another jargon word, and why wasn’t this OPTION-R? There were
some cute options though: ‘M’ for ‘slowly materializing’ text, and an assortment of small
animal logos that could be made to appear.
The third solution was the DiJKSTra system, so named to keep it suﬃciently Dutch
(obscure in-joke, please ignore). The authors had a nice use of the phrase ‘ﬂashing bar’
instead of the more technical ‘cursor’ (though for some reason they still felt impelled to
deﬁne the latter as the former), and likewise they said ‘hit return’ instead of ‘enter’ (or
worse, ENTER). They also kept their sentences nice and short. Another good idea was
that the manual invited the user to type ‘?’ to get an online demonstration, thus sparing
us a painful description of such arcane concepts as boldface italic reverse video fade-in
mode and incidentally helping to keep the manual concise. If a picture is truly worth a
thousand words, said somebody, then an animated demonstration must be worth at least
a paragraph. One problem with this system was that the user is prompted for ﬁve or so
parameters every time he enters a new line, and the defaults are ﬁxed. Wouldn’t it be
better, asked Don, to default to the style used for the preceding line?
The last solution (though not even typeset, much less TEXed) Don declared to be the best.
There was a good overview and a step-by-step description of the system; very friendly
looking. Crisp sentences. Easy to skim. Helpful redundancy and diagrams. Don said
that there’s really nothing much you can do about the reader who insists on starting at
a random point in the middle of a text. When he surreptitiously watches people looking
at his books in the bookstore, he notices that they always start in the middle somewhere,
not at the preface where he wanted them to read ﬁrst.*
There was a good use of a symbol in the text to indicate the control key, and likewise
diagrams of the keyboard to explain which keys to use for left, right, next message, previous
message, etc. It was also good to emphasize that the control key must actually be held
* “As for those readers who do not know how to study my composition, no author can accom-
pany his book wherever it goes and allow only certain persons to study it.” — Maimonides
[§. USER MANUALS
29]
