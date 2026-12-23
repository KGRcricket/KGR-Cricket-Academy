// Copies the text-reading files (Tesseract) from node_modules to public/ocr, so payment
// screenshots are read on the student's own device and nothing comes from another website.
// Runs before `npm run dev` and `npm run build`. The folder name must match src/lib/read-screenshot.ts.
import { copyFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const from = (...path) => join(root, "node_modules", ...path);
const to = join(root, "public/ocr/v7");

mkdirSync(to, { recursive: true });
copyFileSync(from("tesseract.js/dist/worker.min.js"), join(to, "worker.min.js"));
for (const kind of ["", "-simd", "-relaxedsimd"]) {
  const file = `tesseract-core${kind}-lstm.wasm.js`;
  copyFileSync(from("tesseract.js-core", file), join(to, file));
}
copyFileSync(from("@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz"), join(to, "eng.traineddata.gz"));
