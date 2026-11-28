import fs from "node:fs";
import path from "node:path";

const paths = process.argv.slice(2).map((item) => path.resolve(item));
const outputPath = paths.at(-1);
const inputPaths = paths.slice(0, -1);
if (inputPaths.length < 2 || !outputPath) {
  throw new Error("usage: node tools/combine_visual_metadata.mjs <input1.json> <input2.json> [...] <output.json>");
}

const inputs = inputPaths.map((file) => JSON.parse(fs.readFileSync(file, "utf8")));
const visuals = inputs.flatMap((input) => input.visuals ?? []);
if (visuals.length !== 384) throw new Error(`expected 384 visuals, got ${visuals.length}`);

const targetKeys = visuals.map((item) => `${item.course}|${item.lessonNo}|${item.slide}`);
const sourceKeys = visuals.map((item) => `${item.sourcePdf}|${item.sourcePage}`);
const hashes = visuals.map((item) => item.sha256);
for (const [label, values] of [["targets", targetKeys], ["source pages", sourceKeys], ["hashes", hashes]]) {
  const unique = new Set(values);
  if (unique.size !== values.length) throw new Error(`${label} are not unique: ${unique.size}/${values.length}`);
}

const allowedSlides = new Set([3, 5, 6, 8, 10, 12, 14, 15, 18, 20, 21, 23]);
const courseCounts = {};
for (const item of visuals) {
  if (!allowedSlides.has(item.slide)) throw new Error(`invalid visual slide: ${JSON.stringify(item)}`);
  if (!fs.existsSync(path.resolve(item.assetFile))) throw new Error(`missing asset: ${item.assetFile}`);
  courseCounts[item.course] = (courseCounts[item.course] ?? 0) + 1;
}
if (courseCounts["大学物理1"] !== 192 || courseCounts["大学物理2"] !== 192) {
  throw new Error(`unexpected course counts: ${JSON.stringify(courseCounts)}`);
}

const payload = {
  schemaVersion: 1,
  visualCount: visuals.length,
  courseCounts,
  visuals,
};
fs.mkdirSync(path.dirname(outputPath), { recursive: true });
fs.writeFileSync(outputPath, `${JSON.stringify(payload, null, 2)}\n`, "utf8");
console.log(`wrote ${visuals.length} visuals to ${outputPath}`);
