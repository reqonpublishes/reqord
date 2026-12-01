// Draws assets/icon.svg at every size the app needs, with Edge, and packs them into an .ico.
// Only needed after changing the icon: node tools/art.mjs

import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const ASSETS = resolve(import.meta.dirname, "..", "assets");
const EDGE = ["C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Microsoft/Edge/Application/msedge.exe"].find(existsSync);
if (!EDGE) throw new Error("Microsoft Edge is needed to draw the icon");

const svg = readFileSync(join(ASSETS, "icon.svg"), "utf8");
const work = mkdtempSync(join(tmpdir(), "reqord-art-"));

/** Edge will not open a window smaller than a few hundred pixels, so small ones are cut from a big one */
function draw(size, { dot = false } = {}) {
    const page = join(work, "page.html");
    const out = join(work, `${size}${dot}.png`);
    const badge = dot ? `<circle cx="400" cy="400" r="104" fill="#f23f43" stroke="#111214" stroke-width="28"/>` : "";
    writeFileSync(page, `<!doctype html><style>*{margin:0}body{overflow:hidden}svg{display:block;width:100vw;height:100vh}</style>${svg.replace("</svg>", badge + "</svg>")}`);
    execFileSync(EDGE, ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--default-background-color=00000000", `--user-data-dir=${join(work, "edge")}`,
        `--force-device-scale-factor=${size / 512}`, "--window-size=512,512", `--screenshot=${out}`, pathToFileURL(page).href], { stdio: "ignore" });

    const png = readFileSync(out);
    const [w, h] = [png.readUInt32BE(16), png.readUInt32BE(20)];
    if (w !== size || h !== size) throw new Error(`Edge drew ${w}x${h}, not ${size}x${size}`);
    return png;
}

const sizes = [16, 24, 32, 48, 64, 128, 256];
const images = sizes.map(size => draw(size));
const head = Buffer.alloc(6 + sizes.length * 16);
head.writeUInt16LE(1, 2);
head.writeUInt16LE(sizes.length, 4);
let at = head.length;
sizes.forEach((size, i) => {
    const entry = 6 + i * 16;
    head.writeUInt8(size % 256, entry);
    head.writeUInt8(size % 256, entry + 1);
    head.writeUInt16LE(1, entry + 4);
    head.writeUInt16LE(32, entry + 6);
    head.writeUInt32LE(images[i].length, entry + 8);
    head.writeUInt32LE(at, entry + 12);
    at += images[i].length;
});

writeFileSync(join(ASSETS, "icon.ico"), Buffer.concat([head, ...images]));
writeFileSync(join(ASSETS, "icon.png"), draw(256));
writeFileSync(join(ASSETS, "tray.png"), draw(64));
writeFileSync(join(ASSETS, "trayUnread.png"), draw(64, { dot: true }));
try { rmSync(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* Edge can hold on to it a little longer */ }
console.log("Drawn.");
