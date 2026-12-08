// Loads the frontend file without ComfyUI (its two imports become stubs) and exports its test API.
import { readFileSync, writeFileSync, mkdtempSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, "..", "web", "h3_prompt_builder.js"), "utf8")
    .replace(/^import \{ app \}.*$/m, "const app = { registerExtension() {}, graph: null };")
    .replace(/^import \{ api \}.*$/m, "const api = { apiURL: (x) => x };");
const tmp = join(mkdtempSync(join(tmpdir(), "h3rules-")), "h3.mjs");
writeFileSync(tmp, src);
globalThis.window = { addEventListener() {} };
globalThis.localStorage = { getItem() { return null; }, setItem() {} };
globalThis.document = { addEventListener() {}, createElement: () => ({ style: {}, appendChild() {}, addEventListener() {} }), head: { appendChild() {} } };
globalThis.setInterval = () => 0;
globalThis.HTMLTextAreaElement = class {};
export const { _test: T } = await import(pathToFileURL(tmp).href);

// The official prompts (tests/official), each with the references its tags need, wired as the task needs them.
export function officialPrompts() {
    const dir = join(here, "official");
    const meta = JSON.parse(readFileSync(join(dir, "sources.json"), "utf8")).prompts;
    return meta.map(({ file, mode, source }) => {
        const text = readFileSync(join(dir, file), "utf8").trim();
        const most = (kind) => Math.max(0, ...[...text.matchAll(new RegExp(`\\b${kind} (\\d+)\\b`, "g"))].map((m) => +m[1]));
        const note = (kind, n) => (kind !== "Picture" ? undefined
            : mode === "I2VA" ? (n === 1 ? "first frame" : undefined)
            : mode === "FL2VA" ? (n === 1 ? "first frame" : n === 2 ? "last frame" : undefined)
            : mode === "L2VA" ? (n === 1 ? "last frame" : undefined) : undefined);
        const refs = ["Picture", "Video", "Audio"].flatMap((kind) => Array.from({ length: most(kind) }, (_, i) =>
            ({ kind, n: i + 1, tag: `<${kind} ${i + 1}>`, name: `${kind.toLowerCase()}${i + 1}`, note: note(kind, i + 1) })));
        return { file, mode, source, text, refs };
    });
}
