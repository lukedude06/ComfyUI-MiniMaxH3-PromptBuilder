// MiniMax H3 prompt helpers (frontend).
//
// MiniMax H3 References (helper): shows which wired input is <Picture N> / <Video N> / <Audio N>.
// MiniMax H3 Prompt (@): a text box that helps write the official prompt format.
//
// Numbering matches ComfyUI's MiniMaxH3ReferenceToVideo (comfy_extras/nodes_minimax_h3.py):
//   Picture: connected ref_image_* in order; Video: connected ref_video_* in order;
//   Audio: each video's paired ref_video_audio_N right before its video, then ref_audio_*.
// Every word and form comes from the official sources (huggingface.co/MiniMaxAI/MiniMax-H3/tree/main/docs):
// VIDEO_PROMPT_WRITING_GUIDE_base_en.md (T2VA/I2VA/FL2VA/L2VA) and _ref_en.md (Ref2VA), the README prompts
// and the style skills in the repository.
//
// What this file is: a few tables, one menu, and the triggers that open the menu.
//    1. SETUP
//    2. OFFICIAL WORDS    WORDS: every word a menu offers, one line each
//    3. OFFICIAL FORMS    the task types (MODES) and how each official line is written
//    4. READING THE TEXT  the text read once: sections, shots, subjects, speakers
//    5. WHOLE PROMPTS     Sections auto
//    6. NEXT              table: what comes next in the official order (the "+", Tab, @)
//    7. GROW              table: lists that get one more item (the "+")
//    8. PLACES            table: the parts of a prompt that have choices (click, Tab, selected value)
//    9. THE @ CATALOGUE   the @ menu's categories, built from WORDS
//   10. PROBLEMS          the squiggles and their fixes
//   11. THE MENU          one widget for every list: looks, keys, how a row is taken
//   12. TRIGGERS          what opens what: @, click, selection, hover, Tab, Ctrl+.
//   13. EDITOR LOOK       colors, squiggles, gray text
//   14. GRAPH             wired references, rewiring, the References node
//
// How to add:
//   a word to a list (a camera move, a shot size, a cut, a style …)  -> one line in WORDS
//   a new place with choices                                        -> one entry in PLACES
//   a new step of the official order                                -> one rule in NEXT
//   a new list that grows with "+"                                  -> one entry in GROW
//   a new @ category                                                -> one row in atMenu's root
// The menu and the triggers do not change for any of these.

// ================================================================ 1. SETUP
import { app } from "../../scripts/app.js";
import { api } from "../../scripts/api.js";

const PROMPT_NODE = "MiniMaxH3Prompt";
const REFS_NODE = "MiniMaxH3References";
const H3_REF_NODE = "MiniMaxH3ReferenceToVideo";
const H3_KEY_NODE = "MiniMaxH3ImageToVideo";
// Dialogue languages the model card lists as stably supported.
const LANGS = ["English", "Chinese", "Arabic", "French", "German", "Italian", "Japanese", "Korean", "Portuguese", "Russian", "Spanish"];
const CARET = "\u0001"; // caret (or selection start) after inserting
const SEL_END = "\u0002"; // selection end: the selected text is a placeholder you type over
const LANG_KEY = "h3prompt.lastLanguage";
const FPS = 24;

// ================================================================ 2. OFFICIAL WORDS
// Every word a menu offers, one line each: [the words as written, a short hint]. Most used first.
// Sources: the base and reference prompt-writing guides on Hugging Face, the README prompts and the style
// skills in the repository. No other words are offered.
//
// To add a word: add its line to the list. The click menu, the list while typing, the @ menu and the
// pattern that finds the word in the text all read the list, so nothing else changes.
const PH_ = "…";
const PH_SEL = `${CARET}…${SEL_END}`; // a selected "…" to type over
const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const alt = (xs) => [...xs].sort((a, b) => b.length - a.length).map(reEsc).join("|"); // longest first

const WORDS = {
    // the only shot sizes the official examples use (both guides, all examples)
    size: { title: "Shot size", icon: "\u{1F4F7}", list: [
        ["close-up", "A face or an object"],
        ["medium-wide shot", "Full figures in the place"],
        ["medium shot", "From the waist up"],
        ["close shot", "Close, with some of the place"],
        ["extreme close-up", "Very close: a detail"],
    ] },
    // base guide 4.2: the five ordinary cuts; cross-dissolve, fade and wipe only when asked for
    cut: { title: "Cut", icon: "✂", list: [
        ["the camera cuts to"],
        ["the shot cuts to"],
        ["the shot transitions to"],
        ["the shot changes to"],
        ["the shot switches to"],
        ["the shot cross-dissolves to"],
        ["the shot fades to"],
        ["the shot wipes to"],
    ] },
    style: { title: "Style", icon: "\u{1F3A8}", list: [
        ["Live-action"],
        ["Cinematic"],
        ["3D CG"],
        ["2D-animated"],
        ["Claymation"],
        ["Watercolor"],
        ["Vintage film"],
    ] },
    // base guide 4.4: a line is spoken or sung
    verb: { title: "How it is said", icon: "\u{1F4AC}", list: [
        ["says", "A spoken line"],
        ["exclaims", "A sudden or strong line"],
        ["replies", "An answer to the line before"],
        ["sings", "A sung line"],
    ] },
    groupVerb: { title: "How it is said", icon: "\u{1F4AC}", list: [
        ["speak together", "(S1,S2): two or more speakers"],
        ["sing together", "(S1,S2): two or more singers"],
        ["shout together", "(S1,S2): two or more speakers"],
    ] },
    // ref guide: retention markers of a subject, picture or video ...
    marker: { title: "Marker", icon: "✓", list: [
        ["fully_preserved", "role fully kept"],
        ["partially_preserved", "some traits changed or partly kept"],
        ["attribute_transfer", "traits moved to another subject"],
        ["weak_reference", "only broad style/category/mood"],
    ] },
    // ... and of an audio
    audioMarker: { title: "Marker", icon: "✓", list: [
        ["fully_copy", "whole source audio is the final track"],
        ["partially_copy", "part of the timeline / some layers copied"],
        ["reference", "only timbre, rhythm, style or content"],
        ["weak_reference", "only broad category or mood"],
    ] },
    // ref guide: the task types of the summary, in the order they are written there
    task: { title: "Task types", icon: "\u{1F3F7}", list: [
        ["video editing"],
        ["video continuation"],
        ["keyframe completion"],
        ["reference generation"],
        ["audio reuse"],
        ["audio reference"],
    ] },
    // how a definition binds its reference: "in" (the official default) or "from" ("whose appearance comes from")
    bind: { title: "How closely to follow", icon: "\u{1F517}", list: [
        ["in", "Follows the reference closely"],
        ["from", "Follows your description; the reference is a source"],
    ] },
    // base guide 4.3: the camera moves. A row: [official name, the words after "the camera", 1 = takes amplitude and speed]
    camera: { title: "Camera move", icon: "\u{1F3A5}", list: [
        ["Push In", "pushes in", 1],
        ["Pull Out", "pulls out", 1],
        ["Zoom In", "zooms in", 1],
        ["Zoom Out", "zooms out", 1],
        ["Pan Left", "pans left", 1],
        ["Pan Right", "pans right", 1],
        ["Truck Left", "trucks left", 1],
        ["Truck Right", "trucks right", 1],
        ["Tilt Up", "tilts up", 1],
        ["Tilt Down", "tilts down", 1],
        ["Pedestal Up", "pedestals up", 1],
        ["Pedestal Down", "pedestals down", 1],
        ["Arc Shot", "moves in an arc around", 1],
        ["Tracking Shot", "tracks", 1],
        ["Roll Clockwise", "rolls clockwise", 1],
        ["Roll Counterclockwise", "rolls counterclockwise", 1],
        ["Static Shot", "holds a static shot", 0],
        ["Shake Slightly", "shakes slightly", 0],
        ["Shake Strongly", "shakes strongly", 0],
        ["POV", "shows the subject's point of view", 0],
    ],
    // R7: more than 15 rows, so the moves are shown in groups: [title, first row, row after the last]
    groups: [["In and out", 0, 4], ["Side to side", 4, 8], ["Up and down", 8, 12], ["Around and roll", 12, 16], ["Fixed, shake, point of view", 16, 20]] },
    // base guide 4.3: amplitude and speed after a move
    camVariant: { title: "Amplitude and speed", icon: "\u{1F3A5}", list: [
        [""],
        [" with small amplitude"],
        [" with large amplitude"],
        [" at slow speed"],
        [" at fast speed"],
        [" with small amplitude at slow speed"],
        [" with small amplitude at fast speed"],
        [" with large amplitude at slow speed"],
        [" with large amplitude at fast speed"],
    ] },
    // base guide 4.5: audio that carries across a cut
    continuity: { title: "Continuity phrases", icon: "↪", list: [
        ["continues seamlessly across the cut"],
        ["continues uninterrupted into the next shot"],
        ["carries over from the previous shot"],
        ["remains audible across the transition"],
    ] },
    // the control cues of a dialogue line
    control: { title: "Dialogue cues", icon: "↪", list: [
        ["[unclear]", "Words that are not clear"],
        ["<scenetrans>", "Dialogue continues across a cut"],
        ["<cutoff>", "Speech stops at the video end"],
    ] },
};

// The lists by the names the rest of the file uses.
const words = (name) => WORDS[name].list.map(([w]) => w);
const SIZES = WORDS.size.list, VERBS = WORDS.verb.list, GROUP_VERBS = WORDS.groupVerb.list, BIND = WORDS.bind.list;
const VISUAL_MARKERS = WORDS.marker.list, AUDIO_MARKERS = WORDS.audioMarker.list, CAMERA = WORDS.camera.list;
const CUTS = words("cut"), STYLES = words("style"), TASK_ORDER = words("task"), CAM_VARIANTS = words("camVariant"), CONTINUITY = words("continuity");
const TASKS = ["reference generation", ...TASK_ORDER.filter((t) => t !== "reference generation")]; // the most used first
const cameraGrouped = (row) => WORDS.camera.groups.flatMap(([h, a, b]) => [{ header: h }, ...CAMERA.slice(a, b).map(row)]);
// base guide 4.2: a cut introduces new information (subject, space, state, viewpoint or time); for only a
// change of distance or a slight angle, camera motion is preferred
const CUT_HINT = "New information: cut. Small change: move the camera.";

// The same words as patterns, to find them in the text ("medium wide shot" is how one README prompt writes it).
const SIZE_SRC = alt(SIZES.map(([x]) => x)).replace(/-/g, "[- ]");
const CUT_SRC = `[Tt]he (?:${alt(CUTS.map((c) => c.slice(4)))})`;
const STYLE_SRC = alt(STYLES);
const VERB_SRC = alt([...VERBS, ...GROUP_VERBS].map(([x]) => x));
const MARKER_SRC = alt([...VISUAL_MARKERS, ...AUDIO_MARKERS].map(([x]) => x));
const CUT_END_RE = new RegExp(`${CUT_SRC}\\s*$`);
// "the camera" + a move, as the official prompts write it: the guide's form, and the looser forms of the README examples
const CAM_ADV = { slowly: " at slow speed", gently: " at slow speed", quickly: " at fast speed", rapidly: " at fast speed" };
const CAM_RE = /[Tt]he camera (?:(?:slowly|gently|quickly|rapidly|smoothly|steadily) )?(?:moves in an arc around|holds (?:a (?:perfectly )?static shot|on|steady)|maintains its static position|shows the subject's point of view|tracks|(?!cuts\b)[a-z]+ (?:in|out|left|right|up|down|clockwise|counterclockwise|slightly|strongly)\b)(?: with (?:small|large) amplitude)?(?: at (?:slow|fast) speed)?/g;
// the official move a written phrase stands for, and its amplitude/speed: "the camera slowly pushes in" -> Push In, " at slow speed"
function camMove(v) {
    let rest = v.replace(/^the camera /i, ""), adv = "";
    const a = rest.match(/^(slowly|gently|quickly|rapidly|smoothly|steadily) /);
    if (a) { adv = CAM_ADV[a[1]] || ""; rest = rest.slice(a[0].length); }
    if (/^(holds (a (perfectly )?static shot|on|steady)|maintains its static position)/.test(rest)) return { mv: CAMERA.find((c) => c[0] === "Static Shot"), variant: "" };
    const mv = CAMERA.find(([, ph]) => rest.toLowerCase().startsWith(ph));
    if (!mv) return null;
    const after = rest.slice(mv[1].length);
    return { mv, variant: after || (mv[2] ? adv : "") };
}

// ================================================================ 3. OFFICIAL FORMS
// The task types, the sections, and how each official line is written. A rule is changed here, never in a feature.
// ---- sections, in the order of each task type
const REF_SECTIONS = ["subject_definitions", "summary", "retention_analysis", "detailed_description", "overall_soundscape", "non_diegetic_music"];
const BASE_SECTIONS = ["integrated_multimodal_description", "overall_soundscape", "non_diegetic_music"];
const ALL_SECTIONS = [...REF_SECTIONS, "integrated_multimodal_description"];
const MENTION_SECTIONS = new Set(["subject_definitions", "summary", "retention_analysis"]); // they name shots, they do not hold them
const SECTION_HINT = {
    integrated_multimodal_description: "Main text, without reference mode",
    detailed_description: "The shots, one per line",
    overall_soundscape: "1–4 sentences of sounds; N/A only for silence", // base guide 4.6
    non_diegetic_music: "1–3 sentences: instruments, tempo, dynamics; else N/A", // base guide 4.7: no mood words
};
// What a reference video is used for. The "edit" sentence is the official one; the other two follow the
// roles the guide lists (continuation starting point, camera movement / cuts / rhythm).
const VIDEO_ROLES = {
    edit: { label: "Source video to edit", def: (t) => `${t} is the source video for the target video edit.`, ret: "source video editing", marker: "fully_preserved", task: "video editing" },
    continue: { label: "Video to continue from", def: (t) => `${t} is the source video that the target video continues from.`, ret: "continuation source", marker: "fully_preserved", task: "video continuation" },
    structure: { label: "Camera, cuts and rhythm reference", def: (t) => `${t} is the reference for camera movement, cuts, and rhythm.`, ret: "cut and pacing structure", marker: "weak_reference", task: "reference generation" },
};

// What a reference audio is used for: a voice to speak in, or a sound track kept in the target video.
const AUDIO_ROLES = {
    voice: (t, who) => `${t} is the voice-timbre reference for ${who}.`,
    track: (t, what) => `${t} is the synchronized audio track of ${what} and is reused in the target video.`,
};

// ---- the task types. Each is read from the text (its frame line or its sections) or from the wiring.
// frame: the first line (base guide 3); open: what follows "[Shot 1]"; land: the last shot's last
// sentence, reaching the last frame (base guide 5, cases 3 and 4); bare: pictures written "Picture 1";
// single: one shot is preferred (base guide 3.2). Base modes cut with "the camera cuts to", write the
// shots in one paragraph and put ":" before <d>; reference mode cuts with "the shot cuts to", one shot
// per line, and ",". The voice: base mode describes it before (S1), reference mode after the verb.
const FRAME_RE = /^(?:For the target video, at 0\.00 seconds into the target video|How the reference pictures align with the target video)[^\n]*/m;
const FRAME_START_RE = new RegExp(FRAME_RE.source); // only at the very start
const BASE_OPEN = ` Live-action, cinematic, a ${CARET}medium-wide shot${SEL_END} frames ${PH_}`;
const MODES = {
    T2VA: { label: "Text only (T2VA)", detail: "Description, soundscape, music", open: BASE_OPEN },
    I2VA: { label: "First frame (I2VA)", detail: "<Picture 1> is the first frame",
        frame: () => "For the target video, at 0.00 seconds into the target video, <Picture 1> (from [Shot 1]) is fully referenced.",
        open: ` Live-action, cinematic, the ${PH_SEL} shown in <Picture 1> ${PH_}, preserving ${PH_}` },
    FL2VA: { label: "First and last frame (FL2VA)", detail: "Picture 1 first, Picture 2 last", bare: true, single: true,
        frame: (last, S) => `How the reference pictures align with the target video — Picture 1 (from Shot 1) aligns with the 0.00-second mark of the target video; Picture 2 (from Shot ${last}) aligns with the ${S}-second mark of the target video.`,
        open: ` Live-action, cinematic, ${PH_SEL} begins in the position and framing established by Picture 1, ${PH_}`,
        land: { title: "Add the landing on Picture 2", text: ` ${PH_SEL} settles into the pose, spacing, and composition established by Picture 2 at the end of the shot.`, done: /established by Picture 2\b/ } },
    L2VA: { label: "Last frame (L2VA)", detail: "<Picture 1> is the last frame",
        frame: (last, S) => `How the reference pictures align with the target video — <Picture 1> (from [Shot ${last}]) aligns with the ${S}-second mark of the target video.`,
        open: ` Live-action, cinematic, a ${CARET}close shot${SEL_END} begins with ${PH_}`,
        land: { title: "Add the landing on Picture 1", text: ` Toward the end, ${PH_SEL} settle into the ${PH_} and final composition established by <Picture 1>.`, done: /established by <Picture 1>/ } },
    Ref2VA: { label: "Reference mode", detail: "Definitions, summary, retention, shots", ref: true,
        open: ` A ${CARET}medium shot${SEL_END} establishes ${PH_}` },
};
for (const m of Object.values(MODES)) Object.assign(m, m.ref
    ? { cut: "the shot cuts to", say: ",", lines: true, sections: REF_SECTIONS }
    : { cut: "the camera cuts to", say: ":", lines: false, sections: BASE_SECTIONS });
const MODE_ORDER = ["T2VA", "I2VA", "FL2VA", "L2VA", "Ref2VA"];
// how a picture is written in the shots of a task type (FL2VA: "established by Picture 1")
const picTag = (r, mode) => (MODES[mode]?.bare && r.kind === "Picture" ? `Picture ${r.n}` : r.tag);
// the task type the wired pictures point to (their notes: first frame, last frame)
const modeOfNotes = (refs = []) => {
    const n = refs.map((r) => r.note), f = n.includes("first frame"), l = n.includes("last frame");
    return f && l ? "FL2VA" : f ? "I2VA" : l ? "L2VA" : "T2VA";
};

const PLACE_RE = /\b(environment|room|shop|caf[eé]|street|kitchen|forest|park|office|house|city|beach|studio|bar|restaurant|hall|interior|exterior|landscape|location|bedroom|garden|station|stage|market|church|school|library|alley|harbor|desert|field)\b/i;
// A character is a "place" (defined with "featuring") or a "being" (person, animal or object, "with").
const kindOf = (ch) => ch?.kind || (PLACE_RE.test(ch?.desc || "") ? "place" : "being");
// "long dark hair, a blue cardigan" -> "long dark hair and a blue cardigan"; three or more -> "A, B, and C"
const traitItems = (t) => (t || "").split(/\s*,\s*(?:and\s+)?|\s+and\s+/).map((x) => x.trim()).filter(Boolean);
const traitList = (t) => andList(traitItems(t));

// subject_definitions line, as in the official example:
// "<Subject 1> is the coffee-shop environment in <Picture 1>, featuring an exposed brick wall, … and a wooden coffee table."
// "<Subject 2> is the fluffy white Samoyed in <Picture 2>, <Picture 3>, and <Picture 4>, with thick white fur, … and a curved tail."
function defLine(ch, pictures = [], ph = PH_) {
    const pics = [...new Set([...(ch.picture ? [ch.picture] : []), ...pictures])]
        .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    const place = kindOf(ch) === "place";
    const what = ch.desc ? (place && !/environment/i.test(ch.desc) ? `${ch.desc} environment` : ch.desc) : ph;
    return `<Subject ${ch.subject}> is the ${what}${pics.length ? ` in ${andList(pics)}` : ""}${ch.traits ? `, ${place ? "featuring" : "with"} ${traitList(ch.traits)}` : ""}.`;
}
// retention note, as in the official example: "the blonde woman's identity, long hair, and light-pink shirt are retained."
// (the official note leaves out "a"/"the": "long hair, and light-pink shirt are retained")
function retNote(ch) {
    if (!ch?.desc) return "";
    const items = traitItems(ch.traits).map((x) => x.replace(/^(?:a|an|the)\s+/i, ""));
    const are = (xs) => (xs.length > 1 ? "are" : "is");
    if (kindOf(ch) === "place") return items.length ? `the ${andList(items)} ${are(items)} retained.` : `the ${ch.desc} is retained.`;
    const all = ["identity", ...items];
    return `the ${ch.desc}'s ${andList(all)} ${are(all)} retained.`;
}
// First appearance of a subject in the description: its look. In later shots: a short reminder.
// "<Subject 3> (S1), the young woman with long blonde hair and a light-pink shirt, sits …"
// "<Subject 4> (S2), the young man in the dark-grey hoodie from Shot 1, sits …"
function introPhrase(ch, firstShot, shot) {
    if (!ch?.desc) return null;
    if (firstShot == null || firstShot >= shot) return `, the ${ch.desc}${ch.traits ? ` with ${traitList(ch.traits)}` : ""}, `;
    return `, the ${ch.desc} from Shot ${firstShot}, `;
}
// The speech line: label (Sx) … voice … verb, <d>…</d>. The voice is described the first time the speaker talks.
function speechTail(ch, n, L, firstTime, mode = "Ref2VA") {
    if (!MODES[mode].ref) return ` says${MODES[mode].say} <d>[${L}] ${CARET}</d>`; // base mode: the voice is part of who speaks, before (S1)
    const voice = ch?.voice ? ` in the voice timbre referenced from ${ch.voice}` : firstTime ? ` in a ${PH_} voice` : "";
    return ` says${voice}, <d>[${L}] ${CARET}</d>`;
}
const speechLine = (ch, n, L, firstTime, mode = "Ref2VA") => `${ch ? `<Subject ${ch.subject}> ` : ""}(S${n})${speechTail(ch, n, L, firstTime, mode)}`;
// After the line: the speaker closes their lips (every spoken line in the official example ends this way).
const closeBeat = (who) => ` ${who || "The speaker"} closes their lips and ${PH_SEL}.`;
const CLOSED_RE = /^\s*[^\n<]{0,80}?(?:closes (?:his|her|their|its) (?:lips|mouth)|lips remain completely closed)/;

// ================================================================ 4. READING THE TEXT
// The text is read once (doc) and shared by every feature.
function scan(text, chars = []) {
    const subjects = new Map();
    for (const m of text.matchAll(/<Subject (\d+)>/g)) if (!subjects.has(+m[1])) subjects.set(+m[1], "");
    for (const m of text.matchAll(/<Subject (\d+)> is ([^\n.]{0,50})/g)) subjects.set(+m[1], m[2]);
    const speakers = new Set();
    for (const m of text.matchAll(/\((S\d+(?:,\s*S\d+)*)\)/g)) for (const s of m[1].split(/,\s*/)) speakers.add(+s.slice(1));
    const subjectSpeaker = new Map();
    for (const m of text.matchAll(/<Subject (\d+)>\s*\(S(\d+)\)/g)) if (!subjectSpeaker.has(+m[1])) subjectSpeaker.set(+m[1], +m[2]);
    for (const c of chars) {
        if (!subjects.has(c.subject)) subjects.set(c.subject, "");
        speakers.add(c.speaker);
        if (!subjectSpeaker.has(c.subject)) subjectSpeaker.set(c.subject, c.speaker);
    }
    const d = doc(text), shots = d.shots.map((s) => s.n);
    const times = d.shots.filter((s) => s.timed).map((s) => ({ shot: s.n, sec: s.time }));
    const lastTime = times.length ? times.reduce((a, b) => (b.sec > a.sec ? b : a)) : null;
    return {
        subjects, speakers, subjectSpeaker, lastTime,
        nextSubject: Math.max(0, ...subjects.keys()) + 1,
        nextSpeaker: Math.max(0, ...speakers) + 1,
        lastShot: Math.max(0, ...shots),
        nextShot: Math.max(0, ...shots) + 1,
        isRef: d.mode === "Ref2VA",
    };
}

// What the text right before the @ is, for suggestions.
function context(before) {
    const insideD = before.lastIndexOf("<d>") > before.lastIndexOf("</d>");
    const subj = before.match(/<Subject (\d+)>\s*$/);
    const spk = before.match(/\((S\d+(?:,S\d+)*)\)\s*$/);
    const tm = !insideD && before.match(/\[([a-z][a-z +]{0,120})$/);
    const task = tm && TASKS.some((t) => tm[1].includes(t)) ? tm : null;
    const shot = before.match(/\[Shot (\d+)\]\s*$/);
    const lineStart = /(^|\n)\s*$/.test(before);
    const sentenceStart = /(^|[.!?:\]]\s*|\n\s*)$/.test(before);
    return { insideD, subject: subj && +subj[1], speaker: spk && spk[1], task: task && task[1], shot: shot && +shot[1], lineStart, sentenceStart };
}

const lastLang = () => (LANGS.includes(localStorage.getItem(LANG_KEY)) ? localStorage.getItem(LANG_KEY) : "English");
const langsOrdered = () => [lastLang(), ...LANGS.filter((l) => l !== lastLang())];
const dlg = (l = lastLang()) => `<d>[${l}] ${CARET}</d>`;
const VO = (l) => `says in an off-screen voiceover: ${dlg(l)} while their lips remain completely closed.`;

// ---- one reading of the text, shared by every feature (kept until the text changes)
const SECTION_HEAD_RE = new RegExp(`^(${ALL_SECTIONS.join("|")}):`, "gm");
let docMemo = { text: null, d: null };
function doc(text) {
    if (docMemo.text === text) return docMemo.d;
    const heads = [...text.matchAll(SECTION_HEAD_RE)];
    const sections = heads.map((m, i) => ({ name: m[1], start: m.index, body: m.index + m[0].length, end: i + 1 < heads.length ? heads[i + 1].index : text.length }));
    const fm = text.match(FRAME_RE);
    const frame = fm ? { start: fm.index, end: fm.index + fm[0].length, text: fm[0] } : null;
    const mode = sections.some((s) => MENTION_SECTIONS.has(s.name) || s.name === "detailed_description") ? "Ref2VA"
        : frame ? (/^For the target video/.test(frame.text) ? "I2VA" : /\bPicture 2\b/.test(frame.text) ? "FL2VA" : "L2VA") : null;
    const sectionAt = (pos) => sections.filter((s) => s.start <= pos).pop();
    // A "[Shot N]" that only names a shot: in subject_definitions, summary or retention_analysis ("appears in
    // [Shot 2]"), after "in", "of", "for", "and", "from" or a comma, and in the frame line ("<Picture 1> (from
    // [Shot 1]) is fully referenced"). Every other one starts a shot.
    const isMention = (i) => MENTION_SECTIONS.has(sectionAt(i)?.name) || (frame && i >= frame.start && i < frame.end)
        || /(in|of|for|and|from|,)\s*$/.test(text.slice(Math.max(0, i - 6), i));
    const tags = [...text.matchAll(/\[Shot (\d+)\]( At (\d{2}):(\d{2}\.\d{3}))?/g)].filter((m) => !isMention(m.index));
    const shots = tags.map((m, i) => {
        const sec = sectionAt(m.index), nextSec = sections.find((s) => s.start > m.index);
        let end = Math.min(i + 1 < tags.length ? tags[i + 1].index : text.length, sec ? sec.end : nextSec?.start ?? text.length);
        while (end > m.index && /\s/.test(text[end - 1])) end--;
        return { n: +m[1], start: m.index, end, tagEnd: m.index + m[0].indexOf("]") + 1, head: m[0], timed: !!m[2],
            time: m[2] ? +m[3] * 60 + parseFloat(m[4]) : +m[1] === 1 ? 0 : null };
    });
    const d = { text, sections, frame, mode, shots, isMention,
        sec: (name) => sections.find((s) => s.name === name),
        secAt: (pos) => sectionAt(pos)?.name,
        bodyOf: (name) => { const s = sections.find((x) => x.name === name); return s ? text.slice(s.body, s.end) : null; } };
    docMemo = { text, d };
    return d;
}
// the task type of a text; `wired` when the text does not say (no frame line, no reference sections)
const modeOf = (text, wired = "T2VA") => doc(text).mode ?? wired;
const bodyShots = (text) => doc(text).shots;
function parseSections(text) {
    const d = doc(text), sec = {};
    for (const s of d.sections) sec[s.name] = text.slice(s.body, s.end).replace(/^[ \t]*\n?/, "").trim();
    return { pre: (d.sections.length ? text.slice(0, d.sections[0].start) : text).trim(), sec, has: d.sections.length > 0 };
}

const labelLines = (block) => {
    const map = new Map();
    for (const line of (block || "").split("\n")) { const m = line.match(/^(<(?:Subject|Picture|Video|Audio) [\d?]+>)/); if (m && !map.has(m[1])) map.set(m[1], line); }
    return map;
};

// (S1), (S2) ... numbered by the order of the first speaking moment in the scene text.
function speakerMap(body, chars) {
    const order = [];
    for (const m of body.matchAll(/\((S\d+(?:,\s*S\d+)*)\)/g)) for (const s of m[1].split(/,\s*/)) { const n = +s.slice(1); if (!order.includes(n)) order.push(n); }
    const map = new Map(order.map((n, i) => [n, i + 1]));
    let next = order.length;
    for (const c of [...chars].sort((a, b) => a.speaker - b.speaker)) if (!map.has(c.speaker)) map.set(c.speaker, ++next);
    return map;
}
const applySpeakers = (text, map) => text.replace(/\((S\d+(?:,\s*S\d+)*)\)/g, (_, ids) => `(${ids.split(/,\s*/).map((s) => "S" + (map.get(+s.slice(1)) ?? s.slice(1))).join(",")})`);

// Shots in the scene text: [{ n, text }]
function shotsOf(body) {
    const parts = [];
    const re = /\[Shot (\d+)\]/g;
    let m, last = null;
    while ((m = re.exec(body))) { if (last) last.text = body.slice(last.at, m.index); last = { n: +m[1], at: m.index }; parts.push(last); }
    if (last) last.text = body.slice(last.at);
    return parts;
}

// Subjects are numbered in the order of their references (Picture 1…, then Video 1…), as in the official
// example; subjects without a reference follow, in their current order.
function subjectMap(text, chars) {
    const old = labelLines(parseSections(text).sec.subject_definitions);
    const nums = new Set([...text.matchAll(/<Subject (\d+)>/g)].map((m) => +m[1]));
    for (const c of chars) nums.add(c.subject);
    const key = (n) => {
        const c = chars.find((x) => x.subject === n);
        const m = `${c?.picture || ""} ${(old.get(`<Subject ${n}>`) || "").replace(/^<Subject \d+>/, "")}`.match(/<(Picture|Video) (\d+)>/);
        return m ? (m[1] === "Picture" ? 0 : 1000) + +m[2] : 1e6 + n;
    };
    return new Map([...nums].sort((a, b) => key(a) - key(b) || a - b).map((n, i) => [n, i + 1]));
}
const applySubjects = (text, map) => text.replace(/<Subject (\d+)>/g, (x, n) => (map.has(+n) ? `<Subject ${map.get(+n)}>` : x));

// Speaker IDs on subjects, as in the official example: in a shot, every mention of the subject who speaks
// there carries its ID ("<Subject 3> (S1)"), from the first one on; a subject that does not speak in that
// shot has none, even if it speaks in another shot. Returns what does not follow this.
function speakerLabels(text, chars = []) {
    const sp = scan(text, chars), out = [];
    for (const s of bodyShots(text)) {
        const body = text.slice(s.start, s.end), speaking = new Set();
        // a mention is in the sentence where its subject speaks: the sentence goes on to <d> with no other ID between
        const speaksHere = (i) => {
            const upto = body.slice(i).split("<d>")[0];
            return body.includes("<d>", i) && !/[.!?](\s|$)/.test(upto.replace(/\d\.\d/g, "")) && !/\(S\d/.test(upto);
        };
        const mentions = [...body.matchAll(/<Subject (\d+)>( \((S\d+(?:,\s*S\d+)*)\))?/g)].map((m) => ({ m, sx: sp.subjectSpeaker.get(+m[1]), here: speaksHere(m.index + m[0].length) }));
        // who speaks in this shot: (Sx) … <d> in one sentence, or a subject in the sentence of a line
        for (const m of body.matchAll(/\((S\d+(?:,\s*S\d+)*)\)(?:(?!\(S\d)[^.!?\n])*?<d>/g)) for (const x of m[1].split(/,\s*/)) speaking.add(+x.slice(1));
        for (const { m, sx, here } of mentions) if (!m[2] && sx != null && here) speaking.add(sx);
        for (const { m, sx, here } of mentions) {
            const n = +m[1], a = s.start + m.index, tag = `<Subject ${n}>`;
            // the ID is asked for only in the sentence where the subject speaks (the README reference prompt
            // leaves it off the other sentences of the same shot; the guide's example has it on all of them)
            if (!m[2] && sx != null && here) out.push({ kind: "add", start: a, end: a + m[0].length, tag, id: `(S${sx})`, fixed: `${tag} (S${sx})` });
            else if (m[2] && !m[3].split(/,\s*/).some((x) => speaking.has(+x.slice(1)))) out.push({ kind: "remove", start: a, end: a + m[0].length, tag, id: `(${m[3]})`, fixed: tag });
        }
    }
    return out;
}
const applySpeakerLabels = (text, chars) => speakerLabels(text, chars).reverse().reduce((t, f) => t.slice(0, f.start) + f.fixed + t.slice(f.end), text);

// The official guide: "[Shot 1] and [Shot 2]", "<Picture 2>, <Picture 3>, and <Picture 4>".
const andList = (xs) => (xs.length < 2 ? xs.join("") : xs.length === 2 ? `${xs[0]} and ${xs[1]}` : `${xs.slice(0, -1).join(", ")}, and ${xs[xs.length - 1]}`);
const shotTags = (ns) => [...new Set(ns)].sort((a, b) => a - b).map((n) => `[Shot ${n}]`);
const shotPreview = (sh, text) => text.slice(sh.start, sh.end).replace(/^\[Shot \d+\]( At [\d:.]+,?)?\s*/, "").split(/\s+/).slice(0, 6).join(" ") + " …";

// The new shot goes right after shot k; later shots and every mention of them move up by one.
function insertShotAfter(text, shots, k, duration, cut = MODES[modeOf(text)].cut) {
    const cur = shots.find((s) => s.n === k), next = shots.find((s) => s.n === k + 1);
    const t0 = cur.time ?? Math.max(0, ...shots.filter((s) => s.n < k && s.time != null).map((s) => s.time)); // no time: the last one before it
    const t1 = next ? next.time ?? t0 + 2 : duration ?? t0 + 4;
    const t = Math.round(((t0 + t1) / 2) * 1000) / 1000;
    const renum = (s) => s.replace(/\[Shot (\d+)\]/g, (x, n) => (+n > k ? `[Shot ${+n + 1}]` : x)).replace(/\bShot (\d+)\)/g, (x, n) => (+n > k ? `Shot ${+n + 1})` : x));
    // as your shots are written; with one shot, as the official examples of the mode: reference mode one shot
    // per line, base mode one paragraph ("… [Shot 2] At 00:04.500, the camera cuts to …")
    const inline = next ? !text.slice(cur.end, next.start).includes("\n")
        : shots.length > 1 ? shots.slice(1).every((s) => / $/.test(text.slice(0, s.start))) : !MODES[modeOf(text)].lines;
    const sep = inline ? " " : "\n";
    const added = `${sep}[Shot ${k + 1}] At ${CARET}${fmtTime(t)}${SEL_END}, ${cut} …`;
    let out = renum(text.slice(0, cur.end)) + added + renum(text.slice(cur.end));
    // a new last shot: the last frame (FL2VA, L2VA) moves to it
    const f = !next && doc(out).frame;
    if (f) out = out.slice(0, f.start) + f.text.replace(/(\(from \[?Shot )(\d+)(\]?\) aligns with the (?!0\.00-))/g, (x, a, n, b) => (+n === k ? `${a}${k + 1}${b}` : x)) + out.slice(f.end);
    return { text: out, added, time: t };
}

// What we know of subject n: the character, else what its definition line says.
// "<Subject 2> is the fluffy white Samoyed in <Picture 2>, with thick white fur and a curved tail."
function defInfo(line) {
    const m = (line || "").match(/^<Subject (\d+)> is the (.+?)\.?\s*$/);
    if (!m) return null;
    let rest = m[2], traits = "", kind = "being";
    const t = rest.match(/,\s*(with|featuring)\s+(.+)$/);
    if (t) { traits = t[2]; kind = t[1] === "featuring" ? "place" : "being"; rest = rest.slice(0, t.index); }
    const desc = rest.replace(/\s+whose\s[\s\S]*$/, "").replace(/\s+(?:in|from)\s+<(?:Picture|Video)[\s\S]*$/, "").replace(/\s+environment$/, "").trim();
    return desc && !desc.includes("…") ? { subject: +m[1], desc, traits, kind } : null;
}
function subjectInfo(text, n, chars) {
    const ch = chars.find((c) => c.subject === n);
    if (ch?.desc) return ch;
    const line = labelLines(parseSections(text).sec.subject_definitions).get(`<Subject ${n}>`);
    // else its first appearance in the shots: "<Subject 4>, the young man with short wavy brown hair, enters"
    const first = !line && text.match(new RegExp(`<Subject ${n}>(?: \\(S[\\d,]+\\))?, the ([a-z][^,.<]*?)(?: (?:with|in) [^,.<]+)?,`));
    return defInfo(line) || (first && !first[1].includes("…") ? { subject: n, desc: first[1], traits: "", kind: "being" } : null);
}
const defLineFor = (n, chars) => {
    const ch = chars.find((c) => c.subject === n);
    return ch?.desc ? defLine(ch) : `<Subject ${n}> is the ${PH_SEL}.`;
};
// The next line of a label list. subject_definitions: an undefined subject in the text, else a wired
// input with no line, else the next number. retention_analysis: a defined label with no line, else a
// subject in the text, else a character, else the next number.
function nextListLine(text, name, { refs = [], chars = [], shots = bodyShots(text), sp = scan(text, chars) } = {}) {
    const r = doc(text).sec(name);
    if (!r) return null;
    const body = text.slice(r.start, r.end);
    const listed = new Set([...body.matchAll(/^(<(?:Subject|Picture|Video|Audio) \d+>)/gm)].map((m) => m[1]));
    const listedSubj = [...listed].filter((t) => t.startsWith("<Subject")).map((t) => +t.match(/\d+/)[0]);
    const nextNum = () => Math.max(0, sp.nextSubject - 1, ...listedSubj) + 1;
    const used = [...new Set([...sp.subjects.keys(), ...chars.map((c) => c.subject)])].sort((a, b) => a - b);
    if (name === "subject_definitions") {
        const n = used.find((k) => !listed.has(`<Subject ${k}>`));
        if (n != null) return { tag: `<Subject ${n}>`, line: defLineFor(n, chars) };
        const ref = refs.find((x) => !body.includes(x.tag));
        if (ref) {
            const ch = chars.find((c) => c.picture === ref.tag), k = ch?.subject ?? nextNum();
            if (ref.kind === "Picture") return { tag: `<Subject ${k}>`, line: ch?.desc ? defLine({ ...ch, subject: k }) : `<Subject ${k}> is the ${PH_SEL} in ${ref.tag}.` };
            return { tag: ref.tag, line: ref.kind === "Video" ? VIDEO_ROLES.edit.def(ref.tag)
                : ref.note?.startsWith("sound of") ? AUDIO_ROLES.track(ref.tag, ref.note.slice(9))
                : AUDIO_ROLES.voice(ref.tag, PH_SEL) };
        }
        const k = nextNum();
        return { tag: `<Subject ${k}>`, line: `<Subject ${k}> is the ${PH_SEL}.` };
    }
    const defs = doc(text).sec("subject_definitions");
    const defined = defs ? [...text.slice(defs.start, defs.end).matchAll(/^(<(?:Subject|Picture|Video|Audio) \d+>) is/gm)].map((m) => m[1]) : [];
    const tag = defined.find((t) => !listed.has(t)) ?? used.map((k) => `<Subject ${k}>`).find((t) => !listed.has(t)) ?? `<Subject ${nextNum()}>`;
    return { tag, line: retLine(text, tag, chars, shots) };
}
// A retention line, as in the official example: "<Subject 3> (appears in [Shot 1], [Shot 3]): fully_preserved - the … are retained."
function retLine(text, tag, chars = [], shots = bodyShots(text)) {
    if (tag.startsWith("<Audio")) return `${tag}: fully_copy - `;
    if (!tag.startsWith("<Subject")) return `${tag} (${PH_SEL}): fully_preserved - `;
    const inShots = shots.filter((s) => text.slice(s.start, s.end).includes(tag)).map((s) => s.n);
    const note = retNote(subjectInfo(text, +tag.match(/\d+/)[0], chars));
    return `${tag} (appears in ${shotTags(inShots.length ? inShots : [1]).join(", ")}): fully_preserved - ${note}`;
}

// Words that come right before a subject in the official reference prompts: a shot size + "of", the framing verbs,
// and the summary's "The target video shows". ("of", "with", "beside" alone are too common to open a list.)
const SUBJ_ANCHOR_RE = new RegExp(`(?:\\b(?:${SIZE_SRC}|wide shot) of|\\b(?:frames|establishes|showing)|\\bThe target video shows) $`);
// A subject_definitions line up to where its reference goes. The official guide has two forms:
//   "<Subject 2> is the fluffy white Samoyed in <Picture 2>, <Picture 3>, and <Picture 4>, with …"
//   "<Subject 1> is the woman whose appearance comes from <Picture 1> and whose walking motion comes from <Video 1>."
// The binding word sets how closely the reference is followed (observed by the user, on top of the official forms):
//   "in"   follows the reference closely (the official default);
//   "from" follows the description, the reference is a source ("whose appearance comes from <Picture 1>").
const DEF_IN_RE = /^<Subject \d+> is (?:(?:the |an? )?[^\n<]*? (?:in|from)|[^\n]*? whose [^\n<]*? comes from) (?:<(?:Picture|Video) \d+>(?:,? and |, ))*$/;
// Other words people put where a definition binds its reference with "in" or "from"
const DEF_WORD_RE = /^(<Subject \d+> is (?:the |an? )?(?:(?!\bwhose\b)[^\n<])*?) (based on|taken from|shown in|seen in|of|out of) (<(?:Picture|Video) \d+>)/gm;
// Where a label line goes in its section: before the first line of the same kind with a higher number,
// else after the last line of that kind, else at the end of the section.
function sectionInsert(text, r, tag, line) {
    const body = text.slice(r.start, r.end);
    const [, kind, num] = tag.match(/<(\w+) (\d+)>/);
    const lines = [...body.matchAll(/^<(Subject|Picture|Video|Audio) (\d+)>[^\n]*/gm)];
    const later = lines.find((m) => m[1] === kind && +m[2] > +num);
    if (later) return { start: r.start + later.index, end: r.start + later.index, text: line + "\n" };
    const last = lines.filter((m) => m[1] === kind).pop() || lines[lines.length - 1];
    const at = last ? r.start + last.index + last[0].length : r.start + body.trimEnd().length;
    return { start: at, end: at, text: "\n" + line };
}

const plainOf = (x) => (x || "").replace(CARET, "").replace(SEL_END, "");
const leavesOf = (items) => items.flatMap((it) => (it.header ? [] : it.sub ? leavesOf(it.sub()) : [it]));
const inDialogue = (text, at) => text.lastIndexOf("<d>", at - 1) > text.lastIndexOf("</d>", at - 1);
const secAt = (text, at) => doc(text).secAt(at);
const SHOT_LINE_RE = /\[Shot \d+\][^\n]*$/;
// a wired reference as a list row, written as the task type writes it (FL2VA: "Picture 1")
const KIND_ICON = { Picture: "\u{1F5BC}", Video: "\u{1F39E}", Audio: "\u{1F50A}" };
const refItem = (r, mode) => ({ label: picTag(r, mode), detail: [r.name || r.kind, r.note].filter(Boolean).join(" · "), thumb: r.thumb, icon: KIND_ICON[r.kind], insert: picTag(r, mode) });
// the start of a shot, for the list: "a medium shot frames a baker…"
const shotGist = (text, sh) => text.slice(sh.start, sh.end).replace(/^\[Shot \d+\]\s*(?:At [\d:.]+,\s*)?/, "").split(/\s+/).slice(0, 5).join(" ") + "…";
// the defined subjects as plain tags; `first(tag, line)` puts some at the top
function subjectRows(text, first = () => false) {
    return [...labelLines(parseSections(text).sec.subject_definitions)].filter(([t]) => /^<Subject \d+>$/.test(t))
        .map(([t, l]) => ({ t, l, top: +first(t, l) })).sort((a, b) => b.top - a.top)
        .map(({ t, l }) => ({ label: t, detail: defInfo(l)?.desc || "subject", icon: defInfo(l)?.kind === "place" || /environment/.test(l) ? "\u{1F3E0}" : "\u{1F464}", insert: t }));
}
// "in " / "from " in a shot or the summary: ONE list for both words, as in the definitions (R18): "in"
// keeps it as it is there ("the dog in Shot 1 runs away"), "from" pulls it from there ("the captain from
// Shot 1"). The earlier shots, then the subjects; the shot or subject that has the word before "in"/"from"
// comes first, then the places. Only the word's own official uses differ: "begins from <Picture 1>" / "the
// source <Video 1>" (frame anchors) and "referenced from <Audio 1>", "music from <Audio 1>".
// A picture never: it is stored in its subject's definition. Base mode (no subjects): "shown in <Picture 1>".
function sceneItems(text, at, c) {
    const word = / from $/.test(text.slice(0, at)) ? "from" : "in";
    const shots = bodyShots(text), here = shots.filter((x) => x.start <= at).pop();
    const lead = (text.slice(Math.max(here?.start ?? 0, at - 60), at).match(/([A-Za-z][\w'-]*)\s+(?:in|from) $/) || [])[1]?.toLowerCase() || "";
    const frame = word === "from" && /^(begins|starts)$/.test(lead), voice = word === "from" && lead === "referenced";
    const noun = !frame && !voice && !/^(comes|came|away|out|apart|taken|is|are|was|were|and|or|the|a|an)$/.test(lead) ? lead : "";
    const nounRe = noun && new RegExp(`\\b${noun.replace(/[^\w'-]/g, "")}`, "i");
    // the word in the shot, or a subject whose definition has the word ("the young woman" -> <Subject 1>) in the shot
    const tagsOf = noun ? [...labelLines(parseSections(text).sec.subject_definitions)].filter(([t, l]) => /^<Subject/.test(t) && nounRe.test(l.slice(t.length))).map(([t]) => t) : [];
    const says = (sh) => !!noun && (nounRe.test(text.slice(sh.start, sh.end)) || tagsOf.some((t) => text.slice(sh.start, sh.end).includes(t)));
    const earlier = shots.filter((x) => here && x.n < here.n && secAt(text, at) !== "summary").sort((a, b) => says(b) - says(a) || b.n - a.n);
    const shotRows = frame || voice ? [] : earlier.map((x) => ({ label: `Shot ${x.n}`, detail: says(x) ? `mentions "${noun}"` : shotGist(text, x), icon: "\u{1F3AC}", insert: `Shot ${x.n}` }));
    const place = (l) => defInfo(l)?.kind === "place" || /environment/.test(l);
    const subjRows = frame || voice ? [] : subjectRows(text, (t, l) => (tagsOf.includes(t) ? 2 : place(l) ? 1 : 0));
    const kinds = frame ? ["Picture", "Video"] : word === "from" && secAt(text, at) !== "summary" ? ["Audio"] : [];
    const refRows = c.refs.filter((r) => r.n != null && kinds.includes(r.kind)).flatMap((r) => frame && r.kind === "Video"
        ? [{ ...refItem(r), label: `the source ${r.tag}`, insert: `the source ${r.tag}` }] : [refItem(r)]);
    const pics = secAt(text, at) === "integrated_multimodal_description" && !frame ? c.refs.filter((r) => r.n != null && r.kind === "Picture").map((r) => refItem(r, c.mode)) : [];
    return [...shotRows, ...subjRows, ...refRows, ...pics];
}
// the official frame anchors in a shot: "the shot's keyframe corresponds to <Picture 2>", "the shot ends on <Picture 3>"
const pictureItems = (text, at, c) => c.refs.filter((r) => r.n != null && r.kind === "Picture").map((r) => refItem(r, c.mode));

// "<" at the start of a word, or the start of a tag name ("Sub", "Pic"): the tags, filtered as you type
const TAG_RE = /(^|[\s(\[,.;:"'])(<[A-Za-z]*(?: \d*)?|(?:Sub|Pic|Vid|Aud)[a-z]*(?: \d*)?)$/;
// the tags for the "<" menu: subjects (in a shot, as the "Who" list writes them), the wired references,
// and the official control tags
// the section the caret is in: the last "name:" heading at a line start before it
function tagItems(text, pos, { refs = [], chars = [], wired = "T2VA" } = {}) {
    const who = whoItems({ kind: "subject", start: pos, end: pos, value: "…" }, { refs, text, chars }).items;
    const insideD = text.lastIndexOf("<d>", pos) > text.lastIndexOf("</d>", pos);
    // reference mode: shots and the summary name <Subject N>; a picture or video is stored in its definition
    const sec = secAt(text, pos), mode = modeOf(text, wired);
    const viaSubject = (sec === "detailed_description" || sec === "summary") && /<Subject \d+>/.test(text);
    return [
        ...(insideD ? [] : who),
        ...refs.filter((r) => r.n != null && !(viaSubject && r.kind !== "Audio")).map((r) => refItem(r, mode)),
        ...(insideD ? [] : [{ label: "<d>", detail: "Dialogue", icon: "\u{1F4AC}", insert: `<d>[${lastLang()}] ${CARET}</d>` }]),
        { label: "<scenetrans>", detail: "Dialogue continues across a cut", icon: "↪", insert: "<scenetrans>" },
        { label: "<cutoff>", detail: "Speech stops at the video end", icon: "✂", insert: "<cutoff>" },
    ];
}

// ================================================================ 5. WHOLE PROMPTS (Sections auto)
// Writes every section of the task type from the text and the characters; running it twice changes nothing.
function autoRef(text, { refs, chars, roles }) {
    const subj = subjectMap(text, chars);
    text = applySubjects(text, subj);
    for (const c of chars) c.subject = subj.get(c.subject) ?? c.subject;
    const p = parseSections(text);
    let body = p.sec.detailed_description ?? p.sec.integrated_multimodal_description ?? "";
    if (p.pre && !FRAME_START_RE.test(p.pre)) body = (p.pre + "\n" + body).trim();
    // speakers by order of speaking
    body = body.replace(/<d\/>/g, "</d>");
    const smap = speakerMap(body, chars);
    body = applySpeakers(body, smap);
    for (const c of chars) c.speaker = smap.get(c.speaker) ?? c.speaker;
    body = applySpeakerLabels(body, chars); // each speaker's ID on its subject in the shots where it speaks

    const oldDefs = labelLines(p.sec.subject_definitions);
    const oldRet = new Map();
    for (const line of (p.sec.retention_analysis || "").split("\n")) {
        const m = line.match(/^(<(?:Subject|Picture|Video|Audio) [\d?]+>)[^:\n]*:\s*([a-z_]+)\s*-\s*(.*)$/);
        if (m) oldRet.set(m[1], { marker: m[2], note: m[3] });
    }
    const shots = shotsOf(body);
    const appearsIn = (tag) => { const s = shots.filter((x) => x.text.includes(tag)).map((x) => `[Shot ${x.n}]`); return s.length ? s.join(", ") : "[Shot 1]"; };
    const used = (tag) => body.includes(tag);
    const defs = [], ret = [], tasks = new Set();
    // your marker and note are kept; an empty note gets the official form from the character's traits
    const keep = (tag, marker, note = "") => { const r = oldRet.get(tag); return r ? { marker: r.marker, note: r.note || note } : { marker, note }; };
    const retLine = (tag, paren, marker, note) => { const r = keep(tag, marker, note); return `${tag}${paren ? ` (${paren})` : ""}: ${r.marker} - ${r.note}`.trimEnd(); };

    // subjects
    const subjNums = new Set([...body.matchAll(/<Subject (\d+)>/g)].map((m) => +m[1]));
    for (const c of chars) subjNums.add(c.subject);
    for (const t of oldDefs.keys()) { const m = t.match(/^<Subject (\d+)>$/); if (m) subjNums.add(+m[1]); }
    const citedPics = new Set();
    for (const n of [...subjNums].sort((a, b) => a - b)) {
        const tag = `<Subject ${n}>`, c = chars.find((x) => x.subject === n);
        let line;
        if (/\bwhose\b[^\n]*\bcomes from </.test(oldDefs.get(tag) || "")) line = oldDefs.get(tag); // several assets, each giving one part: kept
        else if (c && c.desc) {
            line = defLine(c, [...(oldDefs.get(tag) || "").matchAll(/<Picture \d+>/g)].map((x) => x[0])); // pictures added in the text stay
            if (/ from <(?:Picture|Video) \d+>/.test(oldDefs.get(tag) || "")) line = line.replace(/ in (<(?:Picture|Video) \d+>)/, " from $1"); // the chosen binding stays
        }
        else if (oldDefs.has(tag)) line = oldDefs.get(tag);
        else line = `${tag} is the ${PH_}${c?.picture ? ` in ${c.picture}` : ""}.`;
        defs.push(line);
        for (const m of line.matchAll(/<Picture (\d+)>/g)) citedPics.add(`<Picture ${m[1]}>`);
        // a new retention line agrees with the binding: "from" loosens the reference, so partly kept
        const loose = / from <(?:Picture|Video) \d+>/.test(line) && !/\bwhose\b/.test(line);
        ret.push(retLine(tag, `appears in ${appearsIn(tag)}`, loose ? "partially_preserved" : "fully_preserved", retNote(c)));
        if (/<(Picture|Video) \d+>/.test(line)) tasks.add("reference generation");
    }
    // pictures used as concrete frames ("the shot begins from <Picture 2>")
    const frames = new Map();
    for (const s of shots) for (const m of s.text.matchAll(/(begins from|keyframe corresponds to|ends on) <Picture (\d+)>/g))
        if (!frames.has(+m[2])) frames.set(+m[2], { shot: s.n, role: m[1] === "begins from" ? "first frame" : m[1] === "ends on" ? "last frame" : "keyframe" });
    const pics = new Set([...refs.filter((r) => r.kind === "Picture").map((r) => r.n), ...[...body.matchAll(/<Picture (\d+)>/g)].map((m) => +m[1])]);
    for (const k of [...pics].sort((a, b) => a - b)) {
        const tag = `<Picture ${k}>`, f = frames.get(k);
        if (f) {
            defs.push(oldDefs.get(tag) || `${tag} is the ${f.role} of [Shot ${f.shot}].`);
            ret.push(retLine(tag, `[Shot ${f.shot}] ${f.role}`, "fully_preserved"));
            tasks.add("keyframe completion");
        } else if (!citedPics.has(tag) && (used(tag) || oldDefs.has(tag))) {
            // the guide: an image that only defines a subject is cited inside that subject, with no line of its own
            defs.push(oldDefs.get(tag) || `${tag} is ${PH_}.`);
            ret.push(retLine(tag, "", "fully_preserved"));
            tasks.add("reference generation");
        }
    }
    // videos
    const vids = new Set([...refs.filter((r) => r.kind === "Video").map((r) => r.n), ...[...body.matchAll(/<Video (\d+)>/g)].map((m) => +m[1])]);
    for (const k of [...vids].sort((a, b) => a - b)) {
        const tag = `<Video ${k}>`, role = VIDEO_ROLES[roles[tag]] || (oldDefs.has(tag) && !roles[tag] ? null : VIDEO_ROLES.edit);
        defs.push(role ? role.def(tag) : oldDefs.get(tag));
        ret.push(retLine(tag, role ? role.ret : "", role ? role.marker : "fully_preserved"));
        tasks.add(role ? role.task : "reference generation");
    }
    // audio
    const auds = new Set([...refs.filter((r) => r.kind === "Audio").map((r) => r.n), ...[...body.matchAll(/<Audio (\d+)>/g)].map((m) => +m[1])]);
    for (const k of [...auds].sort((a, b) => a - b)) {
        const tag = `<Audio ${k}>`, r = refs.find((x) => x.tag === tag), voice = chars.find((c) => c.voice === tag);
        let line, marker;
        if (voice) { line = AUDIO_ROLES.voice(tag, `<Subject ${voice.subject}> (S${voice.speaker})`); marker = "reference"; }
        else if (r?.note?.startsWith("sound of")) { line = AUDIO_ROLES.track(tag, r.note.slice(9)); marker = "partially_copy"; }
        else { line = oldDefs.get(tag) || `${tag} is ${PH_}.`; marker = "reference"; }
        defs.push(line);
        const rl = retLine(tag, "", marker);
        ret.push(rl);
        tasks.add(/: (fully_copy|partially_copy) /.test(rl + " ") ? "audio reuse" : "audio reference");
    }
    if (!tasks.size) tasks.add("reference generation");
    const prefix = `[${TASK_ORDER.filter((t) => tasks.has(t)).join(" + ")}]`;
    let summary = (p.sec.summary || "").replace(/^\[[^\]\n]*\]\s*/, "");
    const editVid = [...vids].find((k) => (roles[`<Video ${k}>`] || "edit") === "edit");
    if (tasks.has("video editing") && editVid && !/edited version of/.test(summary)) summary = `The target video is an edited version of <Video ${editVid}>. ${summary}`;
    if (!summary.trim()) summary = PH_;
    if (!body.trim()) body = `The target video is in ${PH_} style.\n[Shot 1] `;
    const out = [
        "subject_definitions:", ...(defs.length ? defs : [`<Subject 1> is the ${PH_}.`]), "",
        "summary:", `${prefix} ${summary.trim()}`, "",
        "retention_analysis:", ...(ret.length ? ret : ["<Subject 1> (appears in [Shot 1]): fully_preserved -"]), "",
        "detailed_description:", body.trim(), "",
        "overall_soundscape:", p.sec.overall_soundscape ?? "", "",
        "non_diegetic_music:", p.sec.non_diegetic_music || "N/A",
    ].join("\n");
    return applySpeakers(out, new Map()); // normalizes "(S1, S2)" spacing
}

// mode: the task type to write; else the wired pictures' notes; else the frame line already there
function autoBase(text, { refs, chars, duration, mode }) {
    const p = parseSections(text);
    let pre = p.pre, align = null;
    const am = pre.match(FRAME_START_RE);
    if (am) { align = am[0]; pre = pre.slice(am[0].length).replace(/^\n+/, ""); }
    let body = (p.sec.integrated_multimodal_description ?? p.sec.detailed_description ?? "");
    body = (pre + (pre && body ? "\n" : "") + body).trim();
    body = body.replace(/<d\/>/g, "</d>");
    const smap = speakerMap(body, chars);
    body = applySpeakers(body, smap);
    for (const c of chars) c.speaker = smap.get(c.speaker) ?? c.speaker;
    if (!/^\[Shot 1\]/.test(body)) body = `[Shot 1] ${body}`.trimEnd() + (body ? "" : " ");
    const last = Math.max(1, ...shotsOf(body).map((s) => s.n));
    const S = duration ? duration.toFixed(2) : "S.SS";
    const k = mode ?? (modeOfNotes(refs) !== "T2VA" ? modeOfNotes(refs) : null);
    if (k) align = MODES[k].frame ? MODES[k].frame(last, S) : null;
    return [
        ...(align ? [align, ""] : []),
        `integrated_multimodal_description: ${body}`, "",
        `overall_soundscape: ${p.sec.overall_soundscape ?? ""}`.trimEnd(), "",
        `non_diegetic_music: ${p.sec.non_diegetic_music || "N/A"}`,
    ].join("\n");
}

// ================================================================ 6. NEXT: what comes next, in the official order
// Every example in the official guides writes a shot in the same order (base guide 4.1 lists it; ref
// guide 5.3/5.4 and the full example follow it):
//   cut + shot size -> style (Shot 1) -> place -> each subject: label, look, position, action
//   -> camera move "as" the action -> speech: label (Sx) action, voice, verb, <d>…</d>
//   -> lips close / reaction -> result and sound that carries on.
// One rule per step, in that order. The first rule that fits the text before the caret gives the next piece.
// Every feature asks here: the "+" (hover), Tab (at the caret) and the first row of the @ menu.
//
// To add a step: add a rule.
//   when(x)     the text fits (x: the place, from nextPlace below); what it returns is passed on as w
//   write(x, w) { title, text } (text may hold CARET / SEL_END), or null to let the next rule try
const inAShot = (f) => (x) => x.shot && f(x);
const NEXT = [
    // "<d>": the language (every official line has one)
    { when: (x) => x.all.endsWith("<d>") && !/^\[/.test(x.after) && x.after.match(/<\/?d>/)?.[0] !== "</d>",
        write: () => ({ title: "Add the language", text: `[${lastLang()}] ${CARET}</d>` }) },
    // a retention line started with its label: the rest of the line, as in the official example
    { when: (x) => x.sec === "retention_analysis" && x.all.match(/(?:^|\n)(<Subject (\d+)>)$/),
        write: (x, m) => ({ title: `Add the retention line for ${m[1]}`, text: retLine(x.text, m[1], x.chars).slice(m[1].length) }) },
    // a definition line started with its label: the rest of the line, from the character
    { when: (x) => x.sec === "subject_definitions" && x.all.match(/(?:^|\n)(<Subject (\d+)>)$/),
        write: (x, m) => ({ title: `Add the definition line for ${m[1]}`, text: defLineFor(+m[2], x.chars).slice(m[1].length) }) },
    // "[Shot 2]" (no time yet): the cut time, the cut and the shot size
    { when: inAShot((x) => x.shot.n > 1 && /^\[Shot \d+\]$/.test(x.b)),
        write: (x) => ({ title: "Add the cut time", text: ` At ${CARET}${fmtTime(x.prevTime + 1)}${SEL_END}, ${x.M.cut} a ${SIZES[0][0]} of ${PH_}` }) },
    // "[Shot 1]": the opening of the task type (reference mode puts the style before [Shot 1])
    { when: inAShot((x) => x.shot.n === 1 && /^\[Shot 1\]$/.test(x.b)),
        write: (x) => ({ title: x.M.ref ? "Add the shot size" : "Add the opening", text: x.M.open }) },
    // right after the cut phrase: the shot size
    { when: inAShot((x) => CUT_END_RE.test(x.b)),
        write: () => ({ title: "Add the shot size", text: ` a ${CARET}${SIZES[0][0]}${SEL_END} of ${PH_}` }) },
    // "<Subject 3> (S1)" the first time in this shot: its look comes right after the ID
    { when: inAShot((x) => { const m = x.b.match(/<Subject (\d+)> \(S\d+\)$/); return m && x.firstInShot(m[1]) && !/^\s*,/.test(x.after) && m; }),
        write: (x, m) => x.look(+m[1]) },
    // after a speaker ID: the spoken line (the voice the first time the speaker talks)
    { when: inAShot((x) => { const m = x.b.match(/\(S(\d+)\)$/); return m && !/<d>/.test(x.text.slice(x.pos, x.pos + 160).split(/[.!?]\s/)[0]) && m; }),
        write: (x, m) => ({ title: "Add the spoken line", text: speechTail(x.charOfSpeaker(+m[1]), +m[1], x.L, !x.spokeBefore(+m[1]), x.mode) }) },
    // "<Subject N>" the first time in this shot: its look (first shot) or a reminder (later shots)
    { when: inAShot((x) => { const m = x.b.match(/<Subject (\d+)>$/); return m && x.firstInShot(m[1]) && !/^\s*(,|\(S)/.test(x.after) && m; }),
        write: (x, m) => x.look(+m[1]) },
    // after a spoken line (not a voiceover): the lips close
    { when: inAShot((x) => /<\/d>[.,!?]?$/.test(x.b) && !CLOSED_RE.test(x.after)),
        write: (x) => ({ title: "Add the lips closing", text: closeBeat(x.before.slice(0, x.before.lastIndexOf("<d>")).match(/(<Subject \d+>)[^<]*\(S\d+[^)]*\)[^<]*$/)?.[1]) }) },
    // the end of the last shot of a last-frame task (FL2VA, L2VA): the landing on the last frame
    { when: inAShot((x) => x.shotEnded && x.shot === x.shots[x.shots.length - 1] && x.M.land && !x.M.land.done.test(x.text.slice(x.shot.start, x.shot.end))),
        write: (x) => ({ title: x.M.land.title, text: x.M.land.text }) },
    // the end of a shot: the next shot
    { when: inAShot((x) => x.shotEnded), write: (x) => nextShot(x) },
];

// The place the rules read: the shot at pos (or the last one, when only spaces follow it) and what is around.
function nextPlace(text, pos, { chars = [], duration = null, wired = "T2VA" } = {}) {
    const shots = bodyShots(text), last = shots[shots.length - 1];
    const shot = shots.find((s) => pos >= s.start && pos <= s.end) || (last && pos >= last.end && /^\s*$/.test(text.slice(last.end, pos)) ? last : null);
    const before = shot ? text.slice(shot.start, pos) : "", b = before.replace(/\s+$/, "");
    const mode = modeOf(text, wired), sp = scan(text, chars);
    const charOfSubject = (n) => chars.find((c) => c.subject === n);
    const firstShotOf = (tag) => shots.find((s) => text.slice(s.start, s.end).includes(tag))?.n ?? null;
    const x = {
        text, pos, shot, shots, before, b, mode, M: MODES[mode], sp, chars, duration,
        all: text.slice(0, pos), after: text.slice(pos), sec: doc(text).secAt(pos),
        L: (before.match(/<d>\[([^\]\n]+)\][^]*$/) || text.slice(0, pos).match(/<d>\[([^\]\n]+)\](?![^]*<d>\[)/) || [])[1] || lastLang(),
        prevTime: shot ? Math.max(0, ...shots.filter((s) => s.n < shot.n && s.time != null).map((s) => s.time)) : 0,
        shotEnded: !!shot && pos >= shot.end && /[.!?"')]$/.test(b),
        charOfSubject, firstShotOf,
        charOfSpeaker: (n) => chars.find((c) => c.speaker === n) || charOfSubject([...sp.subjectSpeaker].find(([, v]) => v === n)?.[0]),
        spokeBefore: (n) => new RegExp(`\\(S${n}(?:,|\\))[^<]*<d>`).test(text.slice(0, pos)),
        firstInShot: (n) => (before.match(new RegExp(`<Subject ${n}>`, "g")) || []).length === 1,
        // the look of subject n the first time it is in this shot ("the young woman with …" / "the young woman from Shot 1")
        look: (n) => { const tag = `<Subject ${n}>`, ph = introPhrase(charOfSubject(n), firstShotOf(tag), shot.n); return ph && { title: `Add how ${tag} looks`, text: ph.trimEnd() + " " }; },
    };
    return x;
}

// The next shot, right after this one: a close-up of the other speaker when someone just spoke.
function nextShot(x) {
    const { text, shot, shots, sp } = x;
    const ins = insertShotAfter(text, shots, shot.n, x.duration, x.M.cut);
    const lastLine = [...text.slice(shot.start, shot.end).matchAll(/\(S(\d+)\)[^<]*<d>/g)].pop();
    const other = lastLine && [...sp.speakers].sort((a, c) => a - c).find((n) => n !== +lastLine[1]);
    let who = PH_;
    if (other) {
        const inText = [...sp.subjectSpeaker].find(([, v]) => v === other)?.[0]; // "<Subject 3> (S1)" written in the text
        const ch = x.charOfSpeaker(other), tag = ch ? `<Subject ${ch.subject}>` : inText != null ? `<Subject ${inText}>` : null;
        who = `${tag ? `${tag} ` : ""}(S${other})${(ch && introPhrase(ch, x.firstShotOf(tag), shot.n + 1)?.replace(/,\s*$/, ",")) || ""} ${PH_}`;
    }
    const added = ins.added.replace(/ …$/, ` a ${SIZES[0][0]} of ${who}`);
    return { title: `Add [Shot ${shot.n + 1}] after this shot`, detail: CUT_HINT, text: added, whole: ins.text.replace(ins.added, added), at: shot.end };
}

// What comes next at pos: { title, text, detail?, whole?, at? } or null. newShot: the "+" beside [Shot N].
function nextAt(text, pos, ctx = {}) {
    const x = nextPlace(text, pos, ctx);
    if (ctx.newShot) return x.shot ? nextShot(x) : null;
    return firstRule(x)?.p ?? null;
}
function firstRule(x, rules = NEXT) {
    for (const r of rules) { const w = r.when(x); if (!w) continue; const p = r.write(x, w); if (p) return { r, p }; }
    return null;
}

// A prediction as one edit (what a click, Tab or Enter writes) and its gray preview.
const stripMarks = (s) => s.replace(/[\u0001\u0002]/g, "");
function predictionEdit(text, pos, p) {
    const at = p.at ?? pos;
    return { title: p.title, detail: p.detail, edit: p.whole ? { start: 0, end: text.length, text: p.whole } : { start: pos, end: pos, text: p.text },
        preview: { start: at, end: at, text: stripMarks(p.text) } };
}
// Tab at the caret: the next piece as one edit. After a typed space, a piece that starts with a space takes its place.
function nextEdit(text, pos, ctx = {}) {
    if (text[pos - 1] === " " && !p0(text, pos)) {
        const p = nextAt(text, pos - 1, ctx);
        if (p && !p.whole && p.at == null && p.text.startsWith(" ")) {
            const e = predictionEdit(text, pos - 1, p);
            return { ...e, edit: { ...e.edit, end: pos }, preview: { start: pos, end: pos, text: e.preview.text.slice(1) } };
        }
    }
    const p = nextAt(text, pos, ctx);
    return p ? predictionEdit(text, pos, p) : null;
}
const p0 = (text, pos) => /^[ \t]*\S/.test(text.slice(pos).split("\n")[0]); // words after the caret on the line

// ================================================================ 7. GROW: lists that get one more item ("+")
// A list in the text where the next item is predictable and tiresome to type. Hovering it shows a "+";
// hovering the "+" shows the item in gray in place; a click (or Tab) adds it. Nothing is asked.
//
// To add a list: add an entry. zones(x) returns its zones (x: the text and the wiring, from plusZones below).
// A zone: { start, end (hover range), at (where the "+" sits), title, edit: { start, end, text }, preview }
//   and for a "+" in the margin: gutter, hits ([start, end] ranges to hover), wide (the whole row), rowAt, rowBelow.
const strip = (s) => s.replace(/\u0001|\u0002/g, "");
const ins = (at, t) => ({ start: at, end: at, text: t });
const zone = (start, end, title, edit, preview = edit) => ({ start, end, at: end, title, edit, preview: { ...preview, text: strip(preview.text) } });
const each = (re, text, f) => [...text.matchAll(re)].map(f);

const GROW = [
    // "(appears in [Shot 1])" -> ", [Shot 2]": a written shot that is not listed, else the next number
    { zones: (x) => each(/\(appears in ((?:\[Shot \d+\](?:,\s*|\s+and\s+)?)+)\)/g, x.text, (m) => {
        const a = m.index + 12, have = [...m[1].matchAll(/\[Shot (\d+)\]/g)];
        const n = x.shots.find((s) => !have.some((h) => +h[1] === s.n))?.n ?? Math.max(...have.map((h) => +h[1])) + 1;
        const later = have.find((h) => +h[1] > n); // keep the list in order
        const edit = later ? ins(a + later.index, `[Shot ${n}], `) : ins(a + m[1].replace(/[,\s]+$/, "").length, `, [Shot ${n}]`);
        return zone(m.index, m.index + m[0].length, `Add [Shot ${n}]`, edit);
    }) },
    // "<Subject 2> is the … in <Picture 2>, <Picture 3>, and <Picture 4>": one subject seen in several pictures
    { zones: (x) => each(/^<Subject \d+> is the [^\n]*? (?:in|from) ((?:<Picture \d+>(?:,? and |, )?)+)/gm, x.text, (m) => {
        const list = m[1].replace(/(,? and |, )$/, ""), a = m.index + m[0].length - m[1].length, b = a + list.length;
        const have = [...list.matchAll(/\d+/g)].map((y) => +y[0]);
        const dr = x.secs.find((r) => r.name === "subject_definitions"), defsText = dr ? x.text.slice(dr.start, dr.end) : "";
        const pics = x.refs.filter((r) => r.kind === "Picture" && !have.includes(r.n));
        const n = (pics.find((r) => !defsText.includes(r.tag)) || pics[0])?.n ?? (x.refs.length ? null : Math.max(...have) + 1);
        return n == null ? null : zone(a, b, `Add <Picture ${n}>`, { start: a, end: b, text: andList([...have, n].map((k) => `<Picture ${k}>`)) });
    }) },
    // "storyboard reference for [Shot 1] and [Shot 2]" -> "[Shot 1], [Shot 2], and [Shot 3]"
    { zones: (x) => each(/storyboard reference for ((?:\[Shot \d+\](?:,\s*|,?\s+and\s+)?)+)/g, x.text, (m) => {
        const list = m[1].replace(/[,\s]+$/, ""), a = m.index + m[0].length - m[1].length, b = a + list.length;
        const have = [...list.matchAll(/\d+/g)].map((y) => +y[0]);
        const n = x.shots.find((s) => s.n > Math.max(...have))?.n ?? Math.max(...have) + 1;
        return zone(m.index, b, `Add [Shot ${n}]`, { start: a, end: b, text: andList(shotTags([...have, n])) });
    }) },
    // "(S1)" -> "(S1,S2)": another speaker who is already in the text speaks at the same time
    { zones: (x) => each(/\((S\d+(?:,\s*S\d+)*)\)/g, x.text, (m) => {
        if (x.secs.some((r) => r.name === "retention_analysis" && m.index >= r.start && m.index < r.end)) return null;
        if (nextAt(x.text, m.index + m[0].length, x.c)) return null; // the spoken line comes first
        const have = m[1].split(/,\s*/).map((s) => +s.slice(1));
        const n = [...x.sp.speakers].sort((a, b) => a - b).find((k) => !have.includes(k));
        const e = m.index + m[0].length;
        return n == null ? null : zone(m.index, e, `Add (S${n}) speaking at the same time`, { start: m.index, end: e, text: `(${[...have, n].sort((a, b) => a - b).map((k) => "S" + k).join(",")})` });
    }) },
    // "[reference generation]" -> "+ audio reuse": a task type the text already implies, never a guess
    { zones: (x) => each(/^\[([a-z][a-z +]*)\]/gm, x.text, (m) => {
        const have = m[1].split(/\s*\+\s*/);
        if (!have.some((t) => TASK_ORDER.includes(t))) return null;
        const t = TASK_ORDER.find((k) => !have.includes(k) && IMPLIED_TASKS.some(([re, task]) => task === k && re.test(x.text)));
        const e = m.index + m[0].length;
        return t ? zone(m.index, e, `Add the task type ${t}`, { start: m.index, end: e, text: `[${TASK_ORDER.filter((k) => have.includes(k) || k === t).join(" + ")}]` }) : null;
    }) },
    // the description with no shot yet -> "[Shot 1]" and the opening of the task type
    { zones: (x) => x.shots.length ? [] : doc(x.text).sections.filter((s) => s.name === "detailed_description" || s.name === "integrated_multimodal_description").map((s) => {
        const raw = x.text.slice(s.body, s.end), lead = raw.match(/^[ \t]*/)[0].length, body = raw.slice(lead).trimEnd(), at = s.body + lead + body.length;
        const sep = s.name === "integrated_multimodal_description" && !body ? " " : "\n";
        return zone(s.start, at, "Add [Shot 1]", ins(at, `${sep}[Shot 1]${MODES[s.name === "detailed_description" ? "Ref2VA" : modeOf(x.text, x.wired)].open}`));
    }) },
    // the label lists (subject_definitions, retention_analysis): the "+" in the margin of the labels (or of the
    // section name when it has no line yet) adds the next line where it belongs in number order
    { zones: (x) => ["subject_definitions", "retention_analysis"].map((name) => {
        const r = x.secs.find((s) => s.name === name), next = r && nextListLine(x.text, name, { refs: x.refs, chars: x.chars, shots: x.shots, sp: x.sp });
        if (!next) return null;
        const edit = sectionInsert(x.text, r, next.tag, next.line), head = [r.start, r.start + name.length + 1];
        const labels = [...x.text.slice(r.start, r.end).matchAll(/^<(?:Subject|Picture|Video|Audio) [\d?]+>/gm)].map((m) => [r.start + m.index, r.start + m.index + m[0].length]);
        return { start: head[0], end: head[1], at: head[1], title: `Add the ${name === "retention_analysis" ? "retention" : "definition"} line for ${next.tag}`,
            gutter: true, wide: !labels.length, hits: [head, ...labels], edit, preview: { ...edit, text: strip(edit.text), line: true } };
    }) },
    // an empty retention note -> the official sentence, from the character or the definition line
    // "<Subject 1> (appears in [Shot 1]): fully_preserved - " -> "the young woman's identity, long dark hair, and blue cardigan are retained."
    { zones: (x) => { const ret = x.secs.find((r) => r.name === "retention_analysis"); return !ret ? [] : each(/^<Subject (\d+)>[^\n]*?: (fully_preserved|partially_preserved|weak_reference) -[ \t]*$/gm, x.text.slice(ret.start, ret.end), (m) => {
        const note = retNote(subjectInfo(x.text, +m[1], x.chars));
        const a = ret.start + m.index, e = a + m[0].length;
        return note ? zone(a + m[0].lastIndexOf(m[2]), e, `Add the retention note for <Subject ${m[1]}>`, ins(e, (/ $/.test(m[0]) ? "" : " ") + note)) : null;
    }); } },
    // an empty prompt -> the sections of the task type the wiring sets (what Sections auto writes)
    { zones: (x) => !x.text.trim() && x.skeleton ? [{ start: 0, end: 0, at: 0, title: "Add the sections", gutter: true, wide: true, hits: [[0, 0]],
        edit: { start: 0, end: x.text.length, text: x.skeleton }, preview: { start: 0, end: x.text.length, text: strip(x.skeleton), line: true } }] : [] },
    // the shot list: the "+" in the margin of each [Shot N] adds a shot right after it (later shots and their mentions move up)
    { zones: (x) => x.shots.map((s) => {
        const p = nextAt(x.text, s.end, { ...x.c, newShot: true });
        if (!p) return null;
        const pe = predictionEdit(x.text, s.end, p), tagEnd = s.start + x.text.slice(s.start).indexOf("]") + 1;
        return { start: s.start, end: tagEnd, at: tagEnd, title: pe.title, detail: pe.detail, gutter: true, hits: [[s.start, tagEnd]],
            rowAt: s.end, rowBelow: p.text.startsWith("\n"), edit: pe.edit, preview: { ...pe.preview, line: true } };
    }) },
    // inside the shots, the next piece in the official order (NEXT): at the end of a shot (but not the next
    // shot, which has its "+" beside [Shot N]), after a subject, a speaker ID or a spoken line
    { zones: (x) => x.shots.flatMap((s) => {
        const at = (start, end, pos) => { const p = nextAt(x.text, pos, x.c); if (!p) return null; const pe = predictionEdit(x.text, pos, p); return zone(start, end, pe.title, pe.edit, pe.preview); };
        const end = nextAt(x.text, s.end, x.c);
        return [end && !/^Add \[Shot \d+\] after this shot$/.test(end.title) ? at(s.start, s.end, s.end) : null,
            ...each(/<Subject \d+>(?: \(S\d+\))?|\(S\d+\)|<d>\[[^\]\n]+\][^\n]*?<\/d>/g, x.text.slice(s.start, s.end), (m) => {
                const a = s.start + m.index, e = a + m[0].length;
                return e < s.end ? at(a, e, e) : null;
            })];
    }) },
];
// the task types a text implies, by what it says (ref guide)
const IMPLIED_TASKS = [
    [/source video for the target video edit|edited version of <Video/, "video editing"],
    [/continues from|continuation source/, "video continuation"],
    [/first frame of \[Shot|keyframe corresponds to|first frame\):/, "keyframe completion"],
    [/<Audio \d+>: fully_copy/, "audio reuse"],
    [/voice-timbre reference|<Audio \d+>: reference -/, "audio reference"],
];

function plusZones(text, { refs = [], chars = [], duration = null, skeleton = null, wired = "T2VA" } = {}) {
    const x = { text, refs, chars, duration, skeleton, wired, c: { chars, duration, wired },
        shots: bodyShots(text), secs: doc(text).sections.filter((s) => MENTION_SECTIONS.has(s.name)), sp: scan(text, chars) };
    return GROW.flatMap((g) => g.zones(x)).filter(Boolean);
}
// The smallest zone that holds pos (a list inside a section wins over the section).
const zoneAt = (zones, pos) => zones.filter((z) => (pos >= z.start && pos <= Math.max(z.end, z.at)) || z.hits?.some(([a, b]) => pos >= a && pos <= b)).sort((a, b) => a.end - a.start - (b.end - b.start))[0];

// ================================================================ 8. PLACES: the parts of a prompt that have choices
// One entry per place. A place is reached in three ways, and all three open the same choices (`items`):
//   find   a value written there, as [pattern, group]: a click on it, or the value left selected after an insert
//          (hit: where a click counts, when it is not the whole value)
//   after  the words before it, with `when` (where those words count): Tab right after them opens the list,
//          filtered by what was typed since (a selected "…" right after those words opens it too)
//   start  the start of the item itself (the "<" of a tag): Tab right after it opens the list
// Nothing opens by itself while typing: Tab asks.
// items(p, c) gives { title, items }. p: { kind, start, end, value }; c: { refs, text, chars, duration, roles, mode }.
// word: the place's choices are that WORDS list (with ● on the written one), and it needs no items.
//
// To add a place: add an entry. To add a choice to a place: add a line to its WORDS list.
const cur = (label, on) => (on ? "● " + label : label); // R8: the current value
const SEV_ICON = { error: "⛔", warning: "⚠", info: "ℹ" };
// A WORDS list as menu rows; the written value gets ● and "Current". write(w) says what a row does (default: insert w).
function wordRows(name, now = null, write = (w) => ({ insert: w })) {
    const W = WORDS[name], same = (w) => now != null && w.toLowerCase() === String(now).toLowerCase();
    return W.list.map(([w, hint]) => ({ label: cur(w, same(w)), detail: same(w) ? "Current" : hint || "", icon: W.icon, ...write(w) }));
}
// a word at the start of a sentence keeps its capital
const capAs = (v) => (x) => (/^[A-Z]/.test(v) ? x.replace(/^[a-z]/, (ch) => ch.toUpperCase()) : x);
const notWired = (what) => [{ label: `No ${what} wired`, detail: "Connect them on the References node.", icon: "\u{1F5BC}", action: (m) => m.close() }];
const inShot = (h, text, at) => SHOT_LINE_RE.test(h) && !inDialogue(text, at);

const PLACES = [
    // "<d>[English]": the 11 languages the model card lists as stable
    { kind: "lang", find: [/<d>(\[[^\]\n]+\])/g, 1],
        items: (p) => ({ title: "Language", items: LANGS.map((l) => { const w = `[${l}]`, on = w === p.value; return { label: cur(w, on), detail: on ? "Current" : "", icon: "\u{1F4AC}", insert: w, lang: l }; }) }) },
    // a reference tag; in a definition line ("<Subject 3> is the woman in " / "from " / "comes from "): what the subject is shown in (R18)
    { kind: "ref", find: [/<(?:Picture|Video|Audio) (?:\d+|\?)>/g, 0],
        after: (h) => / (?:in|from) $/.test(h) && DEF_IN_RE.test(h),
        when: (h, text, at, c) => secAt(text, at) === "subject_definitions" && c.refs.some((r) => r.kind === "Picture" || r.kind === "Video"),
        items: (p, c) => {
            const lineStart = c.text.lastIndexOf("\n", p.start - 1) + 1;
            if (DEF_IN_RE.test(c.text.slice(lineStart, p.start))) {
                // each wired picture and video, with the subject that already uses it
                const usedBy = (tag) => [...c.text.matchAll(/^(<Subject \d+>) is [^\n]*/gm)].filter((m) => m.index !== lineStart && m[0].includes(tag)).map((m) => m[1]);
                const list = c.refs.filter((r) => r.kind === "Picture" || r.kind === "Video");
                return { title: "Shown in", items: list.length ? list.map((r) => { const u = usedBy(r.tag); return { label: cur(r.tag, r.tag === p.value), detail: [r.tag === p.value ? "Current" : "", r.name, u.length ? `used by ${u.join(", ")}` : ""].filter(Boolean).join(" · "), thumb: r.thumb, insert: r.tag }; }) : notWired("pictures or videos") };
            }
            const kind = p.value.match(/<(\w+)/)[1], list = c.refs.filter((r) => r.kind === kind);
            return { title: kind, items: list.length ? list.map((r) => ({ label: cur(r.tag, r.tag === p.value), detail: (r.tag === p.value ? "Current · " : "") + r.name, thumb: r.thumb, insert: r.tag })) : notWired(`${kind.toLowerCase()}s`) };
        } },
    // "the camera pushes in …"; Tab after "the camera " in a shot: the moves, then amplitude and speed (R19)
    { kind: "camera", find: [CAM_RE, 0],
        after: (h) => /\b[Tt]he camera $/.test(h),
        when: (h, text, at) => inShot(h, text, at) && !/At \d{2}:\d{2}\.\d{3}, the camera $/.test(h),
        items: (p) => {
            if (p.value === "…") return { title: "Camera move", items: cameraGrouped(([name, phrase, amp]) => amp
                ? { label: name, detail: `the camera ${phrase} …`, icon: "\u{1F3A5}", sub: () => CAM_VARIANTS.map((v) => ({ label: `the camera ${phrase}${v}`, icon: "\u{1F3A5}", insert: `${phrase}${v}` })) }
                : { label: name, detail: `the camera ${phrase}`, icon: "\u{1F3A5}", insert: phrase }) };
            const { mv, variant } = camMove(p.value) || { mv: CAMERA[0], variant: "" }, cap = capAs(p.value);
            return { title: mv[0], items: [
                ...(mv[2] ? CAM_VARIANTS.map((v) => ({ label: cur(`the camera ${mv[1]}${v}`, v === variant), detail: v === variant ? "Current" : "", icon: "\u{1F3A5}", insert: cap(`the camera ${mv[1]}${v}`) })) : []),
                { label: "Other moves", icon: "\u{1F3A5}", sub: () => cameraGrouped(([n, ph, amp]) => ({ label: n, detail: `the camera ${ph}`, icon: "\u{1F3A5}", insert: cap(`the camera ${ph}${amp ? variant : ""}`) })) }] };
        } },
    // "<Subject 3>"; Tab after "a close-up of " / "establishes " / "The target video shows ": who (R20)
    { kind: "subject", find: [/<Subject \d+>/g, 0],
        after: (h, refMode = true) => refMode && SUBJ_ANCHOR_RE.test(h),
        when: (h, text, at, c) => !inDialogue(text, at) && (/<Subject \d+>/.test(text) || c.chars.length > 0),
        items: (p, c) => p.value === "…" ? whoItems(p, c) : subjectItems(p, c) },
    // Tab after "in " / "from " in a shot or the summary: one list for both words (R18, R21)
    { kind: "scene", after: (h) => /\b(?:in|from) $/.test(h),
        when: (h, text, at) => (SHOT_LINE_RE.test(h) || secAt(text, at) === "summary") && !inDialogue(text, at),
        items: (p, c) => ({ title: "In / from", items: sceneItems(c.text, p.start, c) }) },
    // Tab after "the shot's keyframe corresponds to " / "the shot ends on ": the official frame anchors (ref guide 5.3)
    { kind: "anchor", after: (h) => /\b(?:corresponds to|ends on) $/.test(h), when: inShot,
        items: (p, c) => ({ title: "Picture", items: pictureItems(c.text, p.start, c) }) },
    // "(S1)": the speakers, a new one, or all of them together
    { kind: "speaker", find: [/\(S\d+(?:,\s*S\d+)*\)/g, 0],
        items: (p, c) => {
            const s = scan(c.text, c.chars), list = [...s.speakers].sort((a, b) => a - b), all = `(${list.map((n) => "S" + n).join(",")})`;
            return { title: "Speaker", items: [
                ...list.map((n) => ({ label: cur(`(S${n})`, `(S${n})` === p.value), detail: `(S${n})` === p.value ? "Current" : c.chars.find((ch) => ch.speaker === n)?.name || "", icon: "\u{1F5E3}", insert: `(S${n})` })),
                { label: `(S${s.nextSpeaker})`, detail: "New speaker", icon: "\u{1F5E3}", insert: `(S${s.nextSpeaker})` },
                ...(list.length >= 2 ? [{ label: all, detail: "Speak together", icon: "\u{1F465}", insert: all }] : [])] };
        } },
    // "fully_preserved -": the markers of a subject, picture or video, or of an audio
    { kind: "marker", find: [new RegExp(`(?<=: )(${MARKER_SRC})(?= -)`, "g"), 0],
        items: (p, c) => { const w = /^<Audio/.test(c.text.slice(c.text.lastIndexOf("\n", p.start) + 1, p.start)) ? "audioMarker" : "marker"; return { title: "Marker", items: wordRows(w, p.value) }; } },
    // "[reference generation + …]": each task type switches on or off
    { kind: "tasks", find: [/^\[[a-z][a-z +]*\]/gm, 0],
        items: (p) => {
            const have = new Set(p.value.slice(1, -1).split(/\s*\+\s*/));
            const toggled = (t) => { const n = new Set(have); n.has(t) ? n.delete(t) : n.add(t); return `[${TASK_ORDER.filter((x) => n.has(x)).join(" + ") || "reference generation"}]`; };
            return { title: "Task types (select to switch on or off)", items: TASK_ORDER.map((t) => ({ label: `${have.has(t) ? "☑" : "☐"} ${t}`, icon: "\u{1F3F7}", insert: toggled(t) })) };
        } },
    // "At 00:03.000": earlier or later, kept between the shots around it
    { kind: "time", find: [/(?<=At )\d{2}:\d{2}\.\d{3}/g, 0],
        items: (p, c) => {
            const sec = parseTime(p.value), times = [...c.text.matchAll(/\[Shot (\d+)\] At (\d{2}):(\d{2}(?:\.\d+)?)/g)].map((m) => +m[2] * 60 + parseFloat(m[3]));
            const prev = Math.max(0, ...times.filter((t) => t < sec)), next = Math.min(c.duration ?? Infinity, ...times.filter((t) => t > sec));
            const opt = (d) => { const t = Math.round((sec + d) * 1000) / 1000; return { label: `${d > 0 ? "+" : "−"}${Math.abs(d)} s → ${fmtTime(t)}`, detail: t <= prev || t >= next ? "⚠ Out of order" : "", icon: "⏱", insert: fmtTime(t) }; };
            return { title: `Time, ${fmtTime(prev)} to ${Number.isFinite(next) ? fmtTime(next) : "end"}`, items: [
                { label: "Type a time…", detail: "For example 3.5 or 1:05", icon: "⌨", action: (m) => m.ask("Time", fmtTime(sec), (val) => { const t = parseTime(val); if (t != null) m.choose({ insert: fmtTime(t) }); else m.close(); }) },
                ...[0.5, 1, -0.5, -1, 0.1, -0.1].map(opt)] };
        } },
    // "the shot cuts to": the cut phrases, the one of the task type first
    { kind: "cut", find: [new RegExp(CUT_SRC, "g"), 0],
        items: (p, c) => { const first = MODES[c.mode ?? modeOf(c.text)].cut, cap = capAs(p.value);
            const rows = wordRows("cut", p.value, (w) => ({ insert: cap(w) })); return { title: "Cut", items: [rows[CUTS.indexOf(first)], ...rows.filter((_, i) => CUTS[i] !== first)] }; } },
    // "Cinematic"
    { kind: "style", find: [new RegExp(`\\b(?:${STYLE_SRC})\\b`, "g"), 0], word: "style" },
    // "close-up": the official sizes; "a" / "an" changes with it
    { kind: "size", find: [new RegExp(`\\b(?:${SIZE_SRC})\\b`, "g"), 0],
        items: (p, c) => {
            const art = c.text.slice(Math.max(0, p.start - 4), p.start).match(/\b([Aa]n?) $/), cap = capAs(p.value);
            const withArt = (x) => { const a = /^[aeiou]/i.test(x) ? "an" : "a"; return (/^A/.test(art[1]) ? a[0].toUpperCase() + a.slice(1) : a) + " " + x; };
            return { title: "Shot size", items: wordRows("size", p.value, (x) => (art ? { edit: { start: p.start - art[0].length, end: p.end, text: withArt(x) } } : { insert: cap(x) })) };
        } },
    // the "in" / "from" of a definition: how closely the reference is followed
    { kind: "bind", find: [/(?<=^<Subject \d+> is [^\n<]*?)(?<!\bcomes) (?:in|from)(?= <(?:Picture|Video) \d+>)/gm, 0],
        hit: (m, s, e, pos) => (pos > s && pos <= e ? { start: s + 1, end: e, value: m[0].trim() } : null),
        items: (p, c) => ({ title: `How closely to follow ${c.text.slice(p.end).match(/^ (<(?:Picture|Video) \d+>)/)?.[1] || "the reference"}`, items: wordRows("bind", p.value) }) },
    // "says" / "exclaims" before a line (not the voiceover phrase)
    { kind: "verb", find: [new RegExp(`\\b(?:${VERB_SRC})\\b(?! in an off-screen voiceover)(?=[^\\n]{0,240}?<d>)`, "g"), 0],
        items: (p) => ({ title: "How it is said", items: wordRows(/together$/.test(p.value) ? "groupVerb" : "verb", p.value) }) },
    // "<Video 1> is …": what the video is for
    { kind: "videorole", find: [/^<Video \d+> is [^\n]*/gm, 0],
        hit: (m, s, e, pos) => (pos >= s && pos <= e && pos > m.index + m[0].indexOf(">") + 1 ? { start: s, end: e, value: m[0] } : null),
        items: (p, c) => {
            const tag = p.value.match(/^<Video \d+>/)[0], now = p.value.replace(/\s+$/, "");
            return { title: `What ${tag} is for`, items: Object.entries(VIDEO_ROLES).map(([k, r]) => ({ label: cur(r.label, r.def(tag) === now), detail: r.def(tag) === now ? "Current" : `Task type: ${r.task}`, icon: "\u{1F39E}",
                action: (m) => { c.roles[tag] = k; m.choose({ insert: r.def(tag) }); } })) };
        } },
    // Tab after "<" (or the start of a tag name: "<Sub", "<Pic"): the tags that fit
    { kind: "tag", start: TAG_RE, loose: true,
        items: (p, c) => ({ title: "Tags", items: tagItems(c.text, p.start, c) }) },
];

// The choices of a place: { title, items }, or null.
function choicesFor(p, ctx) {
    const pl = PLACES.find((x) => x.kind === p.kind);
    if (!pl) return null;
    if (pl.word) return { title: WORDS[pl.word].title, items: wordRows(pl.word, p.value) };
    return pl.items(p, ctx);
}
// The written value at pos: { kind, start, end, value }, or null.
function placeAt(text, pos) {
    for (const pl of PLACES) {
        if (!pl.find) continue;
        const [re, group] = pl.find;
        re.lastIndex = 0;
        let m;
        while ((m = re.exec(text))) {
            const s = group ? m.index + m[0].indexOf(m[group]) : m.index, e = s + m[group].length;
            const t = pl.hit ? pl.hit(m, s, e, pos) : pos >= s && pos <= e ? { start: s, end: e, value: m[group] } : null;
            if (t) return { kind: pl.kind, ...t };
            if (m.index > pos) break;
        }
    }
    return null;
}
// A selected value with choices (after an insert or a Tab): a written value that is exactly the selection,
// or a selected "…" right after a place's lead-in.
function selectedPlace(text, s, e, refMode) {
    if (e <= s) return null;
    const p = placeAt(text, s);
    if (p && p.start === s && p.end === e) return p;
    if (text.slice(s, e) !== "…") return null;
    const h = text.slice(text.lastIndexOf("\n", s - 1) + 1, s);
    const pl = PLACES.find((x) => x.after && x.find && x.after(h, refMode));
    return pl ? { kind: pl.kind, start: s, end: e, value: "…" } : null;
}

// ---- the filter: one for every list. VS Code: "the filter text is matched against the leading word (prefix)".
// 2: the item's text (what it writes, or its label) starts with what was typed; 1: one of its words does
// (label or detail); 0: neither. "<" and ">" are left out, so "<Sub" and "Sub" match "<Subject 1>".
const normQ = (s) => (s || "").toLowerCase().replace(/[<>]/g, "").replace(/^● /, "");
function matchScore(it, q) {
    const ql = normQ(q);
    if (!ql) return 2;
    if ([plainOf(typeof it.insert === "string" ? it.insert : ""), it.filterText, it.label].some((x) => x && normQ(x).startsWith(ql))) return 2;
    return `${it.label} ${it.detail || ""}`.toLowerCase().split(/[^a-z0-9_'-]+/).some((w) => w && w.startsWith(ql)) ? 1 : 0;
}
const tagMatch = (it, q) => matchScore(it, q) >= 1;
// The items that fit what was typed (null: none fit, or one is written in full). An item with variants (a
// camera move) stands for itself while it is being typed, for its variants once typed past.
function filterItems(items, q, min = 2) {
    if (!q) return items.some((it) => !it.header) ? items : null;
    const ql = q.toLowerCase(), seen = new Set(), out = [];
    for (const it of items) {
        if (it.header) continue;
        const group = it.sub ? leavesOf([it]) : [it], lead = group[0];
        if (!lead || typeof lead.insert !== "string") continue;
        if (group.some((x) => plainOf(x.insert).toLowerCase() === ql)) return null; // written in full
        const hits = it.sub && ql.startsWith(plainOf(lead.insert).toLowerCase()) ? group.filter((x) => matchScore(x, q) >= min)
            : matchScore(lead, q) >= min || matchScore(it, q) >= min ? [it] : [];
        for (const x of hits) { const k = plainOf(x.insert ?? lead.insert); if (!seen.has(k)) { seen.add(k); out.push(x); } }
    }
    return out.length ? out : null;
}
// The @ menu search: every item at every level whose words start with what was typed.
function searchAll(items, q, path = "", depth = 0) {
    const out = [];
    for (const it of items) {
        if (it.header) continue;
        const here = path ? `${path} › ${it.label}` : it.label;
        if (it.sub) {
            if (matchScore({ label: it.label }, q) >= 1) out.push({ ...it, detail: path || it.detail });
            if (depth < 3) out.push(...searchAll(it.sub(), q, here, depth + 1));
        } else if (matchScore(it, q) >= 1) out.push({ ...it, detail: path ? `${path}${it.detail ? " · " + it.detail : ""}` : it.detail });
    }
    if (depth) return out;
    const seen = new Set();
    return out.filter((x) => { const k = x.sub ? "menu:" + x.label + x.detail : x.insert ?? x.label; if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 60);
}

// ---- the cues for the place whose lead-in (or item start) is right before pos, filtered by what was typed
// since. { start, end, title, rows, all, min } or null (all: the whole list; min: how strictly typing filters it).
// The Tab menu shows them first; a row taken replaces start..end.
function tabAt(text, pos, ctx = {}) {
    const c = { refs: [], chars: [], duration: null, roles: {}, wired: "T2VA", ...ctx, text };
    c.mode = modeOf(text, c.wired);
    if (/^[\w<]/.test(text.slice(pos))) return null; // inside a word, or right before a tag: nothing
    const lineStart = text.lastIndexOf("\n", pos - 1) + 1;
    for (let at = pos; at >= Math.max(lineStart, pos - 48); at--) {
        if (at < pos && !/\s/.test(text[at - 1])) continue;
        const q = text.slice(at, pos), h = text.slice(lineStart, at);
        for (const pl of PLACES) {
            if (!pl.after || !pl.after(h) || !pl.when(h, text, at, c)) continue;
            const spec = choicesFor({ kind: pl.kind, start: at, end: at, value: "…" }, c), rows = filterItems(spec.items, q);
            if (rows) return { start: at, end: pos, title: spec.title, rows, all: spec.items, min: 2 };
        }
    }
    for (const pl of PLACES.filter((x) => x.start)) {
        const t = text.slice(lineStart, pos).match(pl.start);
        if (!t) continue;
        const at = pos - t[2].length, spec = choicesFor({ kind: pl.kind, start: at, end: at, value: "" }, c), rows = spec.items.filter((it) => tagMatch(it, t[2]));
        if (rows.length && !rows.some((it) => plainOf(it.insert) === t[2])) return { start: at, end: pos, title: spec.title, rows, all: spec.items, min: 1 };
    }
    return null;
}

// ---- the "who" list of a subject place
function subjectItems(p, c) {
    const s = scan(c.text, c.chars);
    return { title: "Subject", items: [
        ...[...s.subjects.keys()].sort((a, b) => a - b).map((n) => ({ label: cur(`<Subject ${n}>`, `<Subject ${n}>` === p.value), detail: `<Subject ${n}>` === p.value ? "Current" : c.chars.find((ch) => ch.subject === n)?.name || "", icon: "\u{1F464}", insert: `<Subject ${n}>` })),
        { label: `<Subject ${s.nextSubject}>`, detail: "New subject", icon: "\u{1F464}", insert: `<Subject ${s.nextSubject}>` }] };
}
// "a close-up of …": who the shot shows, written as the official example does: the label, the speaker ID
// (the one who speaks in this shot, or on the cut sentence before any speech), then the look or a reminder
// ("<Subject 4> (S2), the young man in the dark-grey hoodie from Shot 1, ")
function whoItems(p, c) {
    const { text, chars } = c, s = scan(text, chars);
    const shots = bodyShots(text), here = shots.filter((x) => x.start <= p.start).pop();
    const spoken = new Set(here ? [...text.slice(here.start, here.end).matchAll(/\((S\d+(?:,\s*S\d+)*)\)(?:(?!\(S\d)[^.!?\n])*?<d>/g)]
        .flatMap((m) => m[1].split(/,\s*/).map((x) => +x.slice(1))) : []);
    const opening = here && !/[.!?](\s|$)/.test(text.slice(here.start, p.start).replace(/\d\.\d/g, "")); // the cut sentence
    const who = (n) => {
        const tag = `<Subject ${n}>`, sx0 = s.subjectSpeaker.get(n);
        const sx = sx0 != null && (spoken.has(sx0) || (opening && !spoken.size)) ? sx0 : null;
        const first = shots.find((x) => text.slice(x.start, x.end).includes(tag))?.n ?? null;
        const intro = here && introPhrase(subjectInfo(text, n, chars), first, here.n);
        return { head: `${tag}${sx != null && here ? ` (S${sx})` : ""}`, intro: intro ? intro.trimEnd() + " " : "" };
    };
    return { title: "Who", items: [
        ...[...s.subjects.keys()].sort((a, b) => a - b).map((n) => {
            const w = who(n);
            return { label: w.head, detail: (w.intro.replace(/^,\s*|,\s*$/g, "") || chars.find((ch) => ch.subject === n)?.name || "").slice(0, 60), icon: "\u{1F464}", insert: w.head + w.intro };
        }),
        { label: `<Subject ${s.nextSubject}>`, detail: "New subject", icon: "\u{1F464}", insert: `<Subject ${s.nextSubject}>` }] };
}

// ================================================================ 9. THE @ CATALOGUE
// What the @ menu lists: the problems, the suggestions for the place before the @ (first: the NEXT piece),
// then the categories. The categories show the WORDS lists and the wired references; a word added to a
// WORDS list shows up here by itself.
// To add a category: add a row to `root` with sub: () => its rows.
function atMenu(ctx) {
    const { refs, text, before, chars, duration } = ctx;
    const wired = ctx.wired ?? (ctx.refMode ? "Ref2VA" : modeOfNotes(refs));
    const mode = ctx.mode ?? modeOf(ctx.plain ?? text, wired), M = MODES[mode], isRef = !!M.ref;
    const cutsFor = [M.cut, ...CUTS.filter((x) => x !== M.cut)];
    const s = scan(text, chars), c = context(before), L = lastLang();
    const pics = refs.filter((r) => r.kind === "Picture"), vids = refs.filter((r) => r.kind === "Video"), auds = refs.filter((r) => r.kind === "Audio");
    const charOf = (subject) => chars.find((x) => x.subject === subject);
    const spName = (n) => chars.find((x) => x.speaker === n)?.name || "";
    const plain = ctx.plain ?? text, pos = before.length;
    const spoke = (n) => new RegExp(`\\(S${n}(?:,|\\))[^<]*<d>`).test(before);
    const kindList = (list, kind, icon) => list.length ? list.map((r) => refItem(r, mode))
        : [{ label: `<${kind} 1>`, detail: "Not wired. Connect a References node.", icon, insert: `<${kind} 1>` }];
    const timeHint = () => {
        const a = s.lastTime ? fmtTime(s.lastTime.sec) : null, b = duration ? fmtTime(duration) : null;
        return a && b ? `Use a time from ${a} to ${b}` : a ? `Use a time after ${a}` : b ? `Use a time before ${b}` : "Type @3.5 for At 00:03.500";
    };
    const timeWarn = (sec) => s.lastTime && sec <= s.lastTime.sec ? `⚠ not after Shot ${s.lastTime.shot} (${fmtTime(s.lastTime.sec)})`
        : duration && sec >= duration ? `⚠ past the video end (${fmtTime(duration)})` : "";
    const nextShotItem = (cut = M.cut) => s.nextShot === 1
        ? { label: "[Shot 1]", detail: "First shot. No time. Style first.", icon: "\u{1F3AC}", insert: "[Shot 1] " }
        : { label: `[Shot ${s.nextShot}] At …, ${cut}`, detail: timeHint(), icon: "\u{1F3AC}", insert: `[Shot ${s.nextShot}] At ${CARET}${fmtTime(s.lastTime ? s.lastTime.sec : 0)}${SEL_END}, ${cut} ` };
    // a character's look the first time it is named in the current shot (official order), else nothing
    const shotsP = bodyShots(plain), curShot = shotsP.filter((x) => x.start <= pos).pop();
    const introFor = (ch) => {
        const tag = `<Subject ${ch.subject}>`;
        if (!curShot || plain.slice(curShot.start, pos).includes(tag)) return "";
        return introPhrase(ch, shotsP.find((x) => plain.slice(x.start, x.end).includes(tag))?.n ?? null, curShot.n)?.trimEnd() ?? "";
    };
    const say = (ch, n) => speechTail(ch, n, L, !spoke(n), mode);

    // ---- suggested here: what fits right before the @
    const suggested = [];
    const next = !c.insideD && nextAt(plain, pos, { chars, duration, wired });
    if (next) suggested.push({ label: next.title, detail: stripMarks(next.text).trim().split(/\s+/).slice(0, 6).join(" ") + " …", icon: "➔", action: (m) => m.applyPrediction() });
    if (c.insideD) suggested.push(...wordRows("control"));
    if (c.subject) {
        const sp = s.subjectSpeaker.get(c.subject) ?? s.nextSpeaker, ch = charOf(c.subject), who = ch?.name || `Subject ${c.subject}`, line = `(S${sp})${say(ch, sp)}`;
        suggested.push({ label: stripMarks(line.replace(CARET, "…")), detail: `${who} speaks`, icon: "\u{1F4AC}", insert: line },
            { label: `(S${sp})`, detail: `${who}'s speaker ID`, icon: "\u{1F5E3}", insert: `(S${sp})` });
    }
    if (c.speaker && !c.speaker.includes(",")) {
        const n = +c.speaker.slice(1), tail = say(chars.find((x) => x.speaker === n), n).trimStart();
        suggested.push({ label: stripMarks(tail.replace(CARET, "…")), detail: "Spoken dialogue", icon: "\u{1F4AC}", insert: tail },
            { label: "says in an off-screen voiceover: …", detail: "Voiceover. Lips stay closed.", icon: "\u{1F3A7}", insert: VO(L) });
    } else if (c.speaker) {
        suggested.push({ label: `speak together${M.say} <d>[${L}] …</d>`, detail: "Spoken together (click the verb for sing or shout)", icon: "\u{1F4AC}", insert: `speak together${M.say} ${dlg()}` });
    }
    if (c.task) {
        for (const t of TASKS) if (!c.task.includes(t)) suggested.push({ label: `+ ${t}`, detail: "Add a task type", icon: "➕", insert: ` + ${t}` });
        suggested.push({ label: "]", detail: "Close the task list", icon: "✓", insert: "] " });
    }
    if (c.shot === 1) suggested.push(...STYLES.map((st) => ({ label: `${st}, `, detail: "Style comes first in Shot 1", icon: "\u{1F3A8}", insert: `${st}, ` })));
    const problems = (ctx.problems || []).filter((d) => d.sev !== "info").slice(0, 5).map((d) => ({
        label: d.msg, detail: d.fix ? `Enter: ${d.fix.label}` : "Enter: go to the problem", icon: SEV_ICON[d.sev], problem: true, action: (m) => m.fixProblem(d) }));

    // ---- an empty prompt: every task type, each writing its whole prompt (base guide 2, ref guide); the wired one first
    const lastShot = Math.max(1, s.lastShot), secs = duration ? duration.toFixed(2) : null, S = secs ?? `${CARET}S.SS${SEL_END}`;
    const emptyPrompt = !plain.replace(/@\S*/, "").trim();
    const clone = () => JSON.parse(JSON.stringify(chars));
    const withCaret = (x) => (x.includes(CARET) ? x : x.includes("[Shot 1] ") ? x.replace("[Shot 1] ", `[Shot 1] ${CARET}`) : x.replace("…", `${CARET}…${SEL_END}`));
    const baseTask = (k) => withCaret(autoBase("", { refs, chars: clone(), duration, mode: k }));
    const keyframeLines = MODE_ORDER.filter((k) => MODES[k].frame).map((k) => ({ label: MODES[k].label, mode: k, icon: "\u{1F5BC}", top: !emptyPrompt,
        detail: k === "I2VA" ? MODES[k].detail : `Last frame at ${secs ?? "S.SS"} s, Shot ${lastShot}`, insert: emptyPrompt ? baseTask(k) : MODES[k].frame(lastShot, S) }));
    if (emptyPrompt) suggested.unshift(...MODE_ORDER.map((k) => ({ label: MODES[k].label, detail: `${MODES[k].detail}; all sections`, mode: k,
        icon: k === "Ref2VA" ? "\u{1F4D6}" : MODES[k].frame ? "\u{1F5BC}" : "\u{1F4DD}",
        insert: k === "Ref2VA" ? withCaret(autoRef("", { refs, chars: clone(), roles: { ...(ctx.roles || {}) } })) : baseTask(k) })).sort((a, b) => (b.mode === wired) - (a.mode === wired)));

    // ---- the categories
    const speakers = [...s.speakers].sort((a, b) => a - b);
    const character = (ch) => {
        const pic = refs.find((r) => r.tag === ch.picture), set = (f) => (m) => { f(); m.closeAndKeepText(); };
        const head = `<Subject ${ch.subject}> (S${ch.speaker})${introFor(ch)}`;
        return { label: ch.name, detail: `<Subject ${ch.subject}> (S${ch.speaker})${ch.picture ? " · " + ch.picture : ""}`, icon: "\u{1F9D1}", thumb: pic?.thumb, sub: () => [
            { label: `<Subject ${ch.subject}>${introFor(ch)}`, detail: introFor(ch) ? `${ch.name}, first time in this shot` : ch.name, icon: "\u{1F9D1}", insert: `<Subject ${ch.subject}>${introFor(ch)} ` },
            { label: stripMarks(`${head}${say(ch, ch.speaker)}`.replace(CARET, "…")), detail: `${ch.name} speaks (${L})`, icon: "\u{1F4AC}", insert: `${head}${say(ch, ch.speaker)}` },
            { label: `<Subject ${ch.subject}> (S${ch.speaker}) says in an off-screen voiceover: …`, detail: `${ch.name}, voiceover`, icon: "\u{1F3A7}", insert: `<Subject ${ch.subject}> (S${ch.speaker}) ${VO(L)}` },
            { label: `(S${ch.speaker})`, detail: `${ch.name}'s voice`, icon: "\u{1F5E3}", insert: `(S${ch.speaker})` },
            ...(ch.picture ? [{ label: ch.picture, detail: `${ch.name}'s picture`, icon: "\u{1F5BC}", thumb: pic?.thumb, insert: ch.picture }] : []),
            { label: "Change details", detail: `the ${ch.desc || "…"}`, icon: "✏", sub: () => [
                { label: "Change description…", detail: ch.desc ? `the ${ch.desc}` : "For example: young woman", icon: "✏", action: (m) => m.ask("Description", ch.desc || "young woman", (v) => { ch.desc = v; m.closeAndKeepText(); }, true) },
                { label: "Change traits…", detail: ch.traits || "For example: long dark hair", icon: "✏", action: (m) => m.ask("Traits (optional)", ch.traits || "long dark hair, a blue cardigan", (v) => { ch.traits = v; m.closeAndKeepText(); }, true, true) },
                { label: "Change picture", detail: ch.picture || "No picture", icon: "\u{1F5BC}", sub: () => [
                    ...pics.map((r) => ({ label: cur(r.tag, r.tag === ch.picture), detail: r.tag === ch.picture ? "Current" : r.name, thumb: r.thumb, action: set(() => { ch.picture = r.tag; }) })),
                    { label: cur("No picture", !ch.picture), icon: "—", action: set(() => { ch.picture = null; }) }] },
                { label: "Change voice", detail: ch.voice || "No voice", icon: "\u{1F50A}", sub: () => [
                    ...auds.map((r) => ({ label: cur(r.tag, r.tag === ch.voice), detail: r.tag === ch.voice ? "Current" : r.name, icon: "\u{1F50A}", action: set(() => { ch.voice = r.tag; }) })),
                    { label: cur("No voice", !ch.voice), icon: "—", action: set(() => { ch.voice = null; }) }] },
                { label: "Change kind", detail: kindOf(ch) === "place" ? "Place (\"featuring\")" : "Person, animal or object", icon: "✏", sub: () => [
                    { label: cur("Person, animal or object", kindOf(ch) !== "place"), detail: "Defined \"with\" its traits", icon: "\u{1F9D1}", action: set(() => { ch.kind = "being"; }) },
                    { label: cur("Place", kindOf(ch) === "place"), detail: "Defined \"featuring\" its details", icon: "\u{1F3E0}", action: set(() => { ch.kind = "place"; }) }] },
                { label: "Rename…", detail: ch.name, icon: "✏", action: (m) => m.ask(`Rename ${ch.name}`, ch.name, (name) => { ch.name = name; m.closeAndKeepText(); }, true) },
                { label: "Remove character", detail: "The text stays as it is", icon: "✕", sep: true, action: set(() => { chars.splice(chars.indexOf(ch), 1); }) },
            ] },
        ] };
    };
    const voiceover = (n, detail) => ({ label: `(S${n}) says in an off-screen voiceover: …`, detail, icon: "\u{1F3A7}", insert: `(S${n}) ${VO(L)}` });
    const retLines = (label, extra, list) => ({ label, ...extra, sub: () => list.map(([m, d]) => ({ label: m, detail: d, icon: "✓", insert: extra.write(m) })) });
    const subjectsAll = [...s.subjects.keys()].sort((a, b) => a - b);

    const root = [
        { label: "Sections auto", icon: "⚙", action: (m) => m.autoSections(), detail: isRef ? "Writes definitions, task types, retention" : "Writes the sections and the frame line" },
        { label: "Picture", detail: pics.length ? `${pics.length} wired` : "None wired", icon: "\u{1F5BC}", sub: () => kindList(pics, "Picture", "\u{1F5BC}") },
        { label: "Character", detail: chars.length ? chars.map((x) => x.name).join(", ") : "Name someone once, use again", icon: "\u{1F9D1}", sub: () => [
            ...chars.map(character),
            { label: "Add character…", detail: `Name, picture, description, traits${auds.length ? ", voice" : ""}`, icon: "➕", action: (m) => m.newCharacter(s.nextSubject, s.nextSpeaker) }] },
        { label: "Dialogue", detail: `<d>[${L}] …</d>, voiceover`, icon: "\u{1F4AC}", sub: () => [
            { label: `<d>[${L}] …</d>`, detail: "Select [language] in the text to change", icon: "\u{1F4AC}", insert: dlg(L) },
            { label: "Other languages", icon: "\u{1F310}", sub: () => langsOrdered().map((l) => ({ label: `<d>[${l}] …</d>`, detail: l === L ? "Last used" : "", icon: "\u{1F4AC}", insert: dlg(l), lang: l })) },
            { label: "Voiceover", detail: "Off-screen voice, lips closed", icon: "\u{1F3A7}", sub: () => [...speakers.map((n) => voiceover(n, spName(n))), voiceover(s.nextSpeaker, "New speaker")] },
            ...wordRows("control"),
            { label: WORDS.continuity.title, detail: "Audio carries across a cut", icon: WORDS.continuity.icon, sub: () => wordRows("continuity") },
        ] },
        { label: "Speaker", detail: `(S1)… next (S${s.nextSpeaker})`, icon: "\u{1F5E3}", sub: () => [
            ...speakers.map((n) => ({ label: `(S${n})`, detail: spName(n) || "Speaker", icon: "\u{1F5E3}", insert: `(S${n})` })),
            { label: `(S${s.nextSpeaker})`, detail: "New speaker. Same ID in every shot.", icon: "\u{1F5E3}", insert: `(S${s.nextSpeaker})` },
            ...(speakers.length >= 2 ? [{ label: `(${speakers.map((n) => "S" + n).join(",")})`, detail: "Speak or sing together", icon: "\u{1F465}", insert: `(${speakers.map((n) => "S" + n).join(",")})` }] : []),
            { label: "off-screen", detail: "Same speaker, heard but not seen", icon: "\u{1F648}", insert: "off-screen" }] },
        { label: "Subject", detail: `next <Subject ${s.nextSubject}>`, icon: "\u{1F464}", sub: () => [
            ...[...s.subjects].sort((a, b) => a[0] - b[0]).map(([n, d]) => ({ label: `<Subject ${n}>`, detail: charOf(n)?.name || d, icon: "\u{1F464}", insert: `<Subject ${n}>` })),
            { label: `<Subject ${s.nextSubject}>`, detail: "New subject", icon: "\u{1F464}", insert: `<Subject ${s.nextSubject}>` }] },
        { label: "Shot and time", detail: s.nextShot === 1 ? "[Shot 1]" : `[Shot ${s.nextShot}] At …  ·  @3.5 = 3.5 s`, icon: "\u{1F3AC}", sub: () => [
            nextShotItem(),
            ...(s.nextShot > 1 ? [{ label: "Other cuts", detail: "Cross-dissolve, fade, wipe and more", icon: "\u{1F3AC}", sub: () => cutsFor.map((cut) => nextShotItem(cut)) }] : []),
            { label: "At …", detail: timeHint(), icon: "⏱", insert: `At ${CARET}${fmtTime(s.lastTime ? s.lastTime.sec : 0)}${SEL_END}, ` },
            ...(duration ? [{ label: `Video end ${fmtTime(duration)}`, detail: "From the length on the H3 node", icon: "⏹", insert: fmtTime(duration) }] : []),
            { label: "Cut phrases", detail: CUT_HINT, icon: WORDS.cut.icon, sub: () => cutsFor.map((x) => ({ label: x, icon: WORDS.cut.icon, insert: x + " ", cap: true })) },
            { label: "Shot sizes", detail: "Close-up, medium shot …", icon: WORDS.size.icon, sub: () => wordRows("size", null, (w) => ({ insert: `${/^[aeiou]/.test(w) ? "an" : "a"} ${w} of `, cap: true })) }] },
        { label: "Camera", detail: "Push in, pan, tilt, amplitude, speed", icon: WORDS.camera.icon, sub: () => cameraGrouped(([name, phrase, amp]) => amp
            ? { label: name, detail: `the camera ${phrase} …`, icon: WORDS.camera.icon, sub: () => CAM_VARIANTS.map((v) => ({ label: `the camera ${phrase}${v}`, icon: WORDS.camera.icon, insert: `the camera ${phrase}${v}`, cap: true })) }
            : { label: name, detail: `the camera ${phrase}`, icon: WORDS.camera.icon, insert: `the camera ${phrase}`, cap: true }) },
        { label: "Style", detail: "Cinematic, 2D-animated …", icon: WORDS.style.icon, sub: () => [
            ...STYLES.map((st) => ({ label: st, detail: "Style at the start of [Shot 1]", icon: WORDS.style.icon, insert: `${st}, ` })),
            { label: "The target video is in … style.", detail: "Style line before [Shot 1], reference mode", icon: WORDS.style.icon, insert: `The target video is in ${CARET} style.` }] },
        { label: "On-screen text", detail: 'reading "…"', icon: "\u{1F524}", sub: () => [
            { label: 'reading "…"', detail: "Visible text, kept in its own language", icon: "\u{1F524}", insert: `reading "${CARET}"` },
            { label: '"…"', detail: "Quoted on-screen text", icon: "\u{1F524}", insert: `"${CARET}"` }] },
        { label: "Sections", detail: "Soundscape, music, N/A …", icon: "§", sub: () => [
            { label: "integrated_multimodal_description:", detail: SECTION_HINT.integrated_multimodal_description, icon: "§", insert: `integrated_multimodal_description: [Shot 1] ${CARET}` },
            { label: "overall_soundscape:", detail: SECTION_HINT.overall_soundscape, icon: "§", insert: isRef ? "overall_soundscape:\n" : "overall_soundscape: " },
            { label: "non_diegetic_music:", detail: SECTION_HINT.non_diegetic_music, icon: "§", insert: isRef ? "non_diegetic_music:\n" : "non_diegetic_music: " },
            { label: "N/A", detail: "No music, or complete silence", icon: "§", insert: "N/A" },
            ...["subject_definitions", "summary", "retention_analysis", "detailed_description"].map((x) => ({ label: `${x}:`, detail: "Reference mode", icon: "§", insert: `${x}:\n` }))] },
        { label: "First and last frame", detail: "Alignment line at the top", icon: "\u{1F5BC}", sub: () => keyframeLines },
        { label: "Reference mode", detail: "Definitions, summary, retention, anchors", icon: "\u{1F4D6}", sub: () => [
            { label: "Definition lines", detail: "Lines for subject_definitions", icon: "\u{1F4D6}", sub: () => [
                ...pics.map((r) => ({ label: `<Subject ${s.nextSubject}> is the … in ${r.tag}.`, detail: r.name, thumb: r.thumb, insert: `<Subject ${s.nextSubject}> is the ${CARET} in ${r.tag}.` })),
                ...pics.map((r) => ({ label: `${r.tag} is the first frame of [Shot 1]…`, detail: "Picture used as a frame", thumb: r.thumb, insert: `${r.tag} is the first frame of [Shot 1], showing ${CARET}.` })),
                ...pics.map((r) => ({ label: `${r.tag} is a storyboard reference for…`, detail: "Shot planning", thumb: r.thumb, insert: `${r.tag} is a storyboard reference for [Shot 1] and [Shot 2], defining ${CARET}.` })),
                ...vids.flatMap((r) => Object.values(VIDEO_ROLES).map((role) => ({ label: role.def(r.tag), detail: `${r.name} · ${role.task}`, icon: "\u{1F39E}", insert: role.def(r.tag) }))),
                ...auds.map((r) => r.note?.startsWith("sound of")
                    ? { label: AUDIO_ROLES.track(r.tag, r.note.slice(9)), detail: r.name, icon: "\u{1F50A}", insert: AUDIO_ROLES.track(r.tag, r.note.slice(9)) }
                    : { label: AUDIO_ROLES.voice(r.tag, PH_), detail: r.name, icon: "\u{1F50A}", insert: AUDIO_ROLES.voice(r.tag, PH_SEL) })] },
            { label: "Summary task types", detail: "[reference generation] …", icon: WORDS.task.icon, sub: () => [
                ...TASKS.map((t) => ({ label: `[${t}]`, detail: "Join more with ' + '", icon: WORDS.task.icon, insert: `[${t}` })),
                ...(vids.length ? [{ label: "The target video is an edited version of <Video 1>.", detail: "After the task types, for editing", icon: "\u{1F39E}", insert: "The target video is an edited version of <Video 1>." }] : [])] },
            { label: "Retention lines", detail: "Lines for retention_analysis", icon: "✓", sub: () => [
                ...subjectsAll.map((n) => retLines(`<Subject ${n}> (appears in …)`, { detail: charOf(n)?.name || "", icon: "\u{1F464}", write: (m) => `<Subject ${n}> (appears in [Shot ${CARET}1${SEL_END}]): ${m} - ` }, VISUAL_MARKERS)),
                ...pics.map((r) => retLines(`${r.tag} ([Shot 1] first frame)`, { thumb: r.thumb, write: (m) => `${r.tag} ([Shot 1] first frame): ${m} - ` }, VISUAL_MARKERS)),
                ...vids.map((r) => retLines(`${r.tag} (…)`, { icon: "\u{1F39E}", write: (m) => `${r.tag} (${CARET}): ${m} - ` }, VISUAL_MARKERS)),
                ...auds.map((r) => retLines(`${r.tag}:`, { icon: "\u{1F50A}", write: (m) => `${r.tag}: ${m} - ` }, AUDIO_MARKERS)),
                ...[...VISUAL_MARKERS, ...AUDIO_MARKERS.slice(0, 3)].map(([m, d]) => ({ label: m, detail: d, icon: "✓", insert: m }))] },
            { label: "Frame anchors", detail: "The shot begins from <Picture N>", icon: "⚓", sub: () => !pics.length ? [{ label: "No pictures wired", detail: "Connect a References node.", icon: "⚓", action: (m) => m.close() }]
                : pics.flatMap((r) => ["the shot begins from", "the shot's keyframe corresponds to", "the shot ends on"].map((a) => ({ label: `${a} ${r.tag}`, thumb: r.thumb, insert: `${a} ${r.tag}`, cap: true }))) }] },
        { label: "Video", detail: vids.length ? `${vids.length} wired` : "None wired", icon: "\u{1F39E}", sub: () => kindList(vids, "Video", "\u{1F39E}") },
        { label: "Audio", detail: auds.length ? `${auds.length} wired` : "None wired", icon: "\u{1F50A}", sub: () => kindList(auds, "Audio", "\u{1F50A}") },
    ];
    // a time typed after @ ("@3.5", "@1:05")
    const timeItems = (sec) => {
        const t = fmtTime(sec), w = timeWarn(sec);
        return [
            { label: `At ${t},`, detail: w || "Cut time", icon: "⏱", insert: `At ${t}, ` },
            { label: `[Shot ${Math.max(2, s.nextShot)}] At ${t}, ${M.cut}`, detail: w || "Next shot", icon: "\u{1F3AC}", insert: `[Shot ${Math.max(2, s.nextShot)}] At ${t}, ${M.cut} ` },
            { label: t, detail: "Time only", icon: "⏱", insert: t },
        ];
    };
    return { suggested, root, timeItems, problems };
}

// ================================================================ 10. PROBLEMS
// The squiggles, worded per MENU_RULES.md R12. Each problem may carry its fix (Ctrl+. or a click shows it).
function diagnose(text, { refs = [], hasSource = false, duration = null, chars = [] } = {}) {
    const out = [];
    const add = (start, end, sev, msg, fix) => out.push({ start, end, sev, msg, fix });
    for (const m of text.matchAll(/<\s*d\s*\/\s*>/g)) add(m.index, m.index + m[0].length, "error", "Use </d> to close the dialogue.", { label: "Change to </d>", insert: "</d>" });
    let open = null;
    for (const m of text.matchAll(/<d>|<\/d>|<\s*d\s*\/\s*>/g)) { // <d/> counts as a close here; it has its own problem above
        if (m[0] === "<d>") { if (open != null) add(open, open + 3, "error", "Close this dialogue with </d> before the next <d>."); open = m.index; }
        else if (open == null) add(m.index, m.index + 4, "error", "Remove this </d>, or add <d> before it.");
        else open = null;
    }
    if (open != null) add(open, open + 3, "error", "Close this dialogue with </d>.");
    for (const m of text.matchAll(/<d>(?!\[[^\]\n]+\])/g)) add(m.index, m.index + 3, "error", `Add a language: <d>[${lastLang()}] …</d>.`, { label: `Add [${lastLang()}]`, insert: `<d>[${lastLang()}] ` });
    for (const m of text.matchAll(/<d>\[([^\]\n]+)\]/g))
        if (!LANGS.includes(m[1])) add(m.index + 3, m.index + 5 + m[1].length, "info", "This language is not one of the 11 stable languages.");
    if (hasSource) {
        for (const m of text.matchAll(/<(Picture|Video|Audio) (\d+)>/g)) {
            const have = refs.filter((r) => r.kind === m[1]).length;
            if (+m[2] > have) add(m.index, m.index + m[0].length, "error", `Connect ${m[1].toLowerCase()} ${m[2]} on the References node, or change this tag (${have} wired).`);
        }
    }
    for (const m of text.matchAll(/<(Picture|Video|Audio) \?>/g)) add(m.index, m.index + m[0].length, "error", "Change this tag, because its input was disconnected.");
    // Shots are checked only where they are written, not where they are mentioned ("appears in [Shot 2]").
    const D = doc(text), M = MODES[D.mode ?? "T2VA"];
    let prevN = 0, prevT = null;
    for (const s of D.shots) {
        const n = s.n, tagEnd = s.tagEnd;
        if (n !== prevN + 1) add(s.start, tagEnd, "warning", `Use the next shot number: [Shot ${prevN + 1}].`, { label: `Change to [Shot ${prevN + 1}]`, insert: `[Shot ${prevN + 1}]`, end: tagEnd });
        if (n === 2 && M.single) add(s.start, tagEnd, "info", "Use one shot unless more are asked for, because a first-and-last-frame video favors a single shot.");
        if (n === 1 && s.timed) add(s.start + s.head.indexOf("At"), s.start + s.head.length, "warning", "Remove the time, because Shot 1 starts at 0.");
        if (n > 1 && !s.timed) add(s.start, tagEnd, "warning", "Add a cut time after this tag: At MM:SS.mmm.", { label: "Add cut time", insert: `${s.head} At ${CARET}${fmtTime(prevT ?? 0)}${SEL_END},`, end: tagEnd });
        if (s.timed) {
            const t = s.time, ts = s.start + s.head.length - 9;
            if (prevT != null && t <= prevT) add(ts, ts + 9, "warning", `Use a time after the previous shot (${fmtTime(prevT)}).`);
            else if (duration && t >= duration) add(ts, ts + 9, "warning", `Use a time before the video end (${fmtTime(duration)}).`);
            prevT = t;
        }
        prevN = n;
    }
    const ret = D.sec("retention_analysis");
    if (ret) {
        const base = ret.body;
        for (const m of D.bodyOf("retention_analysis").matchAll(/ ?\(S\d+(?:,\s*S\d+)*\)/g)) add(base + m.index, base + m.index + m[0].length, "warning", "Remove the speaker ID, because retention lines do not use speaker IDs.", { label: "Remove speaker ID", insert: "" });
    }
    // a definition binds its reference with "in" (follow it closely) or "from" (follow the description)
    const defSec = D.sec("subject_definitions");
    if (defSec) {
        const body = text.slice(defSec.start, defSec.end);
        for (const m of body.matchAll(DEF_WORD_RE)) {
            const a = defSec.start + m.index + m[1].length + 1, w = /from/.test(m[2]) ? "from" : "in";
            add(a, a + m[2].length, "warning", `Write "in" or "from" before ${m[3]}, because definitions bind a reference with one of them.`, { label: `Change to "${w}"`, insert: w });
        }
        // "from" loosens the reference; a subject retention keeps fully reads better with "in"
        const kept = new Set([...text.matchAll(/^(<Subject \d+>)[^\n]*?: fully_preserved -/gm)].map((m) => m[1]));
        for (const m of body.matchAll(/^(<Subject \d+>) is (?:(?!\bwhose\b)[^\n<])*? (from) <(?:Picture|Video) \d+>/gm)) {
            if (!kept.has(m[1])) continue;
            const a = defSec.start + m.index + m[0].lastIndexOf(" from <") + 1;
            add(a, a + 4, "info", `Use "in" here, because "from" loosens the reference and ${m[1]} is fully_preserved.`, { label: 'Change to "in"', insert: "in" });
        }
    }
    for (const f of speakerLabels(text, chars)) add(f.start, f.end, "info", f.kind === "add"
        ? `Add the speaker ID ${f.id}, because ${f.tag} speaks in this shot.`
        : `Remove the speaker ID, because ${f.tag} does not speak in this shot.`, { label: f.kind === "add" ? `Add ${f.id}` : `Remove ${f.id}`, insert: f.fixed });
    if (defSec) {
        const defined = new Set([...D.bodyOf("subject_definitions").matchAll(/^<Subject (\d+)> is/gm)].map((m) => +m[1]));
        const defEnd = defSec.end;
        for (const m of text.slice(defEnd).matchAll(/<Subject (\d+)>/g))
            if (!defined.has(+m[1])) add(defEnd + m.index, defEnd + m.index + m[0].length, "warning", "Define this subject in subject_definitions, or select Sections auto.",
                { label: "Add the definition line", edit: sectionInsert(text, defSec, m[0], defLineFor(+m[1], chars)) });
    }
    // overall_soundscape (base guide 4.6): no dialogue or singing there; N/A only for complete silence
    const sound = D.sec("overall_soundscape");
    if (sound) {
        const body = D.bodyOf("overall_soundscape"), na = body.match(/^\s*(N\/A)\s*$/);
        if (na) add(sound.body + na.index + na[0].indexOf("N/A"), sound.body + na.index + na[0].indexOf("N/A") + 3, "info", "Describe the sounds here, because N/A is only for complete silence through the whole video.");
        for (const m of body.matchAll(/<d>/g)) add(sound.body + m.index, sound.body + m.index + 3, "info", "Keep dialogue and singing in the shots, because the soundscape does not repeat them.");
    }
    return out.sort((a, b) => a.start - b.start);
}

// ================================================================ 11. THE MENU: one widget for every list
// Every list in the node is this menu. Only where its rows come from differs (`kind`):
//   "at"     the cue menu: the @ catalogue (atMenu), searched by what is typed after the @ (or after Tab);
//            opened by Tab it may carry `here`, the cues of the place at the caret, shown first;
//   "place"  a fixed list for the text from `at` to `end`: a place's choices, or a problem's fix.
// A row is { label, detail?, icon?, thumb? } and ONE of:
//   insert   the text written in place (CARET marks where the caret goes, CARET…SEL_END a selected placeholder)
//   edit     { start, end, text } written somewhere else
//   sub      () => rows: a submenu
//   action   (menu) => void
// and the flags: lang (remember the language), cap (a capital at a sentence start), top (goes on the first
// line), sep (a line above it), problem (a message, not a choice), header (a group title, not a row).
// Keys (R11): ↑ ↓ move · Enter, Tab or → take or open · ← or Backspace back · Esc close.
//
// To add a list somewhere: open this menu with its rows (Menu.open). Nothing here changes.
const BG = "#1e1f24", SEL = "#2f4f7a";
let menu = null;

class Menu {
    // opts: "place": { end, title, items, slot, anchor }; "at": { tab, here, query }
    static open(el, node, kind, at, opts = {}) {
        menu?.close();
        menu = new Menu(el, node, kind, at, opts);
        if (opts.query) menu.setQuery(opts.query); else menu.render();
        return menu;
    }
    constructor(el, node, kind, at, opts) {
        Object.assign(this, { el, node, kind, at, stack: [], sel: 0, query: "", slot: !!opts.slot, anchor: opts.anchor ?? null, tab: !!opts.tab, here: opts.here || null });
        this.fixedEnd = kind === "place" ? opts.end : null;
        if (kind === "place") this.stack.push({ title: opts.title, items: opts.items });
        this.box = document.createElement("div");
        Object.assign(this.box.style, { position: "fixed", zIndex: 10000, width: "340px", maxHeight: "380px", overflowY: "auto", overflowX: "hidden", background: BG, color: "#ddd",
            border: "1px solid #444", borderRadius: "6px", boxShadow: "0 6px 20px #0008", font: "12px sans-serif", padding: "3px 0" });
        this.box.addEventListener("mousedown", (e) => { if (e.target.tagName !== "INPUT") e.preventDefault(); });
        document.body.appendChild(this.box);
    }
    get chars() { const p = (this.node.properties ||= {}); return (p.h3_characters ||= []); }
    get roles() { const p = (this.node.properties ||= {}); return (p.h3_video_roles ||= {}); }
    ctx() {
        const n = this.node, text = this.el.value;
        return { refs: refsFor(n), text, before: text.slice(0, this.at), chars: this.chars, plain: text.slice(0, this.at) + text.slice(this.end()), // the text without the @word
            duration: durationOf(n), roles: this.roles, wired: wiredMode(n), mode: modeFor(n, text), get refMode() { return !!MODES[this.mode].ref; },
            problems: diagnose(text, diagCtx(n)) };
    }
    end() { return this.fixedEnd ?? this.el.selectionStart; }

    // ---- the rows shown now: [{ header } | row]
    rows() {
        if (this.stack.length) return this.stack[this.stack.length - 1].items;
        const d = atMenu(this.ctx()), h = this.here, near = h ? filterItems(h.all, this.query, h.min) || [] : [];
        const here = near.length ? [{ header: h.title }, ...near] : [];
        if (this.query) {
            const t = parseTime(this.query), hits = searchAll([...d.suggested, ...d.root], this.query), all = t != null ? [...d.timeItems(t), ...hits] : hits;
            const seen = new Set(near.map((x) => x.insert ?? x.label)), rest = all.filter((x) => !seen.has(x.insert ?? x.label) && !near.some((n) => n.sub && (n.label === x.label || (x.detail || "").split(" · ")[0].endsWith("› " + n.label))));
            return here.length && rest.length ? [...here, { header: "all cues" }, ...rest] : [...here, ...rest];
        }
        const groups = [...here];
        if (d.problems.length) groups.push({ header: `problems (${d.problems.length})` }, ...d.problems);
        if (d.suggested.length) groups.push({ header: "suggested here" }, ...d.suggested);
        return groups.length ? [...groups, { header: "categories" }, ...d.root] : d.root;
    }
    items() { return this.rows().filter((r) => !r.header); }
    setQuery(q) { if (q !== this.query || !this.stack.length) { this.query = q; this.stack = []; this.sel = 0; } this.render(); }

    // ---- keys: true when the menu used the key
    key(k, shift) {
        const it = this.items()[this.sel];
        if (k === "ArrowDown") this.move(1);
        else if (k === "ArrowUp") this.move(-1);
        else if (k === "Enter" || k === "Tab" || (k === "ArrowRight" && it?.sub)) this.choose();
        else if ((k === "ArrowLeft" || k === "Backspace") && this.stack.length > (this.kind === "place" ? 1 : 0)) this.back();
        else if (k === "Escape") this.kind === "place" ? this.close() : this.dismiss(); // the typed text stays
        else return false;
        return true;
    }
    move(d) { const n = this.items().length; if (n) { this.sel = (this.sel + d + n) % n; this.render(); } }
    open(it) { this.stack.push({ title: it.label.replace(/ ›$/, ""), items: it.sub() }); this.sel = 0; this.render(); }
    back() {
        if (this.kind === "place" && this.stack.length <= 1) return this.close();
        if (this.stack.length) { this.stack.pop(); this.sel = 0; this.render(); }
    }
    // Esc: the typed @word stays, and the @ menu does not open again for it
    dismiss() { this.el.__h3dismiss = { at: this.at, head: this.el.value.slice(Math.max(0, this.at - 60), this.at) }; this.close(); }
    close() { this.box.remove(); if (this.el.__h3ghost?.typed) setGhost(this.el, null); if (menu === this) menu = null; }
    closeAndKeepText() { this.close(); this.el.focus(); }

    // ---- taking a row
    choose(it = this.items()[this.sel]) {
        if (!it) return;
        if (it.sub) return this.open(it);
        if (it.edit) return this.applyEdit(it.edit);
        if (it.action) return it.action(this);
        if (it.lang) localStorage.setItem(LANG_KEY, it.lang);
        const end = this.end(), before = this.el.value.slice(0, this.at);
        this.close();
        if (it.top) return putFirstLine(this.el, this.at, end, it.insert);
        const text = it.cap && context(before).sentenceStart ? it.insert.replace(/^[a-z]/, (ch) => ch.toUpperCase()) : it.insert;
        insertAt(this.el, this.at, end, text);
    }
    applyEdit(e) { this.close(); insertAt(this.el, e.start, e.end, e.text); }
    // The NEXT piece from the @ menu: drop the @word, then write what the "+" writes there.
    applyPrediction() {
        const at = this.at, end = this.end();
        this.close();
        insertAt(this.el, at, end, "");
        const pe = nextEdit(this.el.value, at, zoneCtx(this.node));
        if (pe) insertAt(this.el, pe.edit.start, pe.edit.end, pe.edit.text);
    }
    // A problem from the @ menu: drop the @word, then fix it (or select it when there is no fix).
    fixProblem(d) {
        const end = this.end(), at = this.at, gone = end - at, shift = (x) => (x >= end ? x - gone : x);
        this.close();
        insertAt(this.el, at, end, "");
        if (d.fix?.edit) insertAt(this.el, shift(d.fix.edit.start), shift(d.fix.edit.end), d.fix.edit.text);
        else if (d.fix) insertAt(this.el, shift(d.start), shift(d.fix.end ?? d.end), d.fix.insert);
        else { this.el.focus(); this.el.setSelectionRange(shift(d.start), shift(d.end)); }
    }
    autoSections() {
        const end = this.end(), ctx = this.ctx();
        this.close();
        insertAt(this.el, this.at, end, ""); // drop the @word
        const text = this.el.value;
        const out = ctx.refMode || ctx.wired === "Ref2VA" ? autoRef(text, ctx) : autoBase(text, ctx); // the wiring can turn a text into reference mode
        if (out !== text) insertAt(this.el, 0, text.length, out);
    }

    // ---- small forms inside the menu
    // One-line text box. prefill: start with `placeholder` as the value. allowEmpty: Enter on empty is OK.
    ask(title, placeholder, done, prefill = false, allowEmpty = false) {
        this.stack.push({ title, items: [], custom: true });
        this.render();
        const wrap = document.createElement("div"), inp = document.createElement("input");
        wrap.style.cssText = "padding:6px 10px";
        inp.placeholder = placeholder + " — Enter" + (allowEmpty ? " (empty to skip)" : "");
        if (prefill) inp.value = placeholder;
        inp.style.cssText = "width:100%;box-sizing:border-box;background:#2a2c33;color:#fff;border:1px solid #555;border-radius:4px;padding:4px 6px";
        wrap.appendChild(inp);
        this.box.appendChild(wrap);
        inp.focus();
        inp.select();
        inp.addEventListener("keydown", (e) => {
            e.stopPropagation();
            if (e.key === "Escape") { this.stack.pop(); this.el.focus(); this.stack.length ? this.render() : this.close(); return; }
            if (e.key !== "Enter") return;
            e.preventDefault();
            const val = inp.value.trim().replace(/[<>[\]]/g, "");
            if (!val && !allowEmpty) return;
            this.stack.pop();
            this.el.focus();
            done(val);
        });
    }
    // A list of choices inside the menu, then `next`.
    pick(title, rows, next) { this.stack.push({ title, items: rows.map((r) => ({ ...r, action: () => { this.stack.pop(); next(r.value); } })) }); this.sel = 0; this.render(); }
    // name -> picture -> description -> traits -> voice; then <Subject N> goes in at the @
    newCharacter(subject, speaker) {
        const ch = { name: "", subject, speaker, picture: null, desc: "", traits: "", voice: null };
        const refs = refsFor(this.node), pics = refs.filter((r) => r.kind === "Picture"), auds = refs.filter((r) => r.kind === "Audio");
        const finish = () => { this.chars.push(ch); this.choose({ insert: `<Subject ${subject}>` }); };
        const voice = () => !auds.length ? finish() : this.pick(`${ch.name}'s voice`,
            [...auds.map((r) => ({ label: r.tag, detail: r.name, icon: "\u{1F50A}", value: r.tag })), { label: "No voice", icon: "—", value: null }], (v) => { ch.voice = v; finish(); });
        const traits = () => this.ask(`${ch.name}: traits (optional)`, "long dark hair, a blue cardigan", (v) => { ch.traits = v; voice(); }, false, true);
        const desc = () => this.ask(`${ch.name}: description`, "young woman", (v) => { ch.desc = v; traits(); });
        const picture = () => this.pick(`${ch.name}'s picture`,
            [...pics.map((r) => ({ label: r.tag, detail: r.name, thumb: r.thumb, value: r.tag })), { label: "No picture", icon: "—", value: null }], (v) => { ch.picture = v; desc(); });
        const named = (name) => {
            if (this.chars.some((c) => c.name.toLowerCase() === name.toLowerCase())) return this.ask("Type another name. This name is used.", name, named, true);
            ch.name = name;
            picture();
        };
        this.ask("New character", "Name, e.g. Anna", named);
    }

    // ---- looks
    render() {
        const rows = this.rows(), n = rows.filter((r) => !r.header).length, b = this.box;
        this.sel = Math.min(this.sel, Math.max(0, n - 1));
        b.innerHTML = "";
        if (this.stack.length) b.appendChild(this.row({ label: `‹ ${this.stack.map((s) => s.title).join(" › ")}`, back: true }, false, () => this.back()));
        if (!n && !this.stack[this.stack.length - 1]?.custom) { const d = document.createElement("div"); d.style.cssText = "padding:6px 10px;color:#999"; d.textContent = "No matches. Press Esc to keep the text."; b.appendChild(d); }
        let i = 0;
        for (const r of rows) {
            if (r.header) { const h = document.createElement("div"); h.textContent = r.header; h.style.cssText = "padding:5px 10px 2px;color:#7f8591;font-size:10px;text-transform:uppercase;letter-spacing:.05em"; b.appendChild(h); continue; }
            const idx = i++;
            b.appendChild(this.row(r, idx === this.sel, () => this.choose(r), idx, !this.stack.length && !this.query && r.sub));
        }
        this.place();
        this.preview();
    }
    // the highlighted choice, in gray where it would go (nothing is written until it is taken)
    preview() {
        const it = this.items()[this.sel];
        const lead = it?.sub ? null : it;
        const text = lead && typeof lead.insert === "string" && !lead.top && !lead.edit && !lead.action ? plainOf(lead.insert) : null;
        const end = this.end();
        setGhost(this.el, text != null && text !== this.el.value.slice(this.at, end) ? { start: this.at, end, text, line: true, typed: true } : null);
    }
    row(it, selected, onClick, i, compact) {
        const r = document.createElement("div");
        Object.assign(r.style, { display: "flex", alignItems: "center", gap: "8px", padding: "3px 10px", cursor: "pointer",
            background: selected ? SEL : "", minHeight: compact ? "22px" : "", borderTop: it.sep ? "1px solid #3a3d44" : "", marginTop: it.sep ? "3px" : "" });
        if (!it.back) {
            const size = compact ? "20px" : "26px", ic = document.createElement(it.thumb ? "img" : "div");
            Object.assign(ic.style, { width: size, height: size, flex: "none", borderRadius: "3px", objectFit: "cover", background: "#2a2c33", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "12px" });
            if (it.thumb) ic.src = it.thumb; else ic.textContent = it.icon || "";
            r.appendChild(ic);
        }
        const col = document.createElement("div"), a = document.createElement("div");
        col.style.cssText = "min-width:0;flex:1;" + (compact ? "display:flex;gap:8px;align-items:baseline" : "");
        a.textContent = it.label;
        a.style.cssText = (compact ? "font-weight:600;" : it.problem ? "" : "font-family:monospace;")
            + (it.problem ? "white-space:normal;" : "white-space:nowrap;overflow:hidden;text-overflow:ellipsis;") + "color:" + (it.back ? "#8a8f98" : "#fff");
        if (!it.problem) a.title = it.label;
        col.appendChild(a);
        if (it.detail) {
            const d = document.createElement("div");
            d.textContent = it.detail;
            d.style.cssText = "color:#9aa;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" + (compact ? "font-size:11px" : "");
            col.appendChild(d);
        }
        r.appendChild(col);
        if (it.sub) { const ar = document.createElement("div"); ar.textContent = "›"; ar.style.cssText = "color:#8a8f98;font-size:16px"; r.appendChild(ar); }
        r.onclick = onClick;
        if (i != null) r.onmouseenter = () => { this.sel = i; for (const c of this.box.children) if (c !== r && c.style.background) c.style.background = ""; r.style.background = SEL; };
        if (selected) requestAnimationFrame(() => r.scrollIntoView({ block: "nearest" }));
        return r;
    }
    // under the caret line, as an editor's completion list; above the line when the space below is too
    // small, and never taller than the space it has
    place() {
        const p = caretPoint(this.el, this.anchor != null && this.anchor >= this.at ? this.anchor : this.at), cs = getComputedStyle(this.el);
        const z = this.el.offsetWidth ? this.el.getBoundingClientRect().width / this.el.offsetWidth : 1;
        const lh = (parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.25) * z, lineTop = p.y - lh;
        const below = innerHeight - p.y - 6, above = lineTop - 6, up = below < Math.min(this.box.scrollHeight, 200) && above > below;
        this.box.style.maxHeight = Math.max(80, Math.min(380, up ? above : below)) + "px";
        const w = this.box.offsetWidth, h = this.box.offsetHeight;
        this.box.style.left = Math.max(4, Math.min(p.x - 8, innerWidth - w - 4)) + "px";
        this.box.style.top = (up ? Math.max(4, lineTop - h - 2) : p.y + 2) + "px";
    }
}

// ---- writing into the text box
function caretPoint(el, pos) {
    const cs = getComputedStyle(el), div = document.createElement("div");
    for (const k of ["boxSizing", "borderTopWidth", "borderLeftWidth", "borderRightWidth", "paddingTop", "paddingLeft", "paddingRight",
        "fontFamily", "fontSize", "fontWeight", "lineHeight", "letterSpacing", "wordSpacing", "tabSize", "textIndent"]) div.style[k] = cs[k];
    Object.assign(div.style, { position: "absolute", visibility: "hidden", whiteSpace: "pre-wrap", overflowWrap: "break-word", left: "-9999px", top: "0", width: el.offsetWidth + "px" });
    div.textContent = el.value.slice(0, pos);
    const span = document.createElement("span");
    span.textContent = "@";
    div.appendChild(span);
    document.body.appendChild(div);
    const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.25;
    const x = span.offsetLeft + span.offsetWidth - el.scrollLeft, y = span.offsetTop - el.scrollTop + lh;
    div.remove();
    const r = el.getBoundingClientRect(), s = el.offsetWidth ? r.width / el.offsetWidth : 1;
    return { x: r.left + x * s, y: r.top + Math.max(0, Math.min(y, el.clientHeight)) * s };
}
let inserting = false; // our own inserts never close the menus they open
function insertAt(el, start, end, text) {
    const a = text.indexOf(CARET);
    let clean = text.replace(CARET, "");
    const b = clean.indexOf(SEL_END);
    clean = clean.replace(SEL_END, "");
    el.focus();
    el.setSelectionRange(start, end);
    inserting = true;
    try {
        if (!document.execCommand("insertText", false, clean)) { // keeps Ctrl+Z working
            el.setRangeText(clean, start, end, "end");
            el.dispatchEvent(new Event("input", { bubbles: true }));
        }
    } finally { inserting = false; }
    if (a >= 0) el.setSelectionRange(start + a, b >= 0 ? start + b : start + a);
    if (a >= 0 && b > a) setTimeout(() => offerSlot(el), 0); // a selected value: its choices
}
// The first/last-frame alignment line must be the first line, followed by a blank line.
function putFirstLine(el, at, end, line) {
    insertAt(el, at, end, ""); // drop the @word
    const firstEnd = el.value.indexOf("\n") < 0 ? el.value.length : el.value.indexOf("\n");
    if (FRAME_START_RE.test(el.value)) insertAt(el, 0, firstEnd, line);
    else insertAt(el, 0, 0, line + "\n\n");
}

// ================================================================ 12. TRIGGERS: what opens what
// Each trigger finds where the caret or the mouse is and opens the menu with rows from the tables above.
// No trigger knows an official word. Nothing opens by itself while typing, except after a typed @.
//   Tab, anywhere                 -> the cue menu at the caret, always the same menu:  tab
//                                    the cues for here first (tabAt), the next piece, then every official cue;
//                                    the word being typed searches it, and typing on keeps searching
//   typing @                      -> the same menu                                  update
//   Tab or Enter in a menu        -> takes the highlighted row
//   clicking a written value      -> its place's choices (its fix first); on a problem, the fix
//   a value left selected         -> its place's choices                            offerSlot
//   hovering a list or a shot     -> a "+"; hovering it shows the next item in gray hover -> plusZones
//   Ctrl+.                        -> the fix of the problem at the caret            openProblemAt
//   Shift+Tab                     -> the next "…" placeholder                       jumpPlaceholder
const zoneCtx = (node) => ({ refs: refsFor(node), chars: ((node.properties ||= {}).h3_characters ||= []), duration: durationOf(node), wired: wiredMode(node) });
const diagCtx = (node) => ({ ...zoneCtx(node), hasSource: !!refSourceOf(node) });
const AT_RE = /(^|[\s(\[>.,;:"'])@([^\s@]*)$/; // @ only at the start of a word, so e-mail addresses are left alone

// typing: the cue menu after a typed @, or a cue menu Tab opened searches what is typed after it; else it closes
function update(el, node) {
    if (inserting) return; // our own inserts: the menus they open stay
    if (menu?.kind === "place") menu.close(); // typing closes a click menu
    const pos = el.selectionStart, text = el.value;
    if (pos !== el.selectionEnd) { menu?.close(); return; }
    const d = el.__h3dismiss;
    if (d && (pos < d.at || text.slice(Math.max(0, d.at - 60), d.at) !== d.head)) el.__h3dismiss = null;
    const shut = (at) => el.__h3dismiss?.at === at;
    const m = text.slice(0, pos).match(AT_RE);
    if (m) {
        const at = pos - m[2].length - 1;
        if (shut(at)) return menu?.close();
        if (menu?.kind !== "at" || menu.el !== el || menu.at !== at) Menu.open(el, node, "at", at);
        return menu.setQuery(m[2]);
    }
    const q = menu?.tab && menu.el === el && pos >= menu.at ? text.slice(menu.at, pos) : null; // words go on while the cues for here still fit
    if (q != null && (!/\s/.test(q) || (menu.here && filterItems(menu.here.all, q, menu.here.min)))) return menu.setQuery(q);
    menu?.close();
}
// a place's choices, with the fix of a problem on it first (the squiggle and the choices in one place)
function openPlace(el, node, p, slot = false) {
    const c = { refs: refsFor(node), text: el.value, chars: zoneCtx(node).chars, duration: durationOf(node), roles: ((node.properties ||= {}).h3_video_roles ||= {}), mode: modeFor(node, el.value) };
    const spec = choicesFor(p, c);
    if (!spec) return false;
    const fixes = slot ? [] : codeActions(el.value, p.start, p.end, diagCtx(node)).filter((a) => a.edit && a.diagnostic.start < p.end && a.diagnostic.end > p.start)
        .map((a) => ({ label: a.title, detail: a.diagnostic.msg, icon: "\u{1F4A1}", edit: a.edit }));
    Menu.open(el, node, "place", p.start, { end: p.end, title: spec.title, items: [...fixes, ...spec.items], slot,
        anchor: el.selectionStart >= p.start && el.selectionStart <= p.end ? el.selectionStart : null });
    return true;
}
// after an insert or a Tab leaves a value selected: its choices, when it has some
function offerSlot(el) {
    const node = promptNodeFor(el);
    if (!node || el.selectionStart === el.selectionEnd) return;
    const p = selectedPlace(el.value, el.selectionStart, el.selectionEnd, !!MODES[modeFor(node, el.value)].ref);
    if (p) openPlace(el, node, p, true);
}
// the problems that overlap a range, each with its fix as one edit (VS Code code actions)
const codeActions = (text, start, end, ctx) => diagnose(text, ctx).filter((d) => d.start <= end && d.end >= start).map((d) => ({ diagnostic: d,
    title: d.fix?.label, edit: d.fix && (d.fix.edit || { start: d.start, end: d.fix.end ?? d.end, text: d.fix.insert }) }));
// Ctrl+. (VS Code "Quick Fix"), or a click on a squiggle: the problem and its fix
function openProblemAt(el, node, pos) {
    const a = codeActions(el.value, pos, pos, diagCtx(node))[0];
    if (!a) return false;
    const d = a.diagnostic, items = [{ label: d.msg, icon: SEV_ICON[d.sev], problem: true, action: (m) => m.close() }];
    if (a.edit) items.unshift({ label: a.title, icon: "\u{1F4A1}", edit: a.edit });
    Menu.open(el, node, "place", d.start, { end: a.edit?.end ?? d.end, title: "Problem", items, anchor: pos });
    return true;
}
// Tab: the cue menu at the caret, the same menu everywhere. A word being typed ("pa", "<Sub") searches it.
function tab(el, node) {
    if (el.selectionStart !== el.selectionEnd) el.setSelectionRange(el.selectionEnd, el.selectionEnd);
    const pos = el.selectionStart, text = el.value, t = tabAt(text, pos, zoneCtx(node));
    if (t) return Menu.open(el, node, "at", t.start, { tab: true, here: t, query: text.slice(t.start, pos), anchor: pos });
    const w = /^[\w<]/.test(text.slice(pos)) ? "" : text.slice(0, pos).match(/(?:^|\s)([\w<][\w'-]*)$/)?.[1] ?? "";
    // a word that is no cue ("Quiet"): the whole menu, so Tab never ends at "No matches"
    if (w && Menu.open(el, node, "at", pos - w.length, { tab: true, query: w, anchor: pos }).items().length) return;
    Menu.open(el, node, "at", pos, { tab: true, anchor: pos });
}
// Shift+Tab: the next "…" or S.SS placeholder, like snippet fields in VS Code
function jumpPlaceholder(el, back) {
    const hits = [...el.value.matchAll(/…|\bS\.SS\b/g)].map((m) => [m.index, m.index + m[0].length]);
    if (!hits.length) return false;
    const from = back ? el.selectionStart : el.selectionEnd;
    const h = back ? [...hits].reverse().find(([s]) => s < from) || hits[hits.length - 1] : hits.find(([s]) => s >= from) || hits[0];
    el.setSelectionRange(h[0], h[1]);
    setTimeout(() => offerSlot(el), 0);
    return true;
}

// ---- the gray text (ghost) and the "+"
function setGhost(el, g) {
    if ((el.__h3ghost || null) === (g || null)) return;
    el.__h3ghost = g || null;
    el.__h3paint?.();
}
function acceptZone(el, z) { setGhost(el, null); insertAt(el, z.edit.start, z.edit.end, z.edit.text); }
// What Sections auto writes into an empty prompt, for the task type the wiring sets (nothing is changed).
function skeletonFor(node) {
    const ctx = { ...zoneCtx(node), chars: JSON.parse(JSON.stringify(zoneCtx(node).chars)), roles: { ...((node.properties ||= {}).h3_video_roles || {}) } };
    return ctx.wired === "Ref2VA" ? autoRef("", ctx) : autoBase("", ctx);
}
let zoneCache = { text: null, zones: [] };
const zonesFor = (el, node) => {
    if (zoneCache.text !== el.value || zoneCache.node !== node) {
        const ctx = zoneCtx(node);
        if (!el.value.trim()) ctx.skeleton = skeletonFor(node);
        zoneCache = { text: el.value, node, zones: plusZones(el.value, ctx) };
    }
    return zoneCache.zones;
};
const plus = document.createElement("div");
plus.textContent = "+";
Object.assign(plus.style, { position: "fixed", zIndex: 9999, display: "none", width: "16px", height: "16px", lineHeight: "15px", textAlign: "center",
    font: "bold 13px sans-serif", color: "#9CDCFE", background: "#2d2f36", border: "1px solid #4b5060", borderRadius: "4px", cursor: "pointer", userSelect: "none" });
let plusHide = 0, plusFor = null;
const hidePlus = () => { plus.style.display = "none"; plusFor = null; };
const schedHidePlus = () => { clearTimeout(plusHide); plusHide = setTimeout(hidePlus, 300); };
plus.addEventListener("mouseenter", () => { clearTimeout(plusHide); if (plusFor) setGhost(plusFor.el, plusFor.zone.preview); });
plus.addEventListener("mouseleave", () => { if (plusFor) setGhost(plusFor.el, null); schedHidePlus(); });
plus.addEventListener("mousedown", (e) => e.preventDefault()); // keep the text box focused
plus.addEventListener("click", () => { if (plusFor) acceptZone(plusFor.el, plusFor.zone); hidePlus(); });
document.body?.appendChild?.(plus);

// Screen rectangles of a text range, measured on the plain-text layer behind the text box.
function rangeRects(layer, a, b) {
    const t = layer.firstChild.firstChild;
    if (!t || b > t.length) return [];
    const r = document.createRange();
    r.setStart(t, a); r.setEnd(t, b);
    return [...r.getClientRects()];
}
function hover(el, node, layer, x, y) {
    if (menu) return hidePlus();
    const zones = zonesFor(el, node), box = el.getBoundingClientRect();
    // a list zone is hit on its labels (or, when empty, anywhere on its row and the row below); others on their text
    const over = (z) => (z.hits || [[z.start, z.end]]).some(([a, b]) => rangeRects(layer, a, Math.max(b, a + 1)).some((r) => z.wide
        ? x >= box.left && x <= box.right && y >= r.top && y <= r.bottom + r.height
        : x >= r.left - (z.gutter ? 24 : 2) && x <= r.right + (z.gutter ? 2 : 22) && y >= r.top && y <= r.bottom));
    const hit = zones.filter(over).sort((a, b) => (a.gutter ? 0 : a.end - a.start) - (b.gutter ? 0 : b.end - b.start))[0];
    if (!hit) return schedHidePlus();
    clearTimeout(plusHide);
    let left, top;
    const lab = hit.gutter && hit.hits?.[0], labStart = lab ? el.value.lastIndexOf("\n", lab[0] - 1) + 1 : 0;
    if (lab && /\S/.test(el.value.slice(labStart, lab[0]))) {
        // a label inside a line ("integrated_multimodal_description: [Shot 1] …", "… a cup. [Shot 2] …"): the "+" right before it
        const r = rangeRects(layer, lab[0], lab[0] + 1)[0];
        if (!r) return hidePlus();
        left = r.left - 18; top = r.top + (r.height - 16) / 2;
    } else if (hit.gutter) {
        // in the margin, on the row where the new line appears (like a list handle); a long line wraps: under its last row
        const p = hit.rowAt ?? hit.edit.start, ls = el.value.lastIndexOf("\n", p - 1) + 1, below = hit.rowBelow ?? hit.edit.text.startsWith("\n");
        const first = rangeRects(layer, ls, ls + 1)[0], row = (below && p > ls ? rangeRects(layer, p - 1, p).pop() : null) || first;
        if (!first || !row) return hidePlus();
        left = Math.max(box.left - 20, first.left - 19);
        top = (below ? row.bottom : row.top) + (row.height - 16) / 2;
    } else {
        const last = Math.max(hit.end, hit.at), end = rangeRects(layer, Math.max(hit.start, last - 1), Math.max(last, hit.start + 1)).pop(); // right after the whole list
        if (!end) return hidePlus();
        left = Math.min(end.right + 3, box.right - 20); top = end.top + (end.height - 16) / 2;
    }
    if (top + 16 < box.top || top > box.bottom) return hidePlus();
    plusFor = { el, node, zone: hit };
    plus.title = `${hit.title} (Alt+\\)${hit.detail ? "\n" + hit.detail : ""}`;
    Object.assign(plus.style, { display: "block", left: left + "px", top: top + "px" });
}

// ---- the Prompt node's text box
function nodeById(id) { const g = currentGraph(); return g?.getNodeById(id) ?? g?.getNodeById(Number(id)) ?? g?.getNodeById(String(id)); }
function promptNodeFor(el) {
    if (!(el instanceof HTMLTextAreaElement)) return null;
    const holder = el.closest("[data-node-id]"); // Nodes 2.0
    let node = holder ? nodeById(holder.dataset.nodeId) : null;
    if (!node) node = (currentGraph()?._nodes || []).find((n) => n.widgets?.some((w) => w.inputEl === el)); // classic canvas
    return node?.type === PROMPT_NODE ? node : null;
}
const promptWidget = (n) => n.widgets?.find((w) => w.name === "prompt");

document.addEventListener("focusin", (e) => { const node = promptNodeFor(e.target); if (node) attachEditor(e.target, node); }, true);
document.addEventListener("input", (e) => {
    const el = e.target, node = promptNodeFor(el);
    if (!node || e.isComposing) return;
    attachEditor(el, node);
    const i = el.value.lastIndexOf("<d/>", el.selectionStart); // the official closing tag is </d>
    if (i >= 0 && i + 4 === el.selectionStart) return insertAt(el, i, i + 4, "</d>");
    const w = promptWidget(node);
    if (w && w.value !== el.value) w.value = el.value;
    update(el, node);
}, true);
document.addEventListener("keydown", (e) => {
    const el = e.target, node = promptNodeFor(el), stop = () => { e.preventDefault(); e.stopImmediatePropagation(); };
    if (node && !menu && e.key === "Tab" && !e.ctrlKey && !e.altKey && !e.metaKey) return (e.shiftKey ? jumpPlaceholder(el, false) : tab(el, node)), stop();
    if (node && e.key === "." && (e.ctrlKey || e.metaKey) && !e.altKey && openProblemAt(el, node, el.selectionStart)) return stop();
    if (menu && el === menu.el && !e.isComposing && menu.key(e.key, e.shiftKey)) stop();
}, true);
document.addEventListener("click", (e) => {
    const el = e.target, node = promptNodeFor(el);
    if (!node) return;
    if (el.selectionStart !== el.selectionEnd) { if (menu?.kind === "place") menu.close(); return; }
    const p = placeAt(el.value, el.selectionStart);
    if (p && openPlace(el, node, p)) return;
    if (openProblemAt(el, node, el.selectionStart)) return;
    if (menu?.kind === "place") menu.close();
    if (menu) update(el, node); // moving the caret away from the @word closes the menu
}, true);
document.addEventListener("keyup", (e) => {
    if (menu && menu.kind !== "place" && e.target === menu.el && !menu.stack.length && ["ArrowLeft", "ArrowRight", "Home", "End", "PageUp", "PageDown"].includes(e.key)) {
        const node = promptNodeFor(e.target); if (node) update(e.target, node);
    }
}, true);
document.addEventListener("focusout", (e) => {
    if (menu && e.target === menu.el) setTimeout(() => { if (menu && !menu.box.contains(document.activeElement) && document.activeElement !== menu.el) menu.close(); }, 150);
}, true);
window.addEventListener("mousedown", (e) => { if (menu && !menu.box.contains(e.target) && e.target !== menu.el) menu.close(); }, true);
window.addEventListener("resize", () => menu?.close());

// ================================================================ 13. EDITOR LOOK
// VS Code Dark+ colors, squiggles and gray text, drawn in layers behind the text box.
const COLORS = {
    sec: "color:#569CD6", subject: "color:#4EC9B0", ref: "color:#FFA657", speaker: "color:#9CDCFE",
    shot: "color:#C586C0", time: "color:#B5CEA8", marker: "color:#569CD6", tasks: "color:#569CD6",
    dtag: "color:#808080", lang: "color:#D7BA7D", str: "color:#CE9178", ctrl: "color:#D16969", fn: "color:#DCDCAA",
    na: "color:#569CD6", ph: "color:#D4D4D4;background:#3a3d41;outline:1px dashed #8a8a8a;border-radius:2px",
};
// Ghost text (VS Code inline suggestion): gray and italic, after a gap for the "+".
const GHOST = "color:#8b919c;font-style:italic;background:rgba(139,145,156,.13);border-radius:2px;margin-left:18px";
const GHOST_LINE = "color:#8b919c;font-style:italic;background:rgba(139,145,156,.13);border-radius:2px";
const SQUIGGLE = { error: "#F14C4C", warning: "#CCA700", info: "#3794FF" };

function colorRanges(text) {
    const r = [];
    const push = (s, e, c) => { if (e > s) r.push({ start: s, end: e, cls: c }); };
    const each = (re, c, f) => { for (const m of text.matchAll(re)) (f || ((m) => push(m.index, m.index + m[0].length, c)))(m); };
    // dialogue first: <d> [Lang] text </d>, with control cues inside
    each(/<d>(\[[^\]\n]+\])?([\s\S]*?)(<\/d>|<\s*d\s*\/\s*>|(?=<d>)|(?=\n)|$(?![\s\S]))/g, null, (m) => {
        let p = m.index;
        push(p, p + 3, "dtag"); p += 3;
        if (m[1]) { push(p, p + m[1].length, "lang"); p += m[1].length; }
        const body = m[2], b0 = p;
        let q = 0;
        for (const c of body.matchAll(/<scenetrans>|<cutoff>|\[unclear\]|…/g)) { push(b0 + q, b0 + c.index, "str"); push(b0 + c.index, b0 + c.index + c[0].length, c[0] === "…" ? "ph" : "ctrl"); q = c.index + c[0].length; }
        push(b0 + q, b0 + body.length, "str");
        if (m[3]) push(b0 + body.length, b0 + body.length + m[3].length, "dtag");
    });
    each(new RegExp(`^(?:${ALL_SECTIONS.join("|")}):`, "gm"), "sec");
    each(/<(?:Picture|Video|Audio) (?:\d+|\?)>|\bPicture \d+\b/g, "ref"); // FL2VA writes "Picture 1"
    each(/<Subject \d+>/g, "subject");
    each(/\(S\d+(?:,\s*S\d+)*\)/g, "speaker");
    each(/\[Shot \d+\]|\bShot \d+(?=\) aligns)/g, "shot");
    each(/\b\d{2}:\d{2}\.\d{3}\b|\b\d+\.\d{2}(?=-second)/g, "time");
    each(/^\[[a-z][a-z +]*\]/gm, "tasks");
    each(/\b(?:fully_preserved|partially_preserved|attribute_transfer|weak_reference|fully_copy|partially_copy)\b|(?<=: )reference(?= -)/g, "marker");
    each(/<scenetrans>|<cutoff>|\[unclear\]/g, "ctrl");
    each(new RegExp(`${CUT_SRC}|${CAM_RE.source}|says in an off-screen voiceover`, "g"), "fn");
    each(/"[^"\n]*"/g, "str");
    each(/\bN\/A\b/g, "na");
    each(/…|\bS\.SS\b/g, "ph");
    // keep the first range at each place (the order above is the priority)
    r.sort((a, b) => a.start - b.start || 0);
    const out = [];
    let end = 0;
    for (const x of r) if (x.start >= end) { out.push(x); end = x.end; }
    return out;
}

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
function toHTML(text, ranges, style) {
    let html = "", p = 0;
    for (const x of ranges) {
        if (x.start < p) continue;
        html += esc(text.slice(p, x.start)) + `<span style="${style(x)}">${esc(text.slice(x.start, x.end))}</span>`;
        p = x.end;
    }
    return html + esc(text.slice(p)) + "\n";
}

const editorStyle = document.createElement("style");
editorStyle.textContent = `textarea.h3-ed::selection{background:rgba(38,79,120,.75);color:transparent}
textarea.h3-ed::placeholder{color:#7f848e}
textarea.h3-ed{font-family:Consolas,"Cascadia Mono","Courier New",monospace!important}`;
document.head.appendChild(editorStyle);

// Colors and squiggles are drawn in two layers behind the text box, which itself shows only the caret
// and selection. The layers copy its size, position, font and scroll on every change.
function attachEditor(el, node) {
    if (el.__h3ed || !el.parentElement) return;
    el.__h3ed = true;
    el.spellcheck = false;
    el.setAttribute("spellcheck", "false");
    el.classList.add("h3-ed");
    const cs0 = getComputedStyle(el);
    const bg = cs0.backgroundColor, fg = cs0.color;
    const mk = () => { const d = document.createElement("div"), i = document.createElement("div"); d.appendChild(i); el.parentElement.insertBefore(d, el); return d; };
    const colorLayer = mk(), squigLayer = mk(), zoneLayer = mk(); // zoneLayer: plain text, measured for the "+"
    el.style.background = "transparent";
    el.style.color = "transparent";
    el.style.caretColor = fg || "#d4d4d4";
    if (cs0.position === "static") el.style.position = "relative";
    colorLayer.style.background = bg;
    const sync = () => {
        if (!el.isConnected) { colorLayer.remove(); squigLayer.remove(); zoneLayer.remove(); clearInterval(timer); ro.disconnect(); return; }
        const cs = getComputedStyle(el);
        const bl = parseFloat(cs.borderLeftWidth) || 0, br = parseFloat(cs.borderRightWidth) || 0;
        const sb = Math.max(0, el.offsetWidth - el.clientWidth - bl - br); // scrollbar width
        for (const L of [colorLayer, squigLayer, zoneLayer]) {
            const s = L.style;
            for (const k of ["fontFamily", "fontSize", "fontWeight", "fontStyle", "lineHeight", "letterSpacing", "wordSpacing", "tabSize", "textIndent",
                "paddingTop", "paddingLeft", "paddingBottom", "borderTopWidth", "borderLeftWidth", "borderBottomWidth", "borderRightWidth",
                "borderRadius", "boxSizing", "display", "visibility", "opacity", "zIndex"]) s[k] = cs[k];
            s.paddingRight = (parseFloat(cs.paddingRight) || 0) + sb + "px";
            s.borderStyle = "solid";
            s.borderColor = "transparent";
            s.whiteSpace = "pre-wrap";
            s.overflowWrap = "break-word";
            s.wordBreak = cs.wordBreak;
            s.overflow = "hidden";
            s.pointerEvents = "none";
            s.width = el.offsetWidth + "px";
            s.height = el.offsetHeight + "px";
            s.margin = "0";
            if (cs.position === "absolute" || cs.position === "fixed") {
                s.position = cs.position; s.left = cs.left; s.top = cs.top; s.transform = cs.transform; s.transformOrigin = cs.transformOrigin;
            } else {
                s.position = "absolute"; s.left = el.offsetLeft + "px"; s.top = el.offsetTop + "px"; s.transform = "none";
            }
            s.color = "#D4D4D4";
            L.firstChild.style.transform = `translate(${-el.scrollLeft}px, ${-el.scrollTop}px)`;
        }
    };
    let last = null;
    const paint = () => {
        const text = el.value;
        const refs = refsFor(node), src = refSourceOf(node);
        const diags = diagnose(text, { refs, hasSource: !!src, duration: durationOf(node), chars: zoneCtx(node).chars });
        const g = el.__h3ghost; // { start, end, text }: the predicted item, shown in gray until it is added
        const key = text + "|" + JSON.stringify(diags.map((d) => [d.start, d.sev])) + "|" + (g ? `${g.start}:${g.end}:${g.text}` : "");
        if (key === last) return;
        last = key;
        if (g) {
            const shown = text.slice(0, g.start) + g.text + text.slice(g.end), gEnd = g.start + g.text.length;
            const ranges = colorRanges(shown).filter((x) => x.end <= g.start || x.start >= gEnd);
            ranges.push({ start: g.start, end: gEnd, cls: g.line ? "ghostline" : "ghost" });
            ranges.sort((a, b) => a.start - b.start);
            colorLayer.firstChild.innerHTML = toHTML(shown, ranges, (x) => (x.cls === "ghost" ? GHOST : x.cls === "ghostline" ? GHOST_LINE : COLORS[x.cls]));
            squigLayer.firstChild.innerHTML = "";
            return;
        }
        colorLayer.firstChild.innerHTML = toHTML(text, colorRanges(text), (x) => COLORS[x.cls]);
        squigLayer.firstChild.innerHTML = toHTML(text, diags.map((d) => ({ ...d, cls: d.sev })),
            (x) => `color:transparent;text-decoration:underline ${x.sev === "info" ? "dotted" : "wavy"} ${SQUIGGLE[x.sev]};text-decoration-skip-ink:none;text-underline-offset:3px`);
        squigLayer.firstChild.style.color = "transparent";
        zoneLayer.firstChild.textContent = text + "\n";
        zoneLayer.firstChild.style.color = "transparent";
    };
    el.__h3paint = paint;
    el.addEventListener("input", () => { if (!el.__h3ghost?.typed) setGhost(el, null); paint(); sync(); });
    el.addEventListener("scroll", () => { sync(); hidePlus(); });
    // "+" on hover
    let raf = 0;
    el.addEventListener("mousemove", (e) => {
        if (raf) return;
        raf = requestAnimationFrame(() => { raf = 0; hover(el, node, zoneLayer, e.clientX, e.clientY); });
    });
    el.addEventListener("mouseleave", () => schedHidePlus());
    const ro = new ResizeObserver(sync);
    ro.observe(el);
    const timer = setInterval(() => { sync(); paint(); }, 400); // canvas moves, zoom, rewiring
    paint();
    sync();
}

// ================================================================ 14. GRAPH
// The wired references (numbered as the H3 backend numbers them), the video length, rewiring, the References node.
const currentGraph = () => app.canvas?.graph || app.graph;
function getLink(g, id) { return id == null || !g ? null : g.links?.get ? g.links.get(id) : g.links?.[id]; }

function originOf(g, input) {
    let link = getLink(g, input?.link);
    for (let i = 0; link && i < 20; i++) {
        const n = g.getNodeById(link.origin_id);
        if (!n) return null;
        if (n.type !== "Reroute") return { node: n, slot: link.origin_slot };
        link = getLink(g, n.inputs?.[0]?.link);
    }
    return null;
}

function describe(src) {
    const n = src?.node;
    if (!n) return { name: "?", thumb: null };
    let file = null;
    for (const w of n.widgets || [])
        if (["image", "video", "audio", "file", "upload"].includes(w.name) && typeof w.value === "string" && w.value) { file = w.value; break; }
    let thumb = n.imgs?.[0]?.src || null;
    if (!thumb && file && /\.(png|jpe?g|webp|gif|bmp)( \[\w+\])?$/i.test(file)) {
        const clean = file.replace(/ \[\w+\]$/, "");
        const i = clean.lastIndexOf("/");
        thumb = api.apiURL(`/view?filename=${encodeURIComponent(clean.slice(i + 1))}&type=input&subfolder=${encodeURIComponent(i >= 0 ? clean.slice(0, i) : "")}`);
    }
    return { name: file || n.title || n.type, thumb };
}

function slots(t, re) {
    return (t.inputs || []).map((inp) => { const m = inp.name?.match(re); return m ? { inp, idx: +m[1] } : null; })
        .filter(Boolean).sort((a, b) => a.idx - b.idx);
}

// Wired references of a References node (or an H3 node), numbered like the H3 backend.
function collectRefs(t) {
    const g = t.graph || currentGraph();
    const refs = [];
    const add = (kind, n, inp, note) => {
        const src = originOf(g, inp);
        refs.push({ kind, n, tag: `<${kind} ${n}>`, note, ...describe(src), key: `${kind}|${src?.node?.id}|${src?.slot}` });
    };
    if (t.type === H3_KEY_NODE) {
        let p = 0;
        for (const [name, note] of [["first_frame", "first frame"], ["last_frame", "last frame"]]) {
            const inp = t.inputs?.find((i) => i.name === name);
            if (inp?.link != null) add("Picture", ++p, inp, note);
        }
    } else {
        let p = 0, v = 0, a = 0;
        for (const { inp } of slots(t, /(?:^|\.)ref_image_(\d+)$/)) if (inp.link != null) add("Picture", ++p, inp);
        const tracks = new Map(slots(t, /(?:^|\.)ref_video_audio_(\d+)$/).map((x) => [x.idx, x.inp]));
        for (const { inp, idx } of slots(t, /(?:^|\.)ref_video_(\d+)$/)) {
            if (inp.link == null) continue;
            const tr = tracks.get(idx);
            if (tr?.link != null) add("Audio", ++a, tr, `sound of <Video ${v + 1}>`);
            add("Video", ++v, inp);
        }
        for (const { inp } of slots(t, /(?:^|\.)ref_audio_(\d+)$/)) if (inp.link != null) add("Audio", ++a, inp);
    }
    const seen = {};
    for (const r of refs) { seen[r.key] = (seen[r.key] || 0) + 1; r.key += "|" + seen[r.key]; }
    return refs;
}

// The H3 node the Prompt node's text goes to (following Reroute nodes).
function h3TargetOf(promptNode) {
    const g = promptNode.graph || currentGraph();
    const seen = new Set();
    const walk = (n) => {
        for (const lid of n.outputs?.[0]?.links || []) {
            const l = getLink(g, lid), t = l && g.getNodeById(l.target_id);
            if (!t || seen.has(t.id)) continue;
            seen.add(t.id);
            if (t.type === H3_REF_NODE || t.type === H3_KEY_NODE) return t;
            if (t.type === "Reroute") { const r = walk(t); if (r) return r; }
        }
        return null;
    };
    return walk(promptNode);
}

// Where the references come from: the References node wired in, else the H3 node the text feeds.
function refSourceOf(promptNode) {
    const g = promptNode.graph || currentGraph();
    return originOf(g, promptNode.inputs?.find((i) => i.name === "references"))?.node || h3TargetOf(promptNode);
}

function refsFor(promptNode) {
    const s = refSourceOf(promptNode);
    return s ? collectRefs(s) : [];
}

// Video length in seconds from the H3 node's `length` (snapped to its 17k+5 frame grid), if known.
function durationOf(promptNode) {
    const t = h3TargetOf(promptNode);
    if (!t || t.inputs?.find((i) => i.name === "length")?.link != null) return null;
    const v = t.widgets?.find((w) => w.name === "length")?.value;
    if (typeof v !== "number") return null;
    let n = Math.max(5, v);
    while (n % 17 !== 5) n++;
    return n / FPS;
}

// "Picture 2" -> "Picture 1" etc. so each tag keeps pointing at the same source.
function tagMap(prev, next) {
    const nextBy = new Map(next.map((r) => [r.key, r]));
    const map = new Map();
    for (const p of prev) {
        const n = nextBy.get(p.key);
        if (n && n.n !== p.n) map.set(`${p.kind} ${p.n}`, `${n.kind} ${n.n}`);
    }
    if (!map.size) return null;
    const taken = new Set(next.map((r) => `${r.kind} ${r.n}`));
    for (const p of prev) {
        const k = `${p.kind} ${p.n}`;
        // removed input whose number now belongs to another one: mark it instead of retargeting silently
        if (!nextBy.has(p.key) && !map.has(k) && taken.has(k)) map.set(k, `${p.kind} ?`);
    }
    return map;
}

function applyMap(text, map) {
    return text
        .replace(/<(Picture|Video|Audio) (\d+)>/g, (m, k, n) => (map.has(`${k} ${n}`) ? `<${map.get(`${k} ${n}`)}>` : m))
        .replace(/(?<!<)\bPicture (\d+) \(from /g, (m, n) => (map.has(`Picture ${n}`) ? `${map.get(`Picture ${n}`)} (from ` : m));
}

function renumber(text, prev, next) {
    const map = tagMap(prev, next);
    if (!map) return null;
    const out = applyMap(text, map);
    return out === text ? null : out;
}

const pad = (n, w) => String(n).padStart(w, "0");
function fmtTime(sec) { // MM:SS.mmm, as in "[Shot 2] At 00:03.500"
    const ms = Math.round(sec * 1000);
    return `${pad(Math.floor(ms / 60000), 2)}:${pad(Math.floor(ms / 1000) % 60, 2)}.${pad(ms % 1000, 3)}`;
}
function parseTime(q) { // "3", "3.5", "3,5", "3.5s", "1:05", "1:05.25", "00:03.500"
    let m = q.match(/^(\d+(?:[.,]\d+)?)s?$/);
    if (m) return parseFloat(m[1].replace(",", "."));
    m = q.match(/^(\d{1,2}):(\d{1,2}(?:[.,]\d+)?)$/);
    if (m) return +m[1] * 60 + parseFloat(m[2].replace(",", "."));
    return null;
}

// The task type the wiring sets: reference mode when references come through a References /
// Reference-to-Video node, else what the wired pictures' notes say (first frame, last frame).
function wiredMode(node) {
    const src = node && refSourceOf(node);
    if (src && src.type !== H3_KEY_NODE && collectRefs(src).length) return "Ref2VA";
    return modeOfNotes(node ? refsFor(node) : []);
}
// The task type of a node: what its text says, else its wiring.
const modeFor = (node, text) => modeOf(text, wiredMode(node));

function orderPanel(node) {
    const div = document.createElement("div");
    div.style.cssText = "font:11px sans-serif;color:#ccc;overflow:auto;padding:2px 4px;box-sizing:border-box";
    const w = node.addDOMWidget("order", "h3order", div, { serialize: false, hideOnZoom: false, getMinHeight: () => 40 });
    let rows = 1;
    w.computeSize = (width) => [width, 14 + rows * 30];
    let sig = null;
    const draw = () => {
        const refs = collectRefs(node);
        const s = refs.map((r) => r.key + r.n + r.thumb).join(";");
        if (s === sig) return;
        sig = s;
        div.innerHTML = "";
        if (!refs.length) { div.textContent = "Wire the same images/videos/audio as on the H3 node, in the same order."; rows = 1; }
        for (const r of refs) {
            const row = document.createElement("div");
            row.style.cssText = "display:flex;align-items:center;gap:6px;height:28px";
            const im = document.createElement(r.thumb ? "img" : "div");
            im.style.cssText = "width:24px;height:24px;border-radius:3px;object-fit:cover;background:#2a2c33;flex:none;display:flex;align-items:center;justify-content:center";
            if (r.thumb) im.src = r.thumb; else im.textContent = r.kind === "Video" ? "\u{1F39E}" : r.kind === "Audio" ? "\u{1F50A}" : "\u{1F5BC}";
            const t = document.createElement("span");
            t.innerHTML = '<b style="font-family:monospace;color:#fff;font-weight:normal"></b> <span style="color:#999"></span>';
            t.children[0].textContent = r.tag;
            t.children[1].textContent = r.note ? `${r.name} · ${r.note}` : r.name;
            row.append(im, t);
            div.appendChild(row);
        }
        rows = Math.max(1, refs.length);
        node.setSize([node.size[0], Math.max(node.size[1], node.computeSize()[1])]);
        node.setDirtyCanvas?.(true, true);
    };
    const timer = setInterval(() => { if (node.graph) draw(); }, 500);
    const removed = node.onRemoved;
    node.onRemoved = function () { clearInterval(timer); return removed?.apply(this, arguments); };
    draw();
}

const known = new Map(); // prompt node -> { src, refs, sig }
setInterval(() => {
    if (app.configuringGraph) return;
    for (const node of currentGraph()?._nodes || []) {
        if (node.type !== PROMPT_NODE) continue;
        const box = promptWidget(node)?.inputEl || document.querySelector(`[data-node-id="${node.id}"] textarea`);
        if (box) attachEditor(box, node);
        const src = refSourceOf(node);
        const refs = src ? collectRefs(src) : [];
        const sig = refs.map((r) => r.key + r.n).join(";");
        const prev = known.get(node);
        known.set(node, { src: src?.id, refs, sig });
        if (!prev || prev.sig === sig || prev.src !== src?.id) continue;
        const map = tagMap(prev.refs, refs);
        if (!map) continue;
        for (const ch of node.properties?.h3_characters || []) {
            const k = ch.picture?.slice(1, -1);
            if (k && map.has(k)) ch.picture = map.get(k).endsWith("?") ? null : `<${map.get(k)}>`;
        }
        const w = promptWidget(node);
        if (typeof w?.value !== "string") continue;
        const out = applyMap(w.value, map);
        if (out === w.value) continue;
        w.value = out;
        const el = w.inputEl || document.querySelector(`[data-node-id="${node.id}"] textarea`);
        if (el && el.value !== out) { el.value = out; el.dispatchEvent(new Event("input", { bubbles: true })); }
    }
}, 400);

app.registerExtension({
    name: "minimax.h3.prompthelpers",
    async beforeRegisterNodeDef(nodeType, nodeData) {
        if (nodeData.name === REFS_NODE) {
            const created = nodeType.prototype.onNodeCreated;
            nodeType.prototype.onNodeCreated = function () { const r = created?.apply(this, arguments); orderPanel(this); return r; };
        }
        if (nodeData.name === PROMPT_NODE) {
            const created = nodeType.prototype.onNodeCreated;
            nodeType.prototype.onNodeCreated = function () {
                const r = created?.apply(this, arguments);
                const w = promptWidget(this);
                const ph = "Type @ for pictures, characters, dialogue, shots & time, camera…";
                if (w?.inputEl) w.inputEl.placeholder = ph;
                if (w?.options) w.options.placeholder = ph;
                return r;
            };
        }
    },
});

export const _test = { MODES, WORDS, PLACES, NEXT, GROW, modeOf, doc, refItem, collectRefs, renumber, atMenu, searchAll, scan, context, refsFor, fmtTime, parseTime, tagMap,
    autoRef, autoBase, placeAt, choicesFor, parseSections, speakerMap, diagnose, colorRanges, attachEditor, jumpPlaceholder, plusZones, zoneAt, bodyShots, nextAt, defLine, retNote,
    introPhrase, nextListLine, sectionInsert, defInfo, nextEdit, selectedPlace, retLine, speakerLabels, tagItems, tagMatch, TAG_RE, tabAt };
