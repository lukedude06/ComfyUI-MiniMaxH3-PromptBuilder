// The official prompts are the reference: the node must read each one as the developers wrote it, and
// what it writes itself should be what they wrote.
// Run: node tests/official.mjs   (no ComfyUI needed)
import { T, officialPrompts } from "./load.mjs";

const fails = [];
const check = (ok, what) => { if (!ok) fails.push(what); };
const strip = (s) => s.replace(/\u0001|\u0002/g, "");
// the fixed words of a piece the node writes: the parts between its "…" placeholders
const chunks = (s) => strip(s).split("…").map((x) => x.trim().replace(/^[,.]\s*|[,]\s*$/g, "")).filter((x) => x.split(/\s+/).length >= 2);
let hit = 0, total = 0;
const replay = (what, ok, at) => { total++; if (ok) hit++; else misses.push(`${at}: ${what}`); };
const misses = [];

for (const p of officialPrompts()) {
    const at = `${p.file} (${p.mode})`;
    // 1. no problem on an official prompt: every rule agrees with the developers
    const probs = T.diagnose(p.text, { refs: p.refs, hasSource: p.refs.some((r) => r.kind === "Video"), duration: null, chars: [] });
    for (const d of probs) check(false, `${at}: [${d.sev}] "${p.text.slice(d.start, d.end).slice(0, 40)}" ${d.msg}`);
    // 2. the task type is read from the text
    check(T.modeOf(p.text) === p.mode, `${at}: read as ${T.modeOf(p.text)}`);
    // 3. each shot is found once, in order, and only in the description
    const shots = T.bodyShots(p.text);
    check(shots.length > 0 && shots.every((s, i) => s.n === i + 1), `${at}: shots read as ${JSON.stringify(shots.map((s) => s.n))}`);
    if (!shots.length) continue;

    // 4. replay: what the node writes for this task type, against what the developers wrote
    const M = T.MODES[p.mode];
    // the frame line, exactly (it is fixed text)
    if (M.frame) {
        const S = [...p.text.matchAll(/aligns with the (\d+\.\d\d)-second mark/g)].pop()?.[1] ?? "0.00";
        const line = M.frame(shots.length, S), first = p.text.split("\n")[0];
        check(line === first, `${at}: frame line\n  node:     ${line}\n  official: ${first}`);
        replay("frame line", line === first, at);
    }
    // Shot 1: the opening of the task type
    const s1 = p.text.slice(shots[0].start, shots[0].end);
    const open = T.nextAt(p.text.slice(0, shots[0].tagEnd), shots[0].tagEnd, {})?.text ?? "";
    for (const c of chunks(open)) replay(`opening "${c}"`, s1.toLowerCase().includes(c.toLowerCase()), at);
    // later shots: the cut phrase and the shot size after it
    for (const s of shots.slice(1)) {
        const real = p.text.slice(s.start, s.end), cut = real.match(/[Tt]he (?:camera|shot) \w+ to/)?.[0];
        const pre = p.text.slice(0, s.tagEnd), pred = strip(T.nextAt(pre, pre.length, {})?.text ?? "");
        const pcut = pred.match(/the (?:camera|shot) \w+ to/)?.[0];
        replay(`cut "${pcut}" (official "${cut}")`, !!cut && pcut === cut.toLowerCase(), at);
        if (cut) {
            const after = p.text.slice(0, s.start + real.indexOf(cut) + cut.length);
            const size = strip(T.nextAt(after, after.length, {})?.text ?? "").match(/^ an? (.+?) of /)?.[1];
            const realSize = real.slice(real.indexOf(cut) + cut.length).match(/^ an? ([a-z -]*?(?:close-up|shot))\b/)?.[1];
            replay(`size "${size}" (official "${realSize}")`, !!realSize && size === realSize, at);
        }
    }
    // the last shot of a last-frame task: the landing on the last frame
    if (M.land) {
        const last = p.text.slice(shots[shots.length - 1].start, shots[shots.length - 1].end);
        for (const c of chunks(M.land.text)) replay(`landing "${c}"`, last.includes(c), at);
    }
}
if (fails.length) { console.log(fails.join("\n")); console.log(`\n${fails.length} official mismatches`); process.exit(1); }
console.log(`All ${officialPrompts().length} official prompts read as written.`);
console.log(`Replay: ${hit} of ${total} fixed forms the node writes match the official prompts (${Math.round((100 * hit) / total)}%).`);
if (process.argv.includes("-v")) console.log(misses.map((m) => "  differs: " + m).join("\n"));
