// Checks every menu label, detail line and problem message against MENU_RULES.md.
// Run: node tests/menu_rules.mjs   (no ComfyUI needed)
import assert from "node:assert/strict";
import { T } from "./load.mjs";

const VERBS = ["Add", "Change", "Remove", "Rename", "Write", "Type", "Go to", "Insert"];   // R2
const BANNED = /\b(please|you can|simply|just|click here)\b/i;                               // R6
const CONTRACTION = /\b\w+'(t|re|ll|ve|d|m)\b/i;                                              // R12
const words = (s) => s.split(/\s+/).filter((w) => /[A-Za-z0-9]/.test(w)).length;
// A label that shows the cue it inserts, or a value to pick, is not an action label.
const isCueOrValue = (it) => /^[<[("●…+\]]|^(At|The|the|No |Video end|Speak)|^[A-Z][a-z]+-?[a-z]*$/.test(it.label) || it.insert !== undefined;

const problems = [];
const bad = (where, rule, msg) => problems.push(`${rule}  ${where}: ${msg}`);
function checkItems(items, where, depth = 0) {
    const rows = items.filter((r) => !r.header);
    // R7: 15 rows or fewer per level, or per group when the level has group headers
    const groups = [[]];
    for (const r of items) r.header ? groups.push([]) : groups[groups.length - 1].push(r);
    for (const g of groups) if (g.length > 15) bad(where, "R7", `${g.length} rows in one group (max 15)`);
    rows.forEach((it, i) => {
        const w = `${where} › ${it.label}`;
        if (it.problem) return checkMessage(it.label, w);
        if (/›/.test(it.label)) bad(w, "R5", "\"›\" in the label");
        if (BANNED.test(it.label) || BANNED.test(it.detail || "")) bad(w, "R6", "banned word");
        if (it.detail && words(it.detail) > 8 && !/^the camera /.test(it.detail)) bad(w, "R6", `detail has ${words(it.detail)} words: "${it.detail}"`);
        if (it.detail && /\b(current|last used)\b/.test(it.detail)) bad(w, "R8", "use \"Current\" / \"Last used\" (sentence case)");
        if (/^Current/.test(it.detail || "") && !it.label.startsWith("●")) bad(w, "R8", "current value without ●");
        if (/^Remove/.test(it.label) && rows.slice(i + 1).some((x) => !/^Remove/.test(x.label))) bad(w, "R9", "a Remove item is not last");
        if (/^Remove/.test(it.label) && !it.sep) bad(w, "R9", "a Remove item needs a separator");
        if (it.action && !isCueOrValue(it) && it.label !== "Sections auto" && !VERBS.some((v) => it.label.startsWith(v + " ") || it.label.startsWith(v + "…") || it.label === v))
            bad(w, "R2", "an action label must start with an approved verb");
        if (it.label.endsWith("…") && it.sub) bad(w, "R4", "\"…\" on a submenu");
        if (it.sub && depth < 4) checkItems(it.sub(), w, depth + 1);
    });
}
function checkMessage(msg, where) {
    if (words(msg) > 20) bad(where, "R12", `${words(msg)} words (max 20)`);
    if (CONTRACTION.test(msg)) bad(where, "R12", "contraction");
    if ((msg.match(/[.!?](\s|$)/g) || []).length > 1) bad(where, "R12", "more than one sentence");
    if (BANNED.test(msg)) bad(where, "R12", "banned word");
}

// ---- fixture: a full wiring, two characters, text with every kind of cue
const refs = [
    { kind: "Picture", n: 1, tag: "<Picture 1>", name: "anna.png" },
    { kind: "Picture", n: 2, tag: "<Picture 2>", name: "cafe.png" },
    { kind: "Video", n: 1, tag: "<Video 1>", name: "walk.mp4" },
    { kind: "Audio", n: 1, tag: "<Audio 1>", name: "walk.mp4", note: "sound of <Video 1>" },
    { kind: "Audio", n: 2, tag: "<Audio 2>", name: "voice.mp3" },
];
const chars = [
    { name: "Anna", subject: 1, speaker: 1, picture: "<Picture 1>", desc: "young woman", traits: "long dark hair", voice: "<Audio 2>" },
    { name: "Bob", subject: 2, speaker: 2, picture: null, desc: "barista", traits: "" },
];
const text = `subject_definitions:
<Subject 1> is the young woman in <Picture 1>.
<Video 1> is the source video for the target video edit.
summary:
[reference generation + video editing] Anna orders a coffee.
retention_analysis:
<Subject 1> (appears in [Shot 1]): fully_preserved -
<Audio 1>: fully_copy -
detailed_description:
The target video is in a Cinematic style.
[Shot 1] Live-action, the camera pushes in with small amplitude at slow speed. <Subject 1> (S1) says, <d>[English] Hi.</d>
[Shot 2] At 00:02.000, the shot cuts to a close-up of <Subject 2> (S2) exclaims, <d>[French] Bonjour.</d>
`;
for (const before of ["", "A woman, <Subject 1> ", "(S1) ", "(S1) says, <d>[English] I ", "summary:\n[reference generation", "[Shot 1] ", "x [Shot 2] At 00:01.000, y. [Shot 3] "]) {
    const m = T.atMenu({ refs, text, before, chars, duration: 5.17, roles: {}, refMode: true, problems: T.diagnose(text + "<d/> [Shot 5]", { refs, hasSource: true, duration: 5.17 }) });
    checkItems(m.root, "@", 0);
    checkItems(m.suggested, `@ suggested after ${JSON.stringify(before)}`, 1);
    checkItems(m.problems, "@ problems", 1);
    checkItems(m.timeItems(3.5), "@3.5", 1);
}
// empty wiring: every empty state gives the fix (R10)
const empty = T.atMenu({ refs: [], text: "", before: "", chars: [], duration: null, roles: {} });
checkItems(empty.root, "@ (nothing wired)", 0);
// click-to-change menus
const ctx = { refs, text, chars, duration: 5.17, roles: {} };
for (const s of ["[English]", "<Picture 1>", "<Subject 1>", "(S1)", "fully_preserved", "fully_copy", "[reference generation", "00:02.000", "the camera pushes", "the shot cuts to", "Cinematic", "<Video 1> is", "close-up", "exclaims"]) {
    const tok = T.placeAt(text, text.indexOf(s) + 1);
    assert.ok(tok, `no click token at ${s}`);
    const spec = T.choicesFor(tok, ctx);
    checkItems(spec.items, `click ${s}`, 1);
    if (!/[A-Z]/.test(spec.title[0])) bad(`click ${s}`, "R3", `title "${spec.title}" is not sentence case`);
}
// search walks group headers too
for (const q of ["pan", "jap", "anna", "fade"]) assert.ok(T.searchAll(T.atMenu({ refs, text, before: "", chars, duration: 5.17, roles: {} }).root, q).length, `search ${q}`);
// every problem message
const broken = `<d>Hi.</d> <d>[Klingon] x</d> <d>[English] y<d/> </d> <Picture 9> <Video ?> [Shot 1] At 00:01.000, a [Shot 3] b [Shot 4] At 00:09.000, c
retention_analysis:
<Subject 1> (S1) (appears in [Shot 1]): fully_preserved -
detailed_description:
<Subject 4> waves. <d>[English] open`;
const diags = T.diagnose(broken, { refs, hasSource: true, duration: 5.17 });
for (const d of diags) checkMessage(d.msg, `problem "${d.msg}"`);
const kinds = new Set(diags.map((d) => d.msg.split(" ")[0] + d.sev));
assert.ok(diags.length >= 10, `expected at least 10 problems, got ${diags.length}`);
console.log(`checked ${diags.length} problem messages (${kinds.size} kinds)`);

// ---- "+" menus: the rules, and what each one does
const strip = (s) => s.replace(/\u0001|\u0002/g, "");
const apply = (t, e) => strip(t.slice(0, e.start) + e.text + t.slice(e.end));
const zText = `subject_definitions:
<Subject 1> is the young woman in <Picture 1>, with long dark hair.
<Picture 2> is a storyboard reference for [Shot 1] and [Shot 2], defining the layout.
summary:
[reference generation] Anna orders.
retention_analysis:
<Subject 1> (appears in [Shot 1]): fully_preserved -
detailed_description:
[Shot 1] A cafe. <Subject 1> (S1) says, <d>[French] Bonjour.</d>
[Shot 2] At 00:02.000, the shot cuts to <Subject 2> (S2) waves.
[Shot 3] At 00:04.000, the shot cuts to the street.
`;
const zones = T.plusZones(zText, { refs, chars, duration: 6 });
const byTitle = (t) => zones.filter((z) => z.title === t);
const shown = (z) => zText.slice(0, z.preview.start) + z.preview.text + zText.slice(z.preview.end);
for (const z of zones) {
    if (!/^[A-Z]/.test(z.title)) bad(`+ ${z.title}`, "R3", "title is not sentence case");
    if (!/^Add\b/.test(z.title)) bad(`+ ${z.title}`, "R2", "a \"+\" title starts with Add");
    if (/[\u0001\u0002]/.test(z.preview.text)) bad(`+ ${z.title}`, "R15", "ghost text has cursor markers");
    // what the gray preview shows is what the click writes (the shot insert also renumbers later shots)
    if (z.edit.start === z.preview.start) assert.equal(apply(zText, z.edit), shown(z), z.title);
}
// [Shot 1] in "appears in": the next shot, in gray, then added
const appears = byTitle("Add [Shot 2]").find((z) => zText.slice(z.start, z.end).startsWith("(appears in"));
assert.equal(appears.preview.text, ", [Shot 2]");
assert.ok(apply(zText, appears.edit).includes("(appears in [Shot 1], [Shot 2])"));
// storyboard: the next shot after the last one listed
assert.ok(apply(zText, byTitle("Add [Shot 3]").find((z) => zText.slice(z.start, z.end).startsWith("storyboard")).edit).includes("for [Shot 1], [Shot 2], and [Shot 3], defining"));
// Shot 1 ends on a spoken line: in the official order the lips close next
assert.equal(byTitle("Add the lips closing")[0].preview.text, " <Subject 1> closes their lips and ….");
// after the closing beat: a new shot, halfway time, a close-up of the other speaker; later shots and mentions move up
const zText2 = zText.replace("Bonjour.</d>", "Bonjour.</d> <Subject 1> closes her lips and smiles.");
const s1 = T.plusZones(zText2, { refs, chars, duration: 6 }).find((z) => z.title === "Add [Shot 2] after this shot");
assert.equal(s1.preview.text, "\n[Shot 2] At 00:01.000, the shot cuts to a close-up of <Subject 2> (S2), the barista, …");
const after1 = apply(zText2, s1.edit);
assert.ok(after1.includes("smiles.\n[Shot 2] At 00:01.000, the shot cuts to a close-up of <Subject 2> (S2), the barista, …\n[Shot 3] At 00:02.000"), after1);
assert.ok(after1.includes("[Shot 4] At 00:04.000"));
assert.ok(after1.includes("for [Shot 1] and [Shot 3], defining"), "mentions move with their shot");
// the next missing definition and retention line
assert.equal(byTitle("Add the definition line for <Subject 2>")[0].preview.text, "\n<Subject 2> is the barista.");
assert.equal(byTitle("Add the retention line for <Picture 2>")[0].preview.text, "\n<Picture 2> (…): fully_preserved - ");

// ---- the official order: one model (predictAt) behind the "+", Ctrl+. and the first @ suggestion
const oc = [
    { name: "Anna", subject: 1, speaker: 1, picture: "<Picture 1>", desc: "young woman", traits: "long dark hair, a blue cardigan", voice: "<Audio 2>" },
    { name: "Bob", subject: 2, speaker: 2, picture: null, desc: "barista", traits: "" },
    { name: "Cafe", subject: 3, speaker: 3, picture: "<Picture 2>", desc: "coffee-shop", traits: "a brick wall, wooden tables, and warm lamps" },
];
const pa = (t) => { const p = T.nextAt(t, t.length, { chars: oc, duration: 6 }); return p && { title: p.title, text: strip(p.text) }; };
const order = [
    ["[Shot 1]", "Add the opening", " Live-action, cinematic, a medium-wide shot frames …"],
    ["detailed_description:\n[Shot 1]", "Add the shot size", " A medium shot establishes …"],
    ["[Shot 1] x.\n[Shot 2]", "Add the cut time", " At 00:01.000, the camera cuts to a close-up of …"],          // base guide: "the camera cuts to"
    ["detailed_description:\n[Shot 1] x.\n[Shot 2]", "Add the cut time", " At 00:01.000, the shot cuts to a close-up of …"], // reference guide: "the shot cuts to"
    ["[Shot 1] x.\n[Shot 2] At 00:02.000, the shot cuts to", "Add the shot size", " a close-up of …"],
    ["[Shot 1] A wide shot. <Subject 1>", "Add how <Subject 1> looks", ", the young woman with long dark hair and a blue cardigan, "],
    ["[Shot 1] A wide shot. <Subject 1> (S1), the young woman, sits. <Subject 2> (S2)", "Add how <Subject 2> looks", ", the barista, "],
    ["[Shot 1] <Subject 1> (S1), the young woman, looks up and", null, null],
    ["[Shot 1] <Subject 1> (S1) says, <d>[French] Bonjour.</d>", "Add the lips closing", " <Subject 1> closes their lips and …."],
    ["[Shot 1] <Subject 1> (S1) x.\n[Shot 2] At 00:03.000, the shot cuts to a close-up of <Subject 1>", "Add how <Subject 1> looks", ", the young woman from Shot 1, "],
];
for (const [t, title, txt] of order) {
    const p = pa(t);
    if (title === null) { assert.equal(p, null, t); continue; }
    assert.equal(p?.title, title, t);
    assert.equal(p.text, txt, t);
    // the @ menu offers the same piece first
    const m = T.atMenu({ refs, text: t, plain: t, before: t, chars: oc, duration: 6, roles: {} });
    assert.equal(m.suggested[0]?.label, title, `@ menu first suggestion for ${t}`);
}
// the speech line: the voice is described the first time the speaker talks, or taken from the voice reference
// reference mode (reference guide): the voice after the verb, then ","; base mode (base guide): the voice is
// part of who speaks, before (S1), then "says:"
const say = (t) => strip(T.nextAt(t, t.length, { chars: oc }).text);
assert.equal(say("detailed_description:\n[Shot 1] <Subject 2>, the barista, waves. (S2)"), " says in a … voice, <d>[English] </d>");
assert.equal(say("detailed_description:\n[Shot 1] <Subject 1>, the young woman, waves. (S1)"), " says in the voice timbre referenced from <Audio 2>, <d>[English] </d>");
assert.equal(say("[Shot 1] Live-action, cinematic, the quiet, breathy young woman (S1)"), " says: <d>[English] </d>");

// R21: nothing opens while typing; Tab asks. Right after a place's words: its list; else the next piece in gray
const sug = (t, c = {}) => { const r = T.tabAt(t, t.length, c); return r && { ...r, list: true }; };
const ins = (g) => g.rows.filter((r) => !r.header).map((r) => r.insert ?? r.sub?.()[0]?.insert);
// ---- Tab where no list fits: the next piece, in gray; Tab again writes it (after a typed space too)
const sc = (t, c = {}) => { const e = T.nextEdit(t, t.length, { chars: oc, ...c })?.edit; return e && strip(t.slice(0, e.start) + e.text + t.slice(e.end)); };
assert.equal(sc("detailed_description:\n[Shot 1] x.\n[Shot 2] "), "detailed_description:\n[Shot 1] x.\n[Shot 2] At 00:01.000, the shot cuts to a close-up of …");
assert.equal(sc("[Shot 1] "), "[Shot 1] Live-action, cinematic, a medium-wide shot frames …");
assert.equal(sc("[Shot 1] x <d>"), "[Shot 1] x <d>[English] </d>");
assert.equal(T.nextEdit("<d>Hi.</d>", 3), null, "wrapping words that are there: nothing");
assert.equal(sc("detailed_description:\n[Shot 1] x.\n[Shot 2]"), "detailed_description:\n[Shot 1] x.\n[Shot 2] At 00:01.000, the shot cuts to a close-up of …", "no space typed: the same");
const rs = "retention_analysis:\n<Subject 1> \ndetailed_description:\n[Shot 1] <Subject 1> waves.";
const rsE = T.nextEdit(rs, rs.indexOf(" \n") + 1, { chars: oc }).edit;
assert.equal(strip(rs.slice(0, rsE.start) + rsE.text + rs.slice(rsE.end)).split("\n")[1],
    "<Subject 1> (appears in [Shot 1]): fully_preserved - the young woman's identity, long dark hair, and blue cardigan are retained.");
const ds = "subject_definitions:\n<Subject 3> ";
assert.equal(sc(ds), "subject_definitions:\n<Subject 3> is the coffee-shop environment in <Picture 2>, featuring a brick wall, wooden tables, and warm lamps.");
// a selected value opens its official choices
const sl = "[Shot 2] At 00:03.000, the shot cuts to a close-up of … <Subject 2> (S2) exclaims, <d>[English] Hi!</d>";
assert.equal(T.selectedPlace(sl, sl.indexOf("00:03"), sl.indexOf("00:03") + 9, true).kind, "time");
assert.equal(T.selectedPlace(sl, sl.indexOf("close-up"), sl.indexOf("close-up") + 8, true).kind, "size");
assert.equal(T.selectedPlace(sl, sl.indexOf("…"), sl.indexOf("…") + 1, true).kind, "subject", "a … where a subject goes");
assert.equal(T.selectedPlace(sl, sl.indexOf("exclaims"), sl.indexOf("exclaims") + 8, true).kind, "verb");
const sizeM = T.choicesFor(T.placeAt(sl, sl.indexOf("close-up") + 1), { refs, text: sl, chars, roles: {} });
assert.deepEqual(sizeM.items.map((i) => i.insert ?? i.edit.text.replace(/^an? /i, "")), ["close-up", "medium-wide shot", "medium shot", "close shot", "extreme close-up"], "official sizes only, most used first");
assert.deepEqual(T.choicesFor(T.placeAt(sl, sl.indexOf("exclaims") + 1), { refs, text: sl, chars, roles: {} }).items.map((i) => i.insert), ["says", "exclaims", "replies", "sings"]);
assert.equal(T.placeAt("The man (S1) says in an off-screen voiceover: <d>[English] x</d>", 14)?.kind ?? null, null, "the voiceover phrase is exact");
// definition and retention lines, as in the official example
assert.equal(T.defLine(oc[0], ["<Picture 3>", "<Picture 4>"]), "<Subject 1> is the young woman in <Picture 1>, <Picture 3>, and <Picture 4>, with long dark hair and a blue cardigan.");
assert.equal(T.defLine(oc[2]), "<Subject 3> is the coffee-shop environment in <Picture 2>, featuring a brick wall, wooden tables, and warm lamps.");
assert.equal(T.retNote(oc[0]), "the young woman's identity, long dark hair, and blue cardigan are retained.");
assert.equal(T.retNote(oc[1]), "the barista's identity is retained.");
assert.equal(T.retNote(oc[2]), "the brick wall, wooden tables, and warm lamps are retained.");
// Sections auto: subjects numbered by reference order, definitions and empty notes from the characters
const ar = JSON.parse(JSON.stringify(oc.slice(0, 2))).map((c) => ({ ...c, subject: c.subject === 1 ? 2 : 1 }));
const arOut = T.autoRef("subject_definitions:\n<Subject 1> is the barista.\n<Subject 2> is the young woman in <Picture 1>.\ndetailed_description:\n[Shot 1] <Subject 2> (S1) says, <d>[English] Hi.</d> <Subject 1> (S2) nods.",
    { refs: refs.slice(0, 1), chars: ar, roles: {} });
assert.ok(arOut.includes("<Subject 1> is the young woman in <Picture 1>, with long dark hair and a blue cardigan.\n<Subject 2> is the barista."), arOut);
assert.ok(arOut.includes("[Shot 1] <Subject 1> (S1) says"), arOut);
assert.ok(arOut.includes("<Subject 1> (appears in [Shot 1]): fully_preserved - the young woman's identity, long dark hair, and blue cardigan are retained."), arOut);
assert.deepEqual(ar.map((c) => c.name + c.subject), ["Anna1", "Bob2"]);
assert.equal(T.autoRef(arOut, { refs: refs.slice(0, 1), chars: ar, roles: {} }), arOut, "Sections auto twice changes nothing");
// the smallest zone wins: the "appears in" list inside the retention section
assert.equal(T.zoneAt(zones, zText.indexOf("(appears in") + 3), appears);
assert.deepEqual(T.bodyShots(zText).map((s) => s.n), [1, 2, 3]);
// The Sections auto skeleton before any shot is written (the user's screenshot): every list still grows.
const skel = `subject_definitions:
<Subject 1> is the ….

summary:
[reference generation] …

retention_analysis:
<Subject 1> (appears in [Shot 1]): fully_preserved -

detailed_description:
The target video is in … style.


overall_soundscape:


non_diegetic_music:
N/A`;
const sz = T.plusZones(skel, { refs: [], chars: [] });
const st = (t) => sz.find((z) => z.title === t);
const shownS = (z) => skel.slice(0, z.preview.start) + z.preview.text + skel.slice(z.preview.end);
assert.ok(shownS(st("Add [Shot 2]")).includes("(appears in [Shot 1], [Shot 2])"), "appears in grows by the next number");
assert.equal(st("Add [Shot 1]").preview.text, "\n[Shot 1] A medium shot establishes …");
assert.ok(shownS(st("Add [Shot 1]")).includes("style.\n[Shot 1] A medium shot establishes …\n"), "first shot goes after the style line");
assert.equal(st("Add the definition line for <Subject 2>").preview.text, "\n<Subject 2> is the ….");
assert.equal(T.plusZones("integrated_multimodal_description:\noverall_soundscape: N/A").find((z) => z.title === "Add [Shot 1]").preview.text, " [Shot 1] Live-action, cinematic, a medium-wide shot frames …");
// Label lists: the "+" sits in the margin of the labels; the line goes where it belongs in number order
const ra = `retention_analysis:
<Subject 2> (appears in [Shot 1], [Shot 2]): fully_preserved -
<Subject 3> (appears in [Shot 1], [Shot 2]): fully_preserved -

detailed_description:
[Shot 1] <Subject 1> waves. <Subject 2> nods.
[Shot 2] At 00:02.000, the shot cuts to <Subject 3>.`;
const raZ = T.plusZones(ra).find((z) => z.gutter && /line for/.test(z.title));
assert.equal(raZ.title, "Add the retention line for <Subject 1>");
assert.ok(raZ.hits.some(([a, b]) => ra.slice(a, b) === "<Subject 2>") && raZ.hits.some(([a, b]) => ra.slice(a, b) === "<Subject 3>"), "hovering the labels shows the +");
assert.ok(apply(ra, raZ.edit).startsWith("retention_analysis:\n<Subject 1> (appears in [Shot 1]): fully_preserved - \n<Subject 2>"), "in number order");
const ra4 = apply(ra, raZ.edit);
assert.ok(apply(ra4, T.plusZones(ra4).find((z) => z.gutter && /line for/.test(z.title)).edit).includes("fully_preserved -\n<Subject 4> (appears in [Shot 1]): fully_preserved - "), "then the next number, at the end");
// an empty section: a lone "+" on the section name and the row below
const es = "subject_definitions:\n\nretention_analysis:\n\ndetailed_description:\n[Shot 1] A wide shot. <Subject 1> waves.";
const esZ = T.plusZones(es, { chars: [chars[0]], refs }).filter((z) => z.gutter && /line for/.test(z.title));
assert.deepEqual(esZ.map((z) => [z.title, z.wide]), [["Add the definition line for <Subject 1>", true], ["Add the retention line for <Subject 1>", true]]);
assert.ok(apply(es, esZ[0].edit).startsWith("subject_definitions:\n<Subject 1> is the young woman in <Picture 1>, with long dark hair.\n"));
assert.ok(apply(es, esZ[1].edit).includes("retention_analysis:\n<Subject 1> (appears in [Shot 1]): fully_preserved - the young woman's identity and long dark hair are retained.\n"));
// an empty retention note: the official sentence, from the character or from the definition line
const nt = "subject_definitions:\n<Subject 1> is the fluffy white Samoyed in <Picture 2>, with thick white fur and a curved tail.\nretention_analysis:\n<Subject 1> (appears in [Shot 1]): fully_preserved - \n";
assert.ok(apply(nt, T.plusZones(nt).find((z) => z.title === "Add the retention note for <Subject 1>").edit)
    .includes("fully_preserved - the fluffy white Samoyed's identity, thick white fur, and curved tail are retained.\n"));
// the problem "Define this subject" has a fix: the definition line, in its place
const df = "subject_definitions:\n<Subject 2> is the cat.\ndetailed_description:\n[Shot 1] <Subject 1> waves.";
const dfx = T.diagnose(df, { chars: [chars[0]] }).find((d) => d.fix?.edit);
assert.equal(dfx.fix.label, "Add the definition line");
assert.ok(apply(df, dfx.fix.edit).startsWith("subject_definitions:\n<Subject 1> is the young woman in <Picture 1>, with long dark hair.\n<Subject 2> is the cat."));
// an empty prompt: a lone "+" for the sections (what Sections auto writes)
assert.equal(T.plusZones("", { skeleton: "summary:\n…" })[0].title, "Add the sections");
// The shot list (the user's screenshot): every [Shot N] label has a "+" in the margin that adds a shot right after it
const sh = `retention_analysis:
<Subject 3> (appears in [Shot 1], [Shot 2], [Shot 3]): fully_preserved -

detailed_description:
[Shot 1] A medium shot establishes <Subject 1>. <Subject 3> (S1) says, <d>[English] Hey!</d> She closes her lips.
[Shot 2] At 00:03.000, the shot cuts to a close-up of <Subject 4> (S2). <Subject 4> (S2) says, <d>[English] Sorry.</d>
[Shot 3] At 00:05.000, the shot cuts to a close-up of <Subject 3> (S1). She smiles.

overall_soundscape:
N/A`;
const shZ = T.plusZones(sh, { duration: 7 }).filter((z) => z.gutter && /after this shot/.test(z.title));
assert.deepEqual(shZ.map((z) => z.title), ["Add [Shot 2] after this shot", "Add [Shot 3] after this shot", "Add [Shot 4] after this shot"], "one + per shot label");
assert.deepEqual(shZ.map((z) => sh.slice(...z.hits[0])), ["[Shot 1]", "[Shot 2]", "[Shot 3]"]);
// the last shot: a new last shot, halfway to the video end
const sh4 = apply(sh, shZ[2].edit);
assert.ok(sh4.includes("She smiles.\n[Shot 4] At 00:06.000, the shot cuts to a close-up of …\n\noverall_soundscape:"), sh4);
// between shots: the new shot is a close-up of the other speaker; later shots and their mentions move up
const shIn = apply(sh, shZ[0].edit);
assert.ok(shIn.includes("She closes her lips.\n[Shot 2] At 00:01.500, the shot cuts to a close-up of <Subject 4> (S2) …\n[Shot 3] At 00:03.000"), shIn); // the label comes from the text when there is no character
assert.ok(shIn.includes("(appears in [Shot 1], [Shot 3], [Shot 4])"), "mentions move up");
// no second "+" at the end of the same shot text
assert.ok(!T.plusZones(sh, { duration: 7 }).some((z) => !z.gutter && /after this shot/.test(z.title)));
// Speaker IDs on subjects. The guide's example (shortened) puts the ID on every mention of the subject who
// speaks in that shot; the README prompt only in the sentence where it speaks. Both are official, so only
// the speaking sentence asks for it; a subject that does not speak in the shot has none.
const off = `detailed_description:
[Shot 1] A medium shot establishes <Subject 1>, the coffee shop. <Subject 3> (S1), the young woman, sits on the sofa. <Subject 4>, the young man, enters with <Subject 2>, the Samoyed. <Subject 3> (S1) jerks her hand back and, using the voice timbre referenced from <Audio 1>, exclaims with light annoyance, <d>[English] Hey!</d> She closes her lips while <Subject 4> pulls the dog back.
[Shot 2] At 00:03.000, the shot cuts to a close-up of <Subject 4> (S2), the young man from Shot 1, sitting beside <Subject 3> and holding <Subject 2>. <Subject 4> (S2) says in a casual young male voice, <d>[English] Sorry.</d> He closes his mouth.
[Shot 3] At 00:05.000, the shot cuts to a close-up of <Subject 3> (S1), the woman from Shot 1. <Subject 3> (S1) replies, <d>[English] Fine.</d> She smiles.`;
assert.deepEqual(T.speakerLabels(off), [], "the official pattern has nothing to fix");
assert.deepEqual(T.speakerLabels(off.replace("close-up of <Subject 3> (S1), the woman", "close-up of <Subject 3>, the woman")), [], "the README form: no ID outside the speaking sentence");
const miss = off.replace("<Subject 3> (S1) replies", "<Subject 3> replies").replace("beside <Subject 3> and", "beside <Subject 3> (S1) and");
assert.deepEqual(T.speakerLabels(miss).map((f) => `${f.kind} ${f.fixed}`), ["remove <Subject 3>", "add <Subject 3> (S1)"]);
const mDiag = T.diagnose(miss).filter((d) => /speaker ID/.test(d.msg) && d.sev === "info");
assert.deepEqual(mDiag.map((d) => d.msg), ["Remove the speaker ID, because <Subject 3> does not speak in this shot.", "Add the speaker ID (S1), because <Subject 3> speaks in this shot."]);
for (const d of mDiag) checkMessage(d.msg, `problem "${d.msg}"`);
// Sections auto puts the IDs where the official example has them
assert.ok(T.autoRef(miss, { refs: [], chars: [], roles: {} }).includes(off.split("\n").slice(1).join("\n")), "Sections auto restores the pattern");
// the "Who" choice after a cut: the label, its speaker ID, then the reminder
const who = T.choicesFor({ kind: "subject", start: off.length + 60, end: off.length + 61, value: "…" },
    { refs: [], text: off + "\n[Shot 4] At 00:06.000, the shot cuts to a close-up of …", chars: [], roles: {} });
assert.equal(who.items.find((i) => i.label.startsWith("<Subject 4>")).insert, "<Subject 4> (S2), the young man from Shot 1, ");
// "in" in a definition line: the slot for a wired picture or video (the official example uses both)
const dIn = "subject_definitions:\n<Subject 1> is the coffee-shop environment in <Picture 1>, featuring a brick wall.\n<Subject 3> is the young blonde woman in ";
const dInE = sug(dIn, { refs });
assert.ok(dInE.list && dInE.start === dIn.length && ins(dInE).includes("<Picture 1>"), 'typing "in " offers the pictures; nothing is written');
assert.equal(sug(dIn + "a red", { refs }), null, 'typing words: the list is gone ("in a red coat")');
assert.deepEqual(ins(sug(dIn + "<V", { refs })), ["<Video 1>"], "typing filters");
const dIn2 = dIn + "…";
const inSlot = T.selectedPlace(dIn2, dIn2.length - 1, dIn2.length, true);
assert.equal(inSlot.kind, "ref");
const shownIn = T.choicesFor(inSlot, { refs, text: dIn2, chars, roles: {} });
assert.equal(shownIn.title, "Shown in");
assert.deepEqual(shownIn.items.map((i) => i.insert), ["<Picture 1>", "<Picture 2>", "<Video 1>"], "pictures and videos, not audio");
assert.ok(shownIn.items[0].detail.includes("used by <Subject 1>"), "shows which subject already uses it");
checkItems(shownIn.items, "Shown in", 1);
assert.ok(!sug("[Shot 1] The man in ", { refs: [] }), "in a shot, nothing to offer: nothing");
assert.equal(sug(dIn, { refs: [] }), null, "nothing wired: no list");
// clicking <Picture 1> in a definition line offers videos too
assert.equal(T.choicesFor(T.placeAt(dIn, dIn.indexOf("<Picture 1>") + 2), { refs, text: dIn, chars, roles: {} }).title, "Shown in");
// official list forms
const pl = "subject_definitions:\n<Subject 2> is the fluffy white Samoyed in <Picture 2>, with thick white fur.\n";
const plz = T.plusZones(pl, { refs: [2, 3, 4].map((n) => ({ kind: "Picture", n, tag: `<Picture ${n}>` })) }).find((z) => z.title === "Add <Picture 3>");
assert.ok(apply(pl, plz.edit).includes("in <Picture 2> and <Picture 3>, with"));
const pl3 = apply(pl, plz.edit);
assert.ok(apply(pl3, T.plusZones(pl3, { refs: [2, 3, 4].map((n) => ({ kind: "Picture", n, tag: `<Picture ${n}>` })) }).find((z) => z.title === "Add <Picture 4>").edit)
    .includes("in <Picture 2>, <Picture 3>, and <Picture 4>, with thick"), "official: A, B, and C");
const spk = "[Shot 1] <Subject 1> (S1) says, <d>[English] Hi.</d> <Subject 2> (S2) says, <d>[English] Yo.</d>";
assert.ok(apply(spk, T.plusZones(spk).find((z) => z.title === "Add (S2) speaking at the same time").edit).includes("(S1,S2) says, <d>[English] Hi."));
const tk = "summary:\n[reference generation] x\nretention_analysis:\n<Audio 1>: fully_copy - \n";
assert.ok(apply(tk, T.plusZones(tk).find((z) => z.title === "Add the task type audio reuse").edit).includes("[reference generation + audio reuse]"));
assert.ok(!T.plusZones("summary:\n[reference generation] x\n").some((z) => z.title.startsWith("Add the task type")), "no guess without a reason");
console.log(`checked ${zones.length + sz.length} "+" predictions`);

// R18: a definition binds its reference with "in" (follow it closely) or "from" (follow the description)
const bindHint = (t) => T.diagnose(t).filter((d) => /"in"|"from"/.test(d.msg));
const fr = "subject_definitions:\n<Subject 1> is the forest environment from <Picture 1>, featuring tall pines.\n";
assert.equal(bindHint(fr).length, 0, "from is a choice, not a mistake");
const frKept = fr + "retention_analysis:\n<Subject 1> (appears in [Shot 1]): fully_preserved - kept.\n";
const fk = bindHint(frKept)[0];
assert.ok(fk && fk.sev === "info" && frKept.slice(fk.start, fk.end) === "from" && fk.fix.insert === "in", "from on a fully kept subject: soft hint");
assert.equal(bindHint(frKept.replace("fully_preserved", "weak_reference")).length, 0);
const tf = "subject_definitions:\n<Subject 1> is the dog taken from <Picture 1>.\n<Subject 2> is the cat based on <Picture 2>.\n";
const tfd = bindHint(tf);
assert.ok(tfd.length === 2 && tfd[0].sev === "warning" && tfd[0].fix.insert === "from" && tfd[1].fix.insert === "in", "odd words: warning");
const ok1 = "subject_definitions:\n<Subject 1> is the woman whose appearance comes from <Picture 1> and whose walking motion comes from <Video 1>.\n";
assert.equal(bindHint(ok1).length, 0, "official multi-source form is fine");
assert.equal(bindHint("subject_definitions:\n<Subject 1> is the dog in <Picture 1>.\n").length, 0);
const pic1 = { refs: [{ kind: "Picture", n: 1, tag: "<Picture 1>" }] };
for (const w of ["in", "from", "comes from"]) {
    const cf = `subject_definitions:\n<Subject 1> is the woman ${w === "comes from" ? "whose appearance " : ""}${w} `;
    assert.ok(ins(sug(cf, pic1) || { rows: [] }).includes("<Picture 1>"), `"${w}" offers the references`);
}
const bt = "<Subject 1> is the dog in a red coat from <Picture 1>.";
const btok = T.placeAt(bt, bt.indexOf("from") + 1);
assert.ok(btok?.kind === "bind" && btok.value === "from" && bt.slice(btok.start, btok.end) === "from");
assert.notEqual(T.placeAt(bt, bt.indexOf(" in ") + 2)?.kind, "bind", "an 'in' that is not before the reference");
const bm = T.choicesFor(btok, { refs: [], text: bt, chars: [], roles: {} });
assert.ok(bm.title.includes("<Picture 1>") && bm.items.map((i) => i.insert).join() === "in,from");
assert.notEqual(T.placeAt(ok1, ok1.indexOf("from") + 1)?.kind, "bind", "comes from is not switched");
const au = T.autoRef(fr, { refs: [], chars: [{ subject: 1, desc: "forest", picture: "<Picture 1>", traits: "tall pines", kind: "place" }] });
assert.ok(!au.includes("forest environment in <Picture 1>"), "Sections auto keeps from");
assert.ok(au.includes("forest environment from <Picture 1>") && au.includes("): partially_preserved - "), "new retention line agrees with from");
assert.equal(bindHint(au).length, 0, "Sections auto output has no binding hint");
assert.equal(T.defInfo("<Subject 1> is the dog from <Picture 1>.").desc, "dog");
const cf2 = "<Subject 1> is the woman whose appearance comes from <Picture 1> and whose walking motion comes from …";
assert.equal(T.selectedPlace(cf2, cf2.length - 1, cf2.length)?.kind, "ref");
assert.equal(T.defInfo("<Subject 1> is the woman whose appearance comes from <Picture 1> and whose walking motion comes from <Video 1>.").desc, "woman");

// R19: "the camera " opens the moves; the looser camera phrases of the official README prompts are clickable
const camCtx = { refs: [], chars: [], roles: {} };
const cs = "[Shot 1] Live-action, cinematic, a medium shot frames a baker. The camera ";
const csl = sug(cs);
assert.ok(csl?.list && csl.rows.some((r) => r.label === "Push In"), '"The camera " offers the moves');
assert.deepEqual(ins(sug(cs + "pa")), ["pans left", "pans right"], "typing filters the moves");
assert.ok(ins(sug(cs + "pushes in ")).every((x) => x.startsWith("pushes in with") || x.startsWith("pushes in at")), "after the move: amplitude and speed");
assert.equal(sug(cs + "pushes in"), null, "a move written in full: nothing");
assert.equal(sug(cs + "and the family"), null, "words: nothing");
const mid = "[Shot 1] A baker kneads dough as the camera ";
assert.ok(sug(mid)?.list, '"as the camera " too');
const cutTxt = "[Shot 1] x. [Shot 2] At 00:03.000, the camera ";
assert.ok(!sug(cutTxt)?.rows.some((r) => r.label === "Push In"), "not where the cut phrase goes");
assert.equal(sug("summary:\nthe camera "), null, "only in a shot");
const csDone = cs + "…";
const cslot = T.selectedPlace(csDone, csDone.length - 1, csDone.length, false);
assert.equal(cslot?.kind, "camera");
const cm = T.choicesFor(cslot, { ...camCtx, text: csDone });
checkItems(cm.items, "camera slot");
const rowsOf = (items) => items.filter((i) => !i.header);
assert.ok(cm.title === "Camera move" && rowsOf(cm.items).length === 20, "all 20 official moves");
assert.equal(rowsOf(cm.items).find((i) => i.label === "Static Shot").insert, "holds a static shot", "inserts after the typed words");
const push = rowsOf(cm.items).find((i) => i.label === "Push In").sub();
checkItems(push, "camera slot / Push In");
assert.ok(push.some((i) => i.insert === "pushes in with small amplitude at slow speed"), "move, amplitude, speed");
for (const [txt, title, curV] of [
    ["while the camera slowly pushes in.", "Push In", "the camera pushes in at slow speed"],
    ["as the camera holds on this tranquil, sunlit state", "Static Shot", null],
    ["The camera holds a perfectly static shot throughout", "Static Shot", null],
    ["the camera maintains its static position while", "Static Shot", null],
    ["The camera pans right with large amplitude at fast speed, revealing", "Pan Right", "the camera pans right with large amplitude at fast speed"]]) {
    const tk = T.placeAt(txt, txt.indexOf("camera") + 2);
    assert.equal(tk?.kind, "camera", txt);
    const menuC = T.choicesFor(tk, { ...camCtx, text: txt });
    assert.equal(menuC.title, title, txt);
    if (curV) assert.ok(menuC.items.some((i) => i.label === "● " + curV), `current: ${curV}`);
}
assert.notEqual(T.placeAt("the camera cuts to a close-up", 6)?.kind, "camera", "a cut is not a move");

// R20: the words before a subject in the official reference prompts open the "Who" list; "<" opens the tags
const wt = "summary:\n[reference generation] x\ndetailed_description:\n[Shot 1] A medium shot establishes <Subject 1>, the coffee shop. <Subject 3> (S1) says, <d>[English] Hi.</d> [Shot 2] At 00:03.000, the shot cuts to a close-up of ";
assert.ok(ins(sug(wt)).some((x) => x.startsWith("<Subject 3>")), '"a close-up of " offers the subjects');
for (const a of ["A medium shot establishes ", "the shot begins from the source <Video 1>, showing ", "a medium-wide shot frames "]) {
    const t = wt + "x. " + a;
    assert.ok(sug(t)?.list, a);
}
const sumT = "summary:\n[reference generation] The target video shows ";
const sumW = sumT + "\ndetailed_description:\n[Shot 1] <Subject 3> (S1) says, <d>[English] Hi.</d>";
assert.ok(T.tabAt(sumW, sumT.length, {})?.rows.some((r) => r.insert === "<Subject 3>"), "summary: The target video shows, no speaker ID");
const sumSlot = sumW.slice(0, sumT.length) + "…" + sumW.slice(sumT.length);
const sumMenu = T.choicesFor(T.selectedPlace(sumSlot, sumT.length, sumT.length + 1, true), { refs: [], text: sumSlot, chars: [], roles: {} });
assert.ok(sumMenu.items.some((i) => i.insert === "<Subject 3>"), "no speaker ID in the summary");
assert.equal(sug("[Shot 1] a close-up of "), null, "no subjects yet: nothing");
const ofT = wt.replace(/a close-up of $/, "the leash of ");
assert.equal(sug(ofT), null, '"of" alone opens nothing');
// "<" and the start of a tag name
for (const [typed, ok] of [["x <", true], ["x <Sub", true], ["x <Subject 1", true], ["Pic", true], ["x Aud", true], ["a<", false], ["x <Subject 1>", false], ["x </", false]])
    assert.equal(T.TAG_RE.test(typed), ok, typed);
const tagRefs = [{ kind: "Picture", n: 1, tag: "<Picture 1>", name: "cafe.png" }, { kind: "Audio", n: 1, tag: "<Audio 1>", name: "voice.wav" }];
const tagsHere = T.tagItems(wt, wt.length, { refs: tagRefs });
checkItems(tagsHere, "< menu");
const only = (q) => tagsHere.filter((i) => T.tagMatch(i, q)).map((i) => i.label);
assert.ok(only("<").length === tagsHere.length, '"<" shows everything');
assert.ok(only("<Sub").every((l) => l.startsWith("<Subject")) && only("<Sub").includes("<Subject 3> (S1)"), "subjects, with the speaker ID in a shot");
assert.equal(only("<Pic").length, 0, "in a shot with subjects: pictures are reached through their subject");
const dl = "subject_definitions:\n<Subject 1> is the man in ";
assert.ok(T.tagItems(dl, dl.length, { refs: tagRefs }).some((i) => i.label === "<Picture 1>"), "definitions: pictures");
assert.deepEqual(only("Aud"), ["<Audio 1>"]);
assert.ok(only("<sc").includes("<scenetrans>") && only("<d").includes("<d>"));
assert.equal(only("Audience").length, 0, "a word, not a tag");
const inD = "[Shot 1] <Subject 3> (S1) says, <d>[English] Hi ";
assert.ok(!T.tagItems(inD, inD.length, {}).some((i) => /Subject|<d>/.test(i.label)), "inside <d>: no subjects, no <d>");

// R21: where the next piece is fixed, Tab shows it in gray (no list)
const s2 = "detailed_description:\n[Shot 1] x.\n[Shot 2] ";
assert.equal(sug(s2, { chars: oc }), null, "the cut: no list");
assert.ok(T.nextEdit(s2, s2.length, { chars: oc }).preview.text.startsWith("At 00:01.000, the shot cuts to"), "the cut: in gray");
assert.equal(sug("[Shot 1] x <d>"), null, "<d>: no list");
assert.equal(T.nextEdit("[Shot 1] x <d>", 14).preview.text, "[English] </d>", "<d>: the language, in gray");
assert.equal(sug("[Shot 1] the camera pans|".replace("|", "") + "x"), null, "inside a word: nothing");
// "from " in a shot: the earlier shot that mentions the word first ("the captain from Shot 1"), then the others, then references
const fr2 = "detailed_description:\n[Shot 1] A dog sleeps.\n[Shot 2] At 00:02.000, a cat sits.\n[Shot 3] At 00:04.000, the dog from ";
const frRefs = [{ kind: "Picture", n: 1, tag: "<Picture 1>", name: "a.png" }, { kind: "Video", n: 1, tag: "<Video 1>", name: "b.mp4" }, { kind: "Audio", n: 1, tag: "<Audio 1>", name: "c.wav" }];
assert.deepEqual(ins(sug(fr2, { refs: frRefs })), ["Shot 1", "Shot 2", "<Audio 1>"], "no subjects defined: shots, then audio; never a picture");
// with subjects: "from Shot 1" and "from <Subject 1>"; the subject whose definition has the word first
const frS = "subject_definitions:\n<Subject 1> is the forest environment in <Picture 1>.\n<Subject 2> is the brown dog in <Picture 2>.\ndetailed_description:\n[Shot 1] The dog from ";
assert.deepEqual(ins(sug(frS, { refs: frRefs })), ["<Subject 2>", "<Subject 1>", "<Audio 1>"], "Shot 1: the subjects, the dog first");
assert.deepEqual(ins(sug(frS.replace("[Shot 1] The dog from ", "[Shot 1] <Subject 2> runs.\n[Shot 2] At 00:02.000, the dog from "), { refs: frRefs })), ["Shot 1", "<Subject 2>", "<Subject 1>", "<Audio 1>"]);
assert.deepEqual(ins(sug(frS + "<Sub", { refs: frRefs })), ["<Subject 2>", "<Subject 1>"], "typing filters");
assert.equal(sug(frS + "the hill", { refs: frRefs }), null, "words drop it");
checkItems(sug(fr2, { refs: frRefs }).rows, "from");
assert.deepEqual(ins(sug(fr2 + "S", { refs: frRefs })), ["Shot 1", "Shot 2"]);
assert.equal(sug(fr2 + "the hill", { refs: frRefs }), null, '"from the hill": words');
const beg = "detailed_description:\n[Shot 1] The shot begins from ";
assert.deepEqual(ins(sug(beg, { refs: frRefs })), ["<Picture 1>", "the source <Video 1>"], "begins from: a picture, or the source video");
assert.deepEqual(ins(sug("detailed_description:\n[Shot 1] using the voice timbre referenced from ", { refs: frRefs })), ["<Audio 1>"]);
assert.equal(sug("detailed_description:\n[Shot 1] a man from ", { refs: [] }), null, "Shot 1, nothing wired: nothing");
assert.equal(sug("detailed_description:\n[Shot 2] At 00:02.000, she says, <d>[English] I come from ", { refs: frRefs }), null, "not inside <d>");
const frDef = "subject_definitions:\n<Subject 1> is the young woman in <Picture 1>.\ndetailed_description:\n[Shot 1] <Subject 1> waves.\n[Shot 2] At 00:02.000, a cat sits.\n[Shot 3] At 00:04.000, the woman from ";
assert.deepEqual(ins(sug(frDef)), ["Shot 1", "Shot 2", "<Subject 1>"], "the word in a subject's definition: the shot with that subject first, then the subject");
// "in " in a shot or the summary: a place subject, and in a shot the pictures and videos
const inT = "subject_definitions:\n<Subject 1> is the coffee-shop environment in <Picture 1>, featuring a brick wall.\n<Subject 3> is the young woman in <Picture 2>.\nsummary:\n[reference generation] The target video shows <Subject 3> eating a cookie in ";
assert.deepEqual(ins(sug(inT, { refs: frRefs })), ["<Subject 1>", "<Subject 3>"], "summary: the subjects, the place first");
assert.deepEqual(ins(sug(inT.replace(/summary:[\s\S]*$/, "detailed_description:\n[Shot 1] <Subject 3> sits in "), { refs: frRefs })), ["<Subject 1>", "<Subject 3>"], "a shot: the subjects, never the picture");
// the frame anchors (ref guide 5.3): pictures
assert.deepEqual(ins(sug(inT.replace(/summary:[\s\S]*$/, "detailed_description:\n[Shot 1] The shot ends on "), { refs: frRefs })), ["<Picture 1>"]);
assert.deepEqual(ins(sug(inT.replace(/summary:[\s\S]*$/, "detailed_description:\n[Shot 1] the shot's keyframe corresponds to "), { refs: frRefs })), ["<Picture 1>"]);
// base mode (no subjects): "the young woman shown in <Picture 1>"
assert.deepEqual(ins(sug("integrated_multimodal_description: [Shot 1] Live-action, the young woman shown in ", { refs: frRefs })), ["<Picture 1>"]);
assert.equal(sug(inT.replace(/summary:[\s\S]*$/, "detailed_description:\n[Shot 1] <Subject 3> sits in her"), { refs: frRefs }), null);
// the speaker ID in the "Who" list: only where that subject speaks, or on the cut sentence before any speech
const wsp = "detailed_description:\n[Shot 1] <Subject 1> (S1) says, <d>[English] Hi.</d>\n[Shot 2] At 00:02.000, the shot cuts to a close-up of <Subject 2>. She looks at ";
const whoSp = T.choicesFor({ kind: "subject", start: wsp.length, end: wsp.length, value: "…" }, { refs: [], text: wsp, chars: [], roles: {} });
assert.ok(whoSp.items.some((i) => i.insert.startsWith("<Subject 1>") && !i.insert.includes("(S1)")), "Subject 1 does not speak in Shot 2: no (S1)");
const wsp2 = wsp + "<Subject 1>, who smiles. <Subject 1> (S1) says, <d>[English] Bye.</d>";
const whoSp2 = T.choicesFor({ kind: "subject", start: wsp.length, end: wsp.length, value: "…" }, { refs: [], text: wsp2, chars: [], roles: {} });
assert.ok(whoSp2.items.some((i) => i.insert.startsWith("<Subject 1> (S1)")), "Subject 1 speaks in Shot 2: (S1)");

// "in" and "from" in a shot: one list, as in the definitions ("the dog in Shot 1" / "the dog from Shot 1")
const io = "subject_definitions:\n<Subject 1> is the forest environment in <Picture 1>.\n<Subject 2> is the brown dog in <Picture 2>.\ndetailed_description:\n[Shot 1] A wide shot of <Subject 1>.\n[Shot 2] At 00:02.000, <Subject 2> sleeps.\n[Shot 3] At 00:04.000, the dog ";
const ioIn = ins(sug(io + "in ", { refs: [] })), ioFrom = ins(sug(io + "from ", { refs: [] }));
assert.deepEqual(ioIn, ["Shot 2", "Shot 1", "<Subject 2>", "<Subject 1>"], "in: the shot with the dog, the dog, then the place");
assert.deepEqual(ioFrom, ioIn, '"in" and "from" offer the same list');
// @ in an empty prompt: the task types first, each writes its whole prompt (every section of that task)
const tRefs = [{ kind: "Picture", n: 1, tag: "<Picture 1>", name: "a.png" }, { kind: "Picture", n: 2, tag: "<Picture 2>", name: "b.png" }];
const tm = (refMode, text = "@", plain = "") => T.atMenu({ refs: tRefs, text, before: "", plain, chars: [], duration: null, roles: {}, refMode, problems: [] });
const tBase = tm(false).suggested, tRef = tm(true).suggested;
assert.deepEqual(tBase.slice(0, 5).map((x) => x.label), ["Text only (T2VA)", "First frame (I2VA)", "First and last frame (FL2VA)", "Last frame (L2VA)", "Reference mode"]);
assert.equal(tRef[0].label, "Reference mode", "the task the wiring points to comes first");
const fl = tBase.find((x) => x.label.startsWith("First and last")).insert;
for (const sec of ["How the reference pictures align", "integrated_multimodal_description:", "overall_soundscape:", "non_diegetic_music:"]) assert.ok(fl.includes(sec), `FL2VA writes ${sec}`);
for (const sec of ["subject_definitions:", "summary:", "retention_analysis:", "detailed_description:", "overall_soundscape:", "non_diegetic_music:"]) assert.ok(tRef[0].insert.includes(sec), `reference mode writes ${sec}`);
assert.ok(!tm(false, "[Shot 1] x @", "[Shot 1] x ").suggested.some((x) => /T2VA/.test(x.label)), "not once the prompt has text");
const kfFull = tm(false, "[Shot 1] x @", "[Shot 1] x ").root.find((x) => x.label === "First and last frame").sub()[1].insert;
assert.ok(!kfFull.includes("overall_soundscape"), "with text: the frame line only, as before");
// the frame line names [Shot 1] ("(from [Shot 1])"): a mention, not a shot, so the description's [Shot 1] is fine
const i2 = "For the target video, at 0.00 seconds into the target video, <Picture 1> (from [Shot 1]) is fully referenced.\n\nintegrated_multimodal_description: [Shot 1] Live-action, cinematic, a close-up frames a cup.\n\noverall_soundscape:\n\nnon_diegetic_music: N/A";
assert.ok(!T.diagnose(i2, { refs: [{ kind: "Picture", n: 1, tag: "<Picture 1>", note: "first frame" }], chars: [] }).some((d) => /shot number/.test(d.msg)), "no shot-number warning after an I2VA line");
// a shot size changes its article with it
const szAt = i2.indexOf("close-up");
const szM = T.choicesFor({ kind: "size", start: szAt, end: szAt + 8, value: "close-up" }, { refs: [], text: i2, chars: [], roles: {} });
assert.deepEqual(szM.items.find((x) => /^extreme/.test(x.label)).edit, { start: szAt - 2, end: szAt + 8, text: "an extreme close-up" });
assert.equal(szM.items.find((x) => /medium shot/.test(x.label)).edit.text, "a medium shot");
// adding shots works the same in every task type
const bT2 = "integrated_multimodal_description: [Shot 1] Live-action, cinematic, a close-up frames a cup.\n\noverall_soundscape:\n\nnon_diegetic_music: N/A";
const bI2 = "For the target video, at 0.00 seconds into the target video, <Picture 1> (from [Shot 1]) is fully referenced.\n\n" + bT2;
const bFL = "How the reference pictures align with the target video — Picture 1 (from Shot 1) aligns with the 0.00-second mark of the target video; Picture 2 (from Shot 1) aligns with the 8.00-second mark of the target video.\n\n" + bT2;
const bL2 = "How the reference pictures align with the target video — <Picture 1> (from [Shot 1]) aligns with the 6.00-second mark of the target video.\n\n" + bT2;
for (const [nm, t] of [["T2VA", bT2], ["I2VA", bI2], ["FL2VA", bFL], ["L2VA", bL2]]) {
    assert.deepEqual(T.bodyShots(t).map((x) => x.n), [1], `${nm}: one shot (the frame line only names it)`);
    const zs = T.plusZones(t, { refs: [], chars: [] }).filter((z) => /Add \[Shot 2\]/.test(z.title));
    assert.equal(zs.length, 1, `${nm}: one "+" for the next shot`);
    assert.ok(t.slice(zs[0].start).startsWith("[Shot 1] Live-action"), `${nm}: on the description's [Shot 1]`);
    const after = zs[0].edit.text ?? "", whole = t.slice(0, zs[0].edit.start) + after + t.slice(zs[0].edit.end);
    assert.ok(/a cup\. \[Shot 2\] At /.test(T.attachEditor ? whole.replace(/[\u0001\u0002]/g, "") : whole), `${nm}: base mode writes the next shot in the same paragraph`);
    if (nm === "FL2VA") assert.ok(whole.includes("Picture 2 (from Shot 2) aligns with the 8.00") && whole.includes("Picture 1 (from Shot 1)"), "FL2VA: the last frame moves to the new last shot");
    if (nm === "L2VA") assert.ok(whole.includes("<Picture 1> (from [Shot 2]) aligns with the 6.00"), "L2VA: the last frame moves to the new last shot");
    if (nm === "I2VA") assert.ok(whole.includes("<Picture 1> (from [Shot 1]) is fully referenced"), "I2VA: the first frame stays in Shot 1");
}
// ---- one model for every task type: the same feature reads each task type's own official forms
const wiredFor = { T2VA: [], I2VA: [{ kind: "Picture", n: 1, tag: "<Picture 1>", name: "p1", note: "first frame" }],
    FL2VA: [{ kind: "Picture", n: 1, tag: "<Picture 1>", name: "p1", note: "first frame" }, { kind: "Picture", n: 2, tag: "<Picture 2>", name: "p2", note: "last frame" }],
    L2VA: [{ kind: "Picture", n: 1, tag: "<Picture 1>", name: "p1", note: "last frame" }] };
for (const [k, wr] of Object.entries(wiredFor)) {
    const sk = T.autoBase("", { refs: wr, chars: [], duration: 6, mode: k });
    assert.equal(T.modeOf(sk), k, `${k}: the skeleton reads back as ${k}`);
    // Shot 1 opens as the official example of the task type does
    const at = sk.indexOf("description: [Shot 1]") + "description: [Shot 1]".length; // not the frame line's "(from [Shot 1])"
    const open = strip(T.nextAt(sk, at, { duration: 6 }).text);
    const want = { T2VA: "a medium-wide shot frames", I2VA: "shown in <Picture 1>", FL2VA: "begins in the position and framing established by Picture 1", L2VA: "a close shot begins with" }[k];
    assert.ok(open.includes(want), `${k} opening: ${open}`);
    // the last shot of a last-frame task lands on the last frame, before the "+" offers another shot
    const done = sk.replace("[Shot 1] ", "[Shot 1] A cyclist rides. ").replace("A cyclist rides. ", "A cyclist rides.");
    const end = done.indexOf("A cyclist rides.") + "A cyclist rides.".length;
    const land = T.nextAt(done, end, { duration: 6 });
    if (k === "FL2VA") assert.ok(strip(land.text).includes("established by Picture 2 at the end of the shot"), strip(land.text));
    else if (k === "L2VA") assert.ok(strip(land.text).startsWith(" Toward the end,") && strip(land.text).includes("established by <Picture 1>"), strip(land.text));
    else assert.match(land.title, /^Add \[Shot 2\] after this shot$/);
    // a picture in the shots is written as the task type writes it: FL2VA "Picture 1", the others "<Picture 1>"
    if (wr.length) assert.equal(T.refItem(wr[0], k).insert, k === "FL2VA" ? "Picture 1" : "<Picture 1>");
    // FL2VA prefers one shot (base guide 3.2): a second shot gets an info, the other task types none
    const two = done.replace("A cyclist rides.", "A cyclist rides. [Shot 2] At 00:03.000, the camera cuts to a close-up of the bell.");
    const single = T.diagnose(two, { refs: wr }).filter((d) => /single shot/.test(d.msg));
    assert.equal(single.length, k === "FL2VA" ? 1 : 0, `${k}: single-shot info`);
    for (const d of single) checkMessage(d.msg, `problem "${d.msg}"`);
    // the cut phrase the base guide uses comes first in the click menu
    const cutTok = T.placeAt(two, two.indexOf("the camera cuts to") + 4);
    assert.equal(T.choicesFor(cutTok, { refs: wr, text: two, chars: [], roles: {} }).items[0].insert, "the camera cuts to");
}
// the empty prompt offers every task type, all of them from the same model
const allTasks = T.atMenu({ refs: [], text: "@", plain: "", before: "", chars: [], duration: 6, roles: {}, problems: [] }).suggested.slice(0, 5).map((i) => i.label);
assert.deepEqual(allTasks, Object.values(T.MODES).map((m) => m.label).sort((a, b) => (b === "Text only (T2VA)") - (a === "Text only (T2VA)")));
// overall_soundscape (base guide 4.6): N/A only for complete silence; no dialogue repeated there
const snd = T.diagnose("integrated_multimodal_description: [Shot 1] x.\n\noverall_soundscape: N/A\n\nnon_diegetic_music: N/A").filter((d) => /N\/A/.test(d.msg));
assert.equal(snd.length, 1, "soundscape N/A");
const sndD = T.diagnose("integrated_multimodal_description: [Shot 1] x.\n\noverall_soundscape: Rain. <d>[English] Hi.</d>\n\nnon_diegetic_music: N/A").filter((d) => /soundscape/.test(d.msg));
assert.equal(sndD.length, 1, "dialogue in the soundscape");
for (const d of [...snd, ...sndD]) checkMessage(d.msg, `problem "${d.msg}"`);
// "sings" is one of the speech verbs (base guide 4.4: speak or sing)
const sung = "[Shot 1] A singer (S1) sings: <d>[English] La la.</d>";
assert.equal(T.placeAt(sung, sung.indexOf("sings") + 2)?.kind, "verb");

// One line in WORDS is the whole of a word: the text finds it, a click offers it, the @ menu lists it.
const atRoot = T.atMenu({ refs, text, before: "", chars, duration: 5.17, roles: {} }).root;
const atLeaves = (items, d = 0) => items.flatMap((i) => (i.header ? [] : i.sub && d < 4 ? atLeaves(i.sub(), d + 1) : [i]));
const atAll = atLeaves(atRoot).map((i) => strip(i.insert ?? "") + " " + i.label);
for (const [name, place, line] of [["size", "size", (w) => `[Shot 1] A ${w} of a cup.`], ["cut", "cut", (w) => `[Shot 1] x. [Shot 2] At 00:01.000, ${w} a cup.`],
    ["style", "style", (w) => `[Shot 1] ${w}, a cup.`], ["verb", "verb", (w) => `[Shot 1] A man (S1) ${w}: <d>[English] Hi.</d>`]]) {
    for (const [w] of T.WORDS[name].list) {
        const t = line(w), p = T.placeAt(t, t.indexOf(w) + 1);
        assert.equal(p?.kind, place, `${name} "${w}": found in the text`);
        assert.ok(T.choicesFor(p, { refs: [], text: t, chars: [], roles: {} }).items.some((i) => i.label === "● " + w || i.label === "● " + w.toLowerCase()), `${name} "${w}": offered on click, marked current`);
        if (name !== "verb") assert.ok(atAll.some((s) => s.toLowerCase().includes(w.toLowerCase())), `${name} "${w}": in the @ menu`);
    }
}
for (const [, phrase] of T.WORDS.camera.list) assert.ok(atAll.some((s) => s.includes(phrase)), `camera "${phrase}": in the @ menu`);
assert.ok(T.PLACES.every((p) => p.find || p.after || p.start), "every place is reached somehow");

if (problems.length) { console.log(problems.join("\n")); process.exit(1); }
// Tab is the one key: nothing in the code opens a list or a gray text while typing
const SRC = (await import("node:fs")).readFileSync(new URL("../web/h3_prompt_builder.js", import.meta.url), "utf8");
assert.ok(!/typedAt|typedNext|triggerInline|showNext|__h3ghostZone|altKey && !e\.ctrlKey && !e\.metaKey && \(e\.key === "\\\\"/.test(SRC), "no typing suggestions, no Alt shortcut, Tab never shows gray text");
const tabFn = SRC.slice(SRC.indexOf("function tab(el, node)"), SRC.indexOf("// Shift+Tab"));
assert.ok(!/return (?:false|jumpPlaceholder)/.test(tabFn) && (tabFn.match(/Menu\.open\(el, node, "at"/g) || []).length === 3, "Tab always opens the one cue menu");
assert.deepEqual(ins(sug("detailed_description:\n[Shot 1] <Subject 1> waves as the camera pa")), ["pans left", "pans right"], "Tab after a partly typed move: the moves that fit");
assert.ok(ins(sug("detailed_description:\n[Shot 1] <Subject 1> waves as the camera ")).length > 5, "Tab after \"the camera \": every move");
assert.equal(sc("[Shot 1]"), "[Shot 1] Live-action, cinematic, a medium-wide shot frames …", "Tab after [Shot 1]: the opening");
console.log("All menu rules pass.");
