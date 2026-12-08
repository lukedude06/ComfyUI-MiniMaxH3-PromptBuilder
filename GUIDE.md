# MiniMax H3 prompt helpers (ComfyUI)

Two helper nodes, in the category **MiniMax H3**. Neither one touches the model: the only thing that
reaches MiniMax H3 is the text from the Prompt node.

```
Load Image (Anna)   ──┬─────────────────────────────► H3 node  ref_image_0
                      └─► MiniMax H3 References ─┐
Load Image (street) ──┬─────────────────────────────► H3 node  ref_image_1
                      └─► MiniMax H3 References ─┤
                                                 └─► MiniMax H3 Prompt (@) ──text──► H3 node  prompt
```

## MiniMax H3 References (helper)

Wire the same images, videos and audio as on the H3 node, in the same order. The node lists them
with thumbnails as `<Picture 1>`, `<Picture 2>` and so on, numbered the way the H3 node numbers them.

## MiniMax H3 Prompt (@)

### One official model

Everything the node knows of the official format is written once in
`web/h3_prompt_builder.js`, from the official sources only (the base and reference prompt-writing guides
on Hugging Face, the README prompts and the style skills in the repository). Every feature reads it: the
`@` menu, **Tab**, the gray **+**, **Ctrl+.**, the click menus, the squiggles and
Sections auto. The text is read once (sections, frame line, task type, shots) and shared by all of them.

The task type is read from the text (its frame line or its reference sections), else from the wiring.
Each task type has its own official forms, and every feature uses them:

| | T2VA | I2VA | FL2VA | L2VA | Reference mode |
| --- | --- | --- | --- | --- | --- |
| First line | none | `For the target video, at 0.00 seconds …` | `How the reference pictures align … Picture 1 (from Shot 1) …` | `How the reference pictures align … <Picture 1> (from [Shot N]) …` | none |
| After `[Shot 1]` | `Live-action, cinematic, a medium-wide shot frames …` | `Live-action, cinematic, the … shown in <Picture 1> …, preserving …` | `Live-action, cinematic, … begins in the position and framing established by Picture 1, …` | `Live-action, cinematic, a close shot begins with …` | `A medium shot establishes …` |
| End of the last shot | the next shot | the next shot | `… settles into the pose, spacing, and composition established by Picture 2 at the end of the shot.` | `Toward the end, … settle into the … and final composition established by <Picture 1>.` | the next shot |
| Pictures in the shots | `<Picture N>` | `<Picture N>` | `Picture N` | `<Picture N>` | none: `<Subject N>` |
| Cut | `the camera cuts to` | same | same | same | `the shot cuts to` |
| Shots | one paragraph | one paragraph | one paragraph; one shot preferred | one paragraph | one per line |
| Before `<d>` | `says:` | `says:` | `says:` | `says:` | `says, ` |

Lists are ordered by how often the official prompts use them (shot sizes: close-up, medium-wide shot,
medium shot, close shot, extreme close-up).

Write freely. Type `@`: first a short list of categories, then the list inside the one you open.
The picked cue replaces the `@`. Nothing is inserted unless you pick it.

| Category | What's inside |
| --- | --- |
| Picture / Video / Audio | the wired inputs, with thumbnails |
| Character | your named characters (`<Subject N>`, says-line, voiceover, `(SN)`, picture, definition), + new, rename, remove |
| Dialogue | `<d>[Language] │</d>` (last used first), voiceover, `[unclear]`, `<scenetrans>`, `<cutoff>`, continuity phrases |
| Speaker | `(S1)`…, next new, `(S1,S2)` together, `off-screen` |
| Subject | existing and next new `<Subject N>` |
| Shot and time | next `[Shot N] At MM:SS.mmm`, with the time selected to type over and the allowed range shown; cuts, cross-dissolve, fade, wipe; video end |
| Camera | every official move, then amplitude / speed: "the camera pushes in with small amplitude at slow speed" |
| Style | Live-action, Cinematic, 3D CG, 2D-animated, Claymation, Watercolor, Vintage film |
| On-screen text | `reading "│"` |
| Sections | `integrated_multimodal_description:`, `overall_soundscape:`, `non_diegetic_music:`, `N/A`, and the reference-mode sections |
| First and last frame | the official I2VA / FL2VA / L2VA alignment line, always placed as the first line, with the seconds and last shot filled in |
| Reference mode | definition lines, summary task types, retention lines and markers, frame anchors |

### How the code is laid out

`web/h3_prompt_builder.js` is a few tables, one menu, and the triggers that open the menu. Each trigger
(typing `@`, **Tab**, clicking a written value, a value left selected, hovering a list, **Ctrl+.**)
only finds where the caret or the mouse is and opens the same menu
with rows from the tables. No trigger knows an official word.

| To add | Write |
|---|---|
| a word to a list (a camera move, a shot size, a cut, a style …) | one line in `WORDS` |
| a new part of a prompt that has choices | one entry in `PLACES` |
| a new step of the official order | one rule in `NEXT` |
| a new list that grows with **+** | one entry in `GROW` |
| a new `@` category | one row in `atMenu`'s `root` |

A word added to `WORDS` is found in the text, offered when you click it, listed on **Tab** and listed
in the `@` menu; `tests/menu_rules.mjs` checks this for every word.

### Sections auto (`@` → Sections auto)

The node writes the parts of the official format that follow a fixed formula. You write only the scenes.
Running it again refreshes everything and keeps your own edits: markers, notes after ` - `, and the summary text.

- **Reference mode:**
  - subjects are numbered in the order of their references (Picture 1, Picture 2, …, then videos), as in the official example
  - `subject_definitions` comes from your characters, e.g. `<Subject 1> is the young woman in <Picture 1>, with long dark hair and a blue cardigan.` A place is written `<Subject 3> is the coffee-shop environment in <Picture 2>, featuring …`. Pictures you added to the line stay. The word before the reference sets how closely it is followed: `in` follows the picture closely (the official default), `from` follows your description and uses the picture as a source (observed in tests, not stated by the developers). Click the word to switch. Sections auto keeps your word, and a new retention line for a `from` subject is `partially_preserved`. The official form for a subject built from several assets, each giving one part, is kept as written: `<Subject 1> is the woman whose appearance comes from <Picture 1> and whose walking motion comes from <Video 1>.`
  - pictures used as frames ("the shot begins from <Picture 2>") get `<Picture 2> is the first frame of [Shot 1].`
  - voice references get `<Audio 1> is the voice-timbre reference for <Subject 1> (S1).`
  - videos get a line for what they're used for (click it to change)
  - `summary` gets the `[task + task]` prefix
  - `retention_analysis` gets one line per label, with "appears in [Shot …]" read from your shots; an empty note gets `the young woman's identity, long dark hair, and blue cardigan are retained.`
- **Text / first / last frame mode:** the three fields, plus the alignment line that matches the wired frames.
- **Both modes:** speaker IDs are renumbered by who speaks first, and `<d/>` is fixed.

### Tab: the one key

Nothing opens by itself while you type (only `@` opens the `@` menu). Press **Tab** when you want help at the
caret. Tab does the first of these that fits:

1. A gray text or a list is open: Tab takes it.
2. A value is selected: Tab keeps it and goes to the next `…`.
3. The caret is right after a place's words (the table below): its **list** opens under the caret, filtered by
   what you typed since (`the camera pa` + Tab: Pan Left, Pan Right). ↑ ↓ move, Enter takes, → opens the
   variants of a camera move, Esc closes.
4. The next piece in the official order (see "+" below) shows **in gray**; **Tab** again writes it, any other key drops it.
   A typed space before it is fine (`[Shot 2] ` + Tab).
5. A `…` further on: Tab selects it.
6. Anywhere else: the `@` menu opens.

**Shift+Tab** goes to the previous `…`. Nothing is written until you take a choice.

| Tab right after | Offered |

| --- | --- |
| `[Shot 2] ` | `[Shot 2] At 00:03.000, the shot cuts to a close-up of …` (the time is selected) |
| `[Shot 1] ` | `[Shot 1] Live-action, cinematic, a medium-wide shot frames …` (reference mode: `A medium shot establishes …`) |
| `<d>` | `<d>[English] │</d>` |
| `<Subject 2> ` at the start of a `retention_analysis` line | `<Subject 2> (appears in [Shot 1], [Shot 3]): fully_preserved - the …'s identity … are retained.` |
| `<Subject 2> ` at the start of a `subject_definitions` line | the rest of the definition, from the character |
| ` in ` in a `subject_definitions` line (`<Subject 3> is the young blonde woman in `) | the **Shown in** list: the wired pictures and videos with thumbnails, each marked with the subject that already uses it. |
| ` from ` or ` comes from ` in a definition (`<Subject 1> is the forest environment from `) | the same **Shown in** list |
| `the camera ` in a shot (`… as the camera `) | the **Camera move** list: the 20 official moves in groups, each with its amplitude and speed variants. Not after a cut time |
| `a close-up of `, `a medium shot of `, `establishes `, `frames `, `showing ` in a shot; `The target video shows ` in the summary | the **Who** list: each subject with its speaker ID and introduction in a shot, the label alone in the summary |
| `<` at the start of a word, or `<Sub`, `<Pic`, `<Vid`, `<Aud` | the tags that fit: subjects, wired pictures/videos/audio (with thumbnails), `<d>`, `<scenetrans>`, `<cutoff>`. Tab, Enter or a click inserts it |
| `in ` or `from ` in a shot or the summary | **One list for both words**, as in the definitions: `in` keeps it as it is there (`the dog in Shot 1 runs away`), `from` pulls it from there (`the captain from Shot 1`). The **earlier shots**, then the **subjects**; the shot or subject that has the word before `in`/`from` comes first, then the places (`eating a cookie in <Subject 1>`). Never a picture: it is stored in its subject's definition. Only `from` has its own official uses: after `begins from `, the pictures and `the source <Video N>`; after `referenced from `, and at the end of the list, the audio. Nothing when there is nothing to offer, so an ordinary `in` stays quiet. Without subjects (`integrated_multimodal_description`, base mode) the pictures (`shown in <Picture 1>`) |
| `corresponds to ` / `ends on ` in a shot | the pictures, the official frame anchors (`the shot's keyframe corresponds to <Picture 2>`, `the shot ends on <Picture 3>`) |

Other parts vary from example to example. When one of them is selected (after taking a suggestion, or when Tab goes to it),
its official choices open right there, with no `@`. Typing replaces the value, Enter picks a choice, and Tab keeps
the value and goes on to the next `…`:

| Variable part | Choices (only the ones the official examples use) |
| --- | --- |
| the cut time | nudge it, or type a time |
| the shot size | extreme close-up, close-up, close shot, medium shot, medium-wide shot |
| `…` where a subject goes (`a close-up of …`, `establishes …`) | the subjects, and a new one |
| the speech verb | says, exclaims, replies; for `(S1,S2)`: speak / sing / shout together |
| cut phrase, style, `[Language]`, `<Subject N>`, `(S1)`, markers | as when you click them (below) |

The two guides differ in a few strict forms, and the node follows the mode you're in:

| | Base mode (text / first / last frame) | Reference mode |
| --- | --- | --- |
| cut | `the camera cuts to` | `the shot cuts to` |
| before `<d>` | `says: <d>` | `says, <d>` |
| the voice | with who speaks, before the ID: `the quiet, breathy young woman (S1) says:` | after the verb: `<Subject 4> (S2) says in a casual young male voice, <d>` |

### Click to change

Click on a cue in the text and its alternatives open right there:

| Click on | Opens |
| --- | --- |
| `[English]` | languages |
| `<Picture 2>` | wired pictures; in a definition line, wired pictures and videos (**Shown in**) |
| `in` / `from` right before the reference in a definition | **How closely to follow <Picture N>**: `in` follows the reference closely, `from` follows your description |
| `<Subject 1>` | subjects |
| `(S1)` | speakers |
| `fully_preserved` | the other markers (audio lines get the audio markers) |
| `[reference generation + …]` | tick task types on and off |
| `00:03.500` | nudge it, or type a new time |
| "the camera pushes in…" (also the looser official forms: "the camera slowly pushes in", "the camera holds on") | amplitude, speed, or another move |
| a cut phrase or style word | the alternatives |
| a shot size (`close-up`) | the official sizes |
| a speech verb (`says`) | says, exclaims, replies (or speak / sing / shout together) |
| `<Video 1> is …` | what the video is used for |

### "+" with a gray preview

Where the next thing is predictable and tiresome to type, hovering the text shows a **+** after it.
Hover the **+** and the next item appears in gray, right where it will go (like VS Code's inline
suggestions); click it and it is written in full, with the part you will most likely change selected.
**Tab** shows the same gray item at the caret; **Tab** again adds it,
**Esc** or any other key drops it. **Ctrl+.** is for fixes only (VS Code's "Quick Fix"): it opens the fix of
the problem at the caret.

Inside a shot, the gray item is the next piece in the order every official example follows:

| After | Gray preview |
| --- | --- |
| `[Shot 1]` | the opening of the task type (see the table above); reference mode puts the style before `[Shot 1]` |
| `[Shot 2]` | the cut time and size: `At 00:01.000, the shot cuts to a close-up of …` |
| `the shot cuts to` | `a close-up of …` |
| `<Subject 1>` (first time in the shot) | its look: `, the young woman with long dark hair and a blue cardigan, `; in a later shot a reminder: `, the young woman from Shot 1, ` |
| `(S1)` | the spoken line: `says in a … voice, <d>[English] </d>` the first time (or `in the voice timbre referenced from <Audio 2>`), then `says, <d>…</d>` |
| `</d>` | the lips closing: `<Subject 1> closes their lips and ….` |
| the end of the last shot, FL2VA and L2VA | the landing on the last frame (see the table above) |
| the end of a finished shot | `[Shot 2] At 00:01.500, the shot cuts to a close-up of <Subject 2> (S2), the barista, …`: the other speaker, time halfway to the next shot; later shots and every mention of them (`appears in`, storyboard, alignment line) move up by one |

The same piece is the first suggestion when you type `@`, and what **Tab** shows at the caret.

| Hover over | Gray preview |
| --- | --- |
| a `[Shot N]` label at the start of a shot (the **+** is in the margin, under that shot) | a new shot right after it: `[Shot 3] At 00:04.000, the shot cuts to a close-up of <Subject 3> (S1) …`. Under the last shot it is the next shot; between two shots, later shots and every mention of them move up by one. The same in every task type: reference mode puts each shot on its own line, base mode (T2VA, I2VA, FL2VA, L2VA) writes the shots in one paragraph, as the official examples do. A new last shot also moves the last frame in the FL2VA / L2VA line to it (`Picture 2 (from Shot 2)`) |
| the description before any shot | `[Shot 1]` and its opening |
| `(appears in [Shot 1])` | `, [Shot 2]`: a written shot that is not listed, else the next number, as a list grows in code |
| `storyboard reference for [Shot 1] and [Shot 2]` | `[Shot 1], [Shot 2], and [Shot 3]` |
| `in <Picture 2>` in a definition | `<Picture 2> and <Picture 3>`, then `<Picture 2>, <Picture 3>, and <Picture 4>` (a wired picture not used yet) |
| `(S1)` | `(S1,S2)`: another speaker in the text speaks at the same time |
| `[reference generation]` in summary | ` + audio reuse` and so on, only when the text already implies that task type |
| the `<Subject N>` labels at the start of the `subject_definitions` lines (the **+** is in the margin) | the next missing line, in number order: a subject in your shots with no line, else a wired input, else the next number. From the character: `<Subject 1> is the young woman in <Picture 1>, with long dark hair.` |
| the `<Subject N>` labels at the start of the `retention_analysis` lines (the **+** is in the margin) | the next missing line, in number order: a defined label, else a subject in your shots, else the next number: `<Subject 1> (appears in [Shot 1]): fully_preserved - the young woman's identity and long dark hair are retained.` |
| an empty `subject_definitions:` or `retention_analysis:` (hover the name or the empty row below it) | a lone **+** for its first line |
| `fully_preserved - ` with no note | the official note, from the character or from the subject's definition line |
| an empty prompt | a lone **+** for the sections of the mode your wiring sets (what Sections auto writes) |
| `@` in an empty prompt | the **task types** first: Text only (T2VA), First frame (I2VA), First and last frame (FL2VA), Last frame (L2VA), Reference mode. Each writes its whole prompt: the frame line (if any) and every section of that task. The one your wiring points to is first. The open time (`S.SS`) or the first `…` is selected |

Lists are written the way the official guide writes them: `[Shot 1], [Shot 2], [Shot 3]` in `appears in`,
`[Shot 1] and [Shot 2]` and `<Picture 2>, <Picture 3>, and <Picture 4>` in sentences, `(S1,S2)` without a space.

There is no **+** where nothing can be predicted, or where you would just type the word yourself.

### Characters

**Add character…** asks for the name, picture, description ("young woman"), traits (optional), and voice
audio (if any is wired). **Character › Anna › Change details** changes any of these later.

**Change details › Change kind** sets whether a character is a person, animal or object (defined "with …") or a place (defined "featuring …").

**Suggestions** appear above the categories when they fit what's right before the `@`. The first one is
always the next piece in the official order (the table above):
- after `<Subject 1>`: `(S1)` with its look, then `says, <d>…`
- after `(S2)`: the spoken line or a voiceover
- inside `<d>`: `[unclear]`, `<scenetrans>`, `<cutoff>`
- after `[Shot 1]`: the styles
- inside `[reference generation`: `+ audio reuse`, and the other task types

**Seconds:** type `@3.5`, `@3,5` or `@1:05` to get `At 00:03.500,` or `[Shot N] At 00:03.500, the shot cuts to`.
You're warned if the time isn't after the previous shot or is past the video end. The end comes from the
H3 node's `length` when it's a widget, not a link.

**Search:** typing after `@` searches everything: `@jap`, `@anna`, `@pan`, `@fade`, `@soundscape`.

**Keys:** ↑/↓ move, Enter or → opens or inserts, ← or Backspace goes back, Esc closes and keeps the `@` as text.
An `@` inside a word (e-mail addresses) doesn't open the menu.

### Editor

The text box works like a code editor (VS Code Dark+ colors), so you can see each part of the format at a glance:

| Color | What |
| --- | --- |
| blue | section names (`summary:`), retention markers, task types, `N/A` |
| teal | `<Subject N>` |
| orange | `<Picture N>`, `<Video N>`, `<Audio N>` |
| light blue | `(S1)` speaker IDs |
| purple | `[Shot N]` |
| green | times (`00:03.500`) |
| gray / gold / brown | `<d>` tags / `[Language]` / the spoken words |
| yellow | camera moves, cuts, voiceover phrases |
| boxed | `…` placeholders: **Tab** selects the next one, **Shift+Tab** the previous one |

Spell check is off. Problems get a squiggle: red for errors, yellow for warnings, dotted blue for info.
Click a squiggle to see the problem and its fix (Enter applies it). When there are problems, they are
listed first when you type `@`. The checks:
- `<d/>`, a `<d>` without `[Language]`, a dialogue that is not closed, a language outside the 11 stable ones
- a `<Picture N>` / `<Video N>` / `<Audio N>` that is not wired, or a `<… ?>` whose input was disconnected
- shot numbers out of order, a time on `[Shot 1]`, a later shot without `At MM:SS.mmm`, times out of order or past the video end
- speaker IDs on subjects (dotted blue): the sentence where a subject speaks carries its ID (`<Subject 3> (S1) replies, <d>…`), and a subject that does not speak in that shot has none, even if it speaks in another shot. Other mentions in the same shot may have it or not (the guide's example has it, the README prompt does not).
- FL2VA with a second shot (info): the base guide prefers one shot for first and last frame
- `overall_soundscape: N/A` (info: N/A is for complete silence only), dialogue in the soundscape (info: it stays in the shots) Click the label: the fix is the first item. Sections auto applies it everywhere. The **Who** choice after a cut (`a close-up of …`) writes `<Subject 4> (S2), the young man from Shot 1, `
- `(S1)` in `retention_analysis`, a `<Subject N>` with no definition in reference mode (its fix, **Add the definition line**, writes the line in `subject_definitions`, in number order)

Menu labels, details and problem messages follow [MENU_RULES.md](MENU_RULES.md). Check them with `node tests/menu_rules.mjs`.

The official prompts are the test suite: `node tests/official.mjs` reads every complete official prompt
(copied in `tests/official/`) and fails on any problem the node reports there, on a wrong task type or on
shots read wrong. It also replays what the node writes itself (frame line, opening, cut, shot size,
landing) against what the developers wrote and prints the share that matches (`-v` lists the rest).

If you rewire the References node, the `<Picture N>` tags in your text and the characters' pictures follow their images.
`<d/>` is corrected to the official `</d>`.

Install: put this folder in `ComfyUI/custom_nodes/` and restart ComfyUI.
