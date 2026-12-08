# Menu and message rules

These rules apply to every menu label, detail line and problem message in this node pack. They are
ASD-STE100 (Simplified Technical English) writing rules, converted for short UI text, plus the menu
conventions that VS Code and the Apple and Microsoft platform guidelines share.
`node tests/menu_rules.mjs` checks them automatically (R2–R10, R12, R14–R21). `node tests/official.mjs` checks that no rule reports a problem on an official prompt.

## Words

**R1 — One word, one meaning (STE 1.1, 1.5).** Always use the same term for the same thing:

| Use | Do not use |
| --- | --- |
| picture | image, pic, photo, frame (except "first frame" / "last frame", the official terms) |
| video, audio | clip, sound file, track (except "audio track", the official term) |
| character | person, actor |
| subject | entity, object |
| speaker | voice ID |
| dialogue | line, speech, text |
| shot | scene, cut (a "cut" is the change between shots) |
| time | timestamp, timecode |
| section | field, block |
| marker | tag, status (in retention lines) |
| task type | mode, type |

**R2 — Approved verbs only, in the imperative (STE 3.1, 3.7).** An action label starts with one of:
Add, Change, Remove, Rename, Write, Type, Go to, Insert. No other verbs start an action label.

## Labels

**R3 — A category is a noun (STE 2.1).** Use 1–2 words in sentence case: "Shot and time", "Camera".

**R4 — An ellipsis means more input (Apple HIG, Microsoft guidelines).** End a label with "…" only
when the item asks for text before it acts: "Rename…", "Type a time…". A label that shows the text
it inserts uses "…" for the part you type: `<d>[English] …</d>`.

**R5 — Submenus show "›" on the right (VS Code, platform menus).** The arrow is drawn by the menu.
It is never part of the label text.

**R6 — Short detail lines (STE 4.1, 5.1).** 8 words or fewer. Say the result, in the present tense.
No "please", "you can", "simply", "just", "click here".

**R7 — Short lists (menu length guideline).** 15 rows or fewer per level. Above that, use group headers.

**R8 — Same mark for the current value.** The current value has "●" in front and the detail "Current".

**R9 — Destructive actions last.** "Remove…" items are at the bottom, below a separator, with ✕.

**R10 — Empty states give the fix (STE 5.2).** Say what is missing, then what to do:
"No pictures. Connect a References node."

## Behavior

**R11 — The same keys in every menu (VS Code Quick Pick).**
↑ ↓ move · Enter, Tab or → open/insert · ← or Backspace back · Esc close. In the text box, Tab always opens
the cue menu at the caret (R21); Shift+Tab goes to the next "…" placeholder. Ctrl+. opens the fix of the
problem at the caret ("Quick Fix"), nothing else.

**R12 — Problem messages (STE 5.1, 5.2, 9.1).** One sentence, 20 words or fewer, active voice, no
contractions. Give the fix first when there is one: "Add a language: <d>[English] …</d>."

**R13 — Hidden until asked.** Nothing appears or changes in the text unless you type @, press Tab,
click a cue, select "Sections auto", or click a "+". Nothing opens by itself while you type.

**R14 — Predict, preview, accept (ghost text, as VS Code inline suggestions).** Where the next item is
predictable and tiresome to type, hovering the text shows a "+" after it. Hovering the "+" shows that
one item in gray, in place; a click adds it in full. The same item is on top of the Tab menu. Rules for this pattern:
- One prediction, no menu. If the next item cannot be predicted, there is no "+".
- Only for text that is tiresome to type (tags, times, renumbering, whole lines), never for a word or
  value you would just type.
- The gray preview is exactly what the click writes. Anything the click also changes elsewhere (for
  example renumbering later shots) follows from what the preview shows.
- After the click, the part you are most likely to change (a time, a "…") is selected.
- The "+" has a tooltip that starts with "Add".

Where it applies now: the next piece inside a shot, in the official order (below), or [Shot 1] in an
empty description; the next shot in "appears in" and in a storyboard line; the next picture of a
subject; a speaker speaking at the same time; a task type the text implies; the next definition line
and the next retention line, and a new shot after any shot (hover the labels at the start of the lines
— `<Subject N>`, `[Shot N]`: the "+" sits in the margin,
on the row where the new line goes, like a list handle; an empty section, or an empty prompt, shows a
lone "+"); an empty retention note. A list that can always grow (shots, definitions) predicts the next number, as a list
does in code. Lists use the official punctuation: "[Shot 1], [Shot 2]" in "appears in", "A and B" and
"A, B, and C" in sentences, "(S1,S2)".

**R15 — One order, everywhere.** Every example in the official guides writes a shot in the same order:
cut and shot size, style (Shot 1 only), place, each subject (label, look, position, action), camera
move "as" the action, the spoken line (label, (Sx), voice, verb, <d>…</d>), the lips closing, then the
result and the sound that carries on. A subject's look is written the first time it appears; later
shots use a short reminder ("the young man from Shot 1"). One table (NEXT, read by nextAt) gives the next piece of
this order; the "+", Tab, the first @ suggestion, the Character items and Sections auto all use it,
so they never disagree. Ghost text never holds cursor markers.
**R16 — Strict parts are one cue, variable parts are choices.** A part that every official example
writes the same way is the first cue of the Tab menu ("[Shot 2]" → "At 00:03.000, the shot cuts to a close-up of …";
"<d>" → "<d>[English] </d>"; "<Subject 2>" at the start of a retention or definition line → the rest of
the line); one Ctrl+Z takes it back. A part that varies
between examples (time, shot size, subject, speech verb, cut, style) is a choice slot: when it is
selected, its list opens in place, with only the values the official examples use. Typing replaces it,
Shift+Tab keeps it and goes on. Where the two guides differ (the cut phrase, ":" or "," before <d>, where the
voice is described), the node follows the guide of the current mode.

**R17 — Speaker IDs go where the speaking is.** As in the official example: in a shot, every mention of
the subject who speaks there carries its ID ("<Subject 3> (S1)"), from its first mention in the shot on;
a subject that does not speak in that shot has none, even if it speaks in another shot. The check is a
hint (dotted blue) with a fix; Sections auto applies it; a click on a cue with a problem shows the fix as
the first item.

**R18 — A definition binds its reference with "in" or "from".** The official forms are
`<Subject N> is the X in <Picture N>` (several: `in <Picture 2>, <Picture 3>, and <Picture 4>`) and, for a
subject that takes different parts from different assets, `<Subject 1> is the woman whose appearance comes
from <Picture 1> and whose walking motion comes from <Video 1>.` On top of that, the user's tests show what
the word does (an observation, not a statement by the developers):

| Word | The model follows |
| --- | --- |
| in | the reference closely (the official default) |
| from | your description; the reference is a source |

- Tab after "in ", "from " or "comes from " in a definition opens the **Shown in** list.
- A click on "in" or "from" right before the reference shows both, with what each does.
- Other words there ("based on", "taken from", "shown in", "seen in", "of", "out of") get a warning,
  with the fix "in" (or "from" for "taken from").
- "from" on a subject whose retention line says `fully_preserved` gets a hint (dotted blue) with the fix "in".
- Sections auto keeps the word you chose; a new retention line for a "from" subject is `partially_preserved`.
  A "whose … comes from" line is kept as written.

Source of the forms: the official skill `skills/h3-prompt-writing` (github.com/MiniMax-AI/MiniMax-H3) and the HF guides.

**R19 — "the camera" opens the moves.** Every camera move in the official material has "the camera" as its
subject, followed by the move as a verb ("pushes in", "tracks", "holds a static shot"), then amplitude, then
speed (base guide 4.3). So Tab after "the camera " in a shot (at the start of a sentence or after "as", "while")
opens the 20 official moves in groups, filtered by what was typed since ("the camera pa"); a move that takes
amplitude and speed opens its variants. Words typed without Tab stay words ("between the camera and the family"). Not after a cut
time ("At 00:03.000, the camera "), where the cut phrase goes. The looser forms of the official README prompts
("the camera slowly pushes in", "the camera holds on", "holds a perfectly static shot", "maintains its static
position") are recognized on click and are not flagged. Viewpoint and angle ("three-quarter view") have no
official word list; they stay free text in the shot's composition.

**R20 — The words before a subject open the "Who" list; "<" opens the tags.** In the official reference
prompts a subject comes right after a shot size + "of" ("the shot cuts to a close-up of <Subject 4> (S2)"),
a framing verb ("A medium shot establishes <Subject 1>", "showing <Subject 1>", "frames"), or, in the summary,
"The target video shows". Tab after one of these opens the "Who" list: in a shot each subject
with its speaker ID and introduction; in the summary the label alone (the official summary has no speaker IDs).
"of", "with", "beside" alone open nothing: they are too common. Tab after "<" at the start of a word, or the start
of a tag name ("<Sub", "<Pic", "<Vid", "<Aud"), opens the tags that fit: subjects, wired pictures,
videos and audio, `<d>`, `<scenetrans>`, `<cutoff>`. Inside `<d>` only the references and the control tags.
A word that matches no tag ("Audience") closes the list.

**R21 — Tab always opens the same cue menu; nothing opens while typing.** Typing never opens a list or a gray
text (only @ opens the @ menu). Tab, anywhere, opens the cue menu at the caret: the @ menu without the @, so the
key always does the same thing. Its first rows are the cues for here: right after a place's words, that place's
list; else the next piece of the official order (R15); then every official cue. A word being typed searches
it, and typing on keeps searching; a word that matches no cue opens the whole menu, never "No matches". In a
menu, Tab takes the highlighted row. Nothing is written until a cue is taken. Every menu (`@`, a click on a cue, a list) shows its highlighted choice in gray the same way.
The lists: definitions "in"/"from" (R18), "the camera" (R19), the words before a subject (R20), "<" and tag names,
and in a shot or the summary "in " and "from ": one list for both words, as in the definitions (R18): "in" keeps it
as it is there ("the dog in Shot 1 runs away"), "from" pulls it from there ("the captain from Shot 1"). The earlier
shots, then the subjects; the one that has the word before it first, then the places. With subject definitions, shot and summary text name <Subject N>, never a
picture or video: those are stored in the definitions (ref guide 5.3). Pictures come only as frame anchors
("begins from", "corresponds to", "ends on"), the source video only after "begins from", and in base mode
(integrated_multimodal_description, no subjects) after "in" ("shown in <Picture 1>"). The "<" list follows the same rule. The "Who" list writes a speaker ID only where that subject
speaks in the shot, or on the cut sentence before anyone speaks (R17).
