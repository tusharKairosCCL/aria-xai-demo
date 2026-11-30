// After `build:pages`: turn the SPA shell into index.html and 404.html so GitHub Pages
// serves the app at its root and on any deep link (e.g. /agents/core/cognitive-core).
import { copyFileSync, existsSync, writeFileSync } from "node:fs";

const out = "dist/client";
const shell = `${out}/_shell.html`;
if (!existsSync(shell)) throw new Error(`${shell} not found: run the Pages build first`);
copyFileSync(shell, `${out}/index.html`);
copyFileSync(shell, `${out}/404.html`);
writeFileSync(`${out}/.nojekyll`, "");
console.log("Pages output ready in", out);
