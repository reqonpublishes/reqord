// Puts Reqord into a Discord, or takes it out again.
//
//   node tools/discord.mjs add <stable|ptb|canary>
//   node tools/discord.mjs remove <stable|ptb|canary>
//   node tools/discord.mjs list
//
// Only the Discord that is named is touched, and it has to be closed first. Discord's own
// file is kept beside Reqord's, the same way Vencord does it. If Vencord was there, taking
// Reqord out puts Vencord back.

import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { HOME, MOD } from "./common.mjs";
import { alone } from "./mod.mjs";

const DISCORDS = {
    stable: { name: "Discord", folder: "Discord" },
    ptb: { name: "Discord PTB", folder: "DiscordPTB" },
    canary: { name: "Discord Canary", folder: "DiscordCanary" }
};

const PATCHER = join(MOD, "patcher.js");
/** Which mod each Discord had before Reqord, by the file it loaded */
const BEFORE = join(HOME, "before.json");

const readBefore = () => existsSync(BEFORE) ? JSON.parse(readFileSync(BEFORE, "utf8")) : {};

function writeBefore(before) {
    writeFileSync(BEFORE + ".tmp", JSON.stringify(before, null, 4));
    renameSync(BEFORE + ".tmp", BEFORE);
}

/** A tiny app.asar that only loads the given file. The numbers are how asar says its sizes */
function loader(patcher) {
    const files = { "index.js": `require(${JSON.stringify(patcher)})`, "package.json": '{"name":"discord","main":"index.js"}' };
    let offset = 0;
    const list = {};
    for (const [name, text] of Object.entries(files)) {
        list[name] = { size: Buffer.byteLength(text), offset: String(offset) };
        offset += Buffer.byteLength(text);
    }

    const json = Buffer.from(JSON.stringify({ files: list }));
    const padded = Math.ceil(json.length / 4) * 4;
    const head = Buffer.alloc(16 + padded);
    [4, padded + 8, padded + 4, json.length].forEach((size, i) => head.writeUInt32LE(size, i * 4));
    json.copy(head, 16);
    return Buffer.concat([head, ...Object.values(files).map(text => Buffer.from(text))]);
}

/** The file a loader loads, or null when this is Discord's own app.asar */
function loads(asar) {
    if (statSync(asar).size > 10_000) return null;
    const found = readFileSync(asar, "utf8").match(/require\(("(?:[^"\\]|\\.)*")\)/);
    return found ? JSON.parse(found[1]) : null;
}

/** Every version of it that is there. Discord keeps the last one beside the newest */
function versionsOf({ folder }) {
    const dir = join(process.env.LOCALAPPDATA, folder);
    if (!existsSync(dir)) return [];
    return readdirSync(dir)
        .filter(name => /^app-[\d.]+$/.test(name))
        .map(name => join(dir, name, "resources"))
        .filter(resources => existsSync(join(resources, "app.asar")));
}

function isOpen({ folder }) {
    const found = execFileSync("tasklist", ["/FI", `IMAGENAME eq ${folder}.exe`, "/FO", "CSV", "/NH"], { encoding: "utf8" });
    return found.toLowerCase().includes(`"${folder.toLowerCase()}.exe"`);
}

function use(resources, patcher) {
    const asar = join(resources, "app.asar");
    const own = join(resources, "_app.asar");
    const next = join(resources, "app.asar.reqord");
    const now = loads(asar);

    if (now && !existsSync(own)) throw new Error(`Discord's own file is missing from ${resources}. Install Discord again first.`);

    writeFileSync(next, loader(patcher));
    try {
        if (now) return renameSync(next, asar);

        // An update can put Discord's own file back and leave the last one beside it
        rmSync(own, { force: true });
        renameSync(asar, own);
        try {
            renameSync(next, asar);
        } catch (e) {
            renameSync(own, asar);
            throw e;
        }
    } finally {
        rmSync(next, { force: true });
    }
}

function add(which, discord) {
    for (const name of ["patcher.js", "preload.js", "renderer.js", "renderer.css"]) {
        if (!existsSync(join(MOD, name))) throw new Error("Reqord has not been built yet. Run: node tools/update.mjs");
    }

    const all = versionsOf(discord);
    const other = all.map(resources => loads(join(resources, "app.asar"))).filter(file => file && file !== PATCHER).at(-1);
    if (other) writeBefore({ ...readBefore(), [which]: other });

    for (const resources of all) use(resources, PATCHER);
    console.log(`Reqord is in ${discord.name}${other ? ", in place of what was there" : ""}. Open it to use it.`);
}

function remove(which, discord) {
    const { [which]: other, ...rest } = readBefore();
    const back = other && existsSync(other) ? other : null;

    for (const resources of versionsOf(discord)) {
        const asar = join(resources, "app.asar");
        if (loads(asar) !== PATCHER) continue;

        if (back) use(resources, back);
        else renameSync(join(resources, "_app.asar"), asar);
    }
    writeBefore(rest);
    console.log(`Reqord is out of ${discord.name}${back ? ", and what was there before is back" : ""}.`);
}

function list() {
    for (const [which, discord] of Object.entries(DISCORDS)) {
        const found = versionsOf(discord).map(resources => loads(join(resources, "app.asar")));
        const said = !found.length ? "not installed"
            : found.every(file => file === PATCHER) ? "has Reqord"
                : found.some(Boolean) ? `loads ${found.filter(Boolean).at(-1)}` : "no mod";
        console.log(`${which}: ${said}`);
    }
}

try {
    const [command, which] = process.argv.slice(2);
    const discord = Object.hasOwn(DISCORDS, which ?? "") ? DISCORDS[which] : null;

    if (command === "list") list();
    else if (!discord || !["add", "remove"].includes(command)) throw new Error("Use it with: add, remove or list, then stable, ptb or canary");
    else if (!versionsOf(discord).length) throw new Error(`${discord.name} is not installed`);
    else if (isOpen(discord)) throw new Error(`${discord.name} is open. Right-click its icon by the clock, choose Quit, then try again.`);
    else await alone(() => command === "add" ? add(which, discord) : remove(which, discord));
} catch (e) {
    console.error(`\n  ${e.message}`);
    process.exitCode = 1;
}
