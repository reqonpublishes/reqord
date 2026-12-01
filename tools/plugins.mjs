// Adds plugins from other places to Reqord. add-plugin.bat opens this.
//
//   node tools/plugins.mjs                 ask what to add
//   node tools/plugins.mjs find <word>     look through Equicord's plugins
//   node tools/plugins.mjs add <name>      one of Equicord's, by name
//   node tools/plugins.mjs add <link>      a Vencord plugin on GitHub, GitLab or Codeberg
//   node tools/plugins.mjs remove <name>
//   node tools/plugins.mjs list
//
// A plugin stays as it was on the day it was added, so it never changes on its own. Adding
// it again gets its newest version. Nothing in a plugin is run while it is being added.

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { createInterface } from "node:readline/promises";

import { ADDED, checkout, EQUICORD, git, VENCORD, versions } from "./common.mjs";
import { alone, AUTHORS, builtInNames, copyPlugin, entryOf, finish, missingPlugins, mistakes, nameIn, place, readAdded, sourcesIn, takeOut, writeAdded } from "./mod.mjs";

const FOLDER = /^[A-Za-z0-9_][A-Za-z0-9_.-]*$/;
const LINK = /^https:\/\/(github\.com|gitlab\.com|codeberg\.org)\/([\w-][\w.-]*)\/([\w-][\w.-]*?)(?:\.git)?(?:\/tree\/([\w.-]+)\/([\w./-]+))?\/?$/;

const same = (a, b) => a.toLowerCase() === b.toLowerCase();

let input, closed;

/** What is typed, or nothing once there is nobody left to type it */
const ask = async question => {
    if (!input) {
        input = createInterface({ input: process.stdin, output: process.stdout });
        closed = new Promise(done => input.once("close", () => done("")));
    }
    return (await Promise.race([input.question(question).catch(() => ""), closed])).trim();
};

function equicord() {
    checkout(EQUICORD, "https://github.com/Equicord/Equicord", versions().equicord);

    const root = join(EQUICORD, "src", "equicordplugins");
    return readdirSync(root, { withFileTypes: true })
        .filter(entry => entry.isDirectory() && !entry.name.startsWith("_") && entryOf(join(root, entry.name)))
        .map(entry => {
            const dir = join(root, entry.name);
            const text = readFileSync(entryOf(dir), "utf8");
            const at = text.indexOf("definePlugin(");
            return {
                folder: entry.name,
                dir,
                name: nameIn(entryOf(dir)) ?? entry.name,
                about: at < 0 ? "" : text.slice(at).match(/\bdescription:\s*(["'`])(.+?)\1/)?.[2] ?? "",
                from: "Equicord",
                commit: versions().equicord
            };
        });
}

/** Equicord's authors, which nearly every one of its plugins names */
function saveAuthors() {
    const text = readFileSync(join(EQUICORD, "src", "utils", "constants.ts"), "utf8").replaceAll("\r\n", "\n");
    const start = text.indexOf("export const EquicordDevs = ");
    const end = start < 0 ? -1 : text.slice(start).search(/\n\}[^\n]*;/);
    if (end < 0) throw new Error("Equicord has changed how it lists its authors");

    const stop = text.indexOf("\n", start + end + 1);
    mkdirSync(ADDED, { recursive: true });
    writeFileSync(AUTHORS, `// From Equicord, https://github.com/Equicord/Equicord (GPL-3.0-or-later)\nimport type { Dev } from "@utils/constants";\n\n${text.slice(start, stop < 0 ? undefined : stop)}\n`);
}

/** The plugins behind a link: the whole project, or each folder in it that is one */
function fromLink(link, work) {
    const [, host, owner, repo, branch, path] = link.match(LINK);
    if (path?.split("/").some(part => !part || part.startsWith("."))) throw new Error("That link does not lead to a folder");

    const clone = join(work, "clone");
    execFileSync("git", ["-c", "core.symlinks=false", "clone", "--quiet", "--depth", "1", ...branch ? ["--branch", branch] : [], "--", `https://${host}/${owner}/${repo}`, clone],
        { stdio: ["ignore", "ignore", "pipe"], env: { ...process.env, GIT_TERMINAL_PROMPT: "0" } });
    const commit = git(clone, "rev-parse", "HEAD");

    const root = path ? join(clone, path) : clone;
    if (!existsSync(root)) throw new Error("That folder is not in the project");

    const pick = (dir, folder) => {
        const entry = entryOf(dir);
        const name = entry && nameIn(entry);
        return name ? [{ folder, dir, name, about: "", from: link, commit }] : [];
    };

    const whole = pick(root, path ? basename(path) : repo);
    if (whole.length) return whole;
    return readdirSync(root, { withFileTypes: true })
        .filter(entry => entry.isDirectory() && !/^[._]/.test(entry.name))
        .flatMap(entry => pick(join(root, entry.name), entry.name));
}

/** What its code looks able to do. Finding nothing proves nothing, which is said beside it */
function abilities(dir) {
    const text = sourcesIn(dir).map(file => readFileSync(file, "utf8")).join("\n");
    const can = [];
    if (["native.ts", "native.js", "native"].some(name => existsSync(join(dir, name)))) can.push("use files and programs on this PC");
    if (/\bsendMessage\b|\beditMessage\b|RestAPI\.(post|put|patch|del)\b|saveProfileChanges|saveAccountChanges/.test(text)) can.push("send or change things on Discord as you");
    if (/\bfetch\(|XMLHttpRequest|new WebSocket\(|https?\.(get|request)\(/.test(text)) can.push("connect to other websites");
    return can;
}

/** Why a plugin cannot be added, or nothing when it can */
function problem(plugin) {
    if (!FOLDER.test(plugin.folder)) return "its folder has a name Reqord cannot use";

    const built = builtInNames();
    if ([...built].some(name => same(name, plugin.name))) return "Reqord already has a plugin with this name";

    const added = readAdded();
    const taken = Object.entries(added).find(([folder, one]) => same(one.name, plugin.name) !== same(folder, plugin.folder));
    if (taken) return `it clashes with ${taken[1].name}, which you added before`;
    if (existsSync(join(VENCORD, "src", "userplugins", plugin.folder)) && !added[plugin.folder]) return "Reqord already has a folder with this name";

    // The ends Vencord goes by, which leave a plugin out of every build Reqord uses
    const target = plugin.folder.split(".").slice(1).at(-1);
    if (target && !["desktop", "vesktop"].includes(target)) return `it is only made for ${target}`;

    const missing = missingPlugins(plugin.dir, new Set([...built, ...Object.values(added).map(one => one.name)]));
    if (missing.length) return `it needs ${missing.join(", ")}, which Reqord does not have`;
}

async function add(plugin, sure) {
    const why = problem(plugin);
    if (why) return console.log(`\n  ${plugin.name} cannot be added: ${why}.`);

    const can = abilities(plugin.dir);
    console.log(`\n  ${plugin.name}${plugin.about ? " - " + plugin.about : ""}`);
    console.log(`  From: ${plugin.from}`);
    if (can.length) console.log(`  It can: ${can.join(", ")}`);
    console.log("  Any plugin can see everything in your Discord, so only add ones you trust.");
    if (!sure && !/^y(es)?$/i.test(await ask("\n  Add it? (y/n) "))) return console.log("  Not added.");

    console.log("\n  Checking that it fits...");
    const before = readAdded();
    const { folder, name, from, commit } = plugin;
    const kept = join(ADDED, folder);
    const spare = mkdtempSync(join(tmpdir(), "reqord-old-"));

    try {
        if (from === "Equicord") saveAuthors();
        if (before[folder]) copyPlugin(kept, join(spare, folder));

        place(folder, plugin.dir);
        const found = mistakes()[folder];
        if (found) {
            takeOut(folder);
            if (before[folder]) place(folder);
            return console.log(`  ${name} does not fit Vencord, so it was not added:\n    ${found.slice(0, 3).join("\n    ")}`);
        }

        copyPlugin(plugin.dir, kept);
        writeAdded({ ...before, [folder]: { name, from, commit } });

        let left;
        try {
            left = finish();
        } catch (e) {
            left = { [name]: e.message };
        }
        if (!(name in left)) return console.log(`\n  Added ${name}. Press Ctrl+R in Reqord, then turn it on in Settings > Vencord > Plugins.${can[0]?.startsWith("use files") ? "\n  This one needs Reqord closed and opened again instead." : ""}`);

        // Back to how it was, with the version from before if there was one
        rmSync(kept, { recursive: true, force: true });
        takeOut(folder);
        if (before[folder]) copyPlugin(join(spare, folder), kept);
        writeAdded(before);
        finish();
        console.log(`\n  ${name} was not added: ${left[name]}`);
    } finally {
        rmSync(spare, { recursive: true, force: true });
    }
}

function remove(name) {
    const added = readAdded();
    const folder = Object.keys(added).find(one => same(one, name) || same(added[one].name, name));
    if (!folder) return console.log(`\n  You have not added a plugin called ${name}.`);

    const { [folder]: gone, ...rest } = added;
    writeAdded(rest);
    takeOut(folder);
    finish();
    rmSync(join(ADDED, folder), { recursive: true, force: true });
    console.log(`\n  Removed ${gone.name}. Press Ctrl+R in Reqord.`);
}

function list() {
    const added = Object.values(readAdded());
    console.log(added.length ? "\n  Added plugins:" : "\n  You have not added any plugins yet.");
    for (const { name, from } of added) console.log(`    ${name} (${from})`);
}

function find(word) {
    const found = equicord().filter(({ name, folder, about }) => `${name} ${folder} ${about}`.toLowerCase().includes(word.toLowerCase()));
    console.log(found.length ? "" : `\n  Equicord has nothing like "${word}".`);
    for (const { name, about } of found.slice(0, 25)) console.log(`    ${name}${about ? " - " + about : ""}`);
    if (found.length > 25) console.log(`    ...and ${found.length - 25} more. Try a longer word.`);
}

async function addFrom(what, sure) {
    if (!/^https?:/i.test(what)) {
        const plugin = equicord().find(one => same(one.name, what) || same(one.folder, what));
        return plugin ? add(plugin, sure) : find(what);
    }
    if (!LINK.test(what)) return console.log("\n  That is not a link to a project on GitHub, GitLab or Codeberg.");

    const work = mkdtempSync(join(tmpdir(), "reqord-add-"));
    try {
        const found = fromLink(what, work);
        if (!found.length) return console.log("\n  There is no Vencord or Equicord plugin there. BetterDiscord and Replugged plugins are made differently, so they cannot be added.");
        if (found.length === 1) return await add(found[0], sure);

        console.log("\n  There is more than one plugin there:");
        for (const { name } of found) console.log(`    ${name}`);
        const name = await ask("\n  Which one? ");
        const plugin = found.find(one => same(one.name, name));
        if (plugin) await add(plugin, sure);
        else console.log("  Not added.");
    } finally {
        rmSync(work, { recursive: true, force: true, maxRetries: 3 });
    }
}

async function menu() {
    console.log("\n  Add a plugin to Reqord\n");
    console.log("  Type a name or a word to look through Equicord's plugins, or paste a link.");
    console.log("  You can also type: list, remove <name>. Press Enter on its own to close.");
    for (let said; (said = await ask("\n> "));) {
        try {
            if (same(said, "list")) list();
            else if (/^remove /i.test(said)) await alone(() => remove(said.slice(7).trim()));
            else await alone(() => addFrom(said));
        } catch (e) {
            console.error(`\n  ${e.stderr?.toString().trim() || e.message}`);
        }
    }
}

try {
    if (!existsSync(join(VENCORD, "src"))) throw new Error("Reqord is not installed yet. Run install.bat first.");

    const [command, ...rest] = process.argv.slice(2);
    const sure = rest.includes("--yes");
    const what = rest.filter(part => part !== "--yes").join(" ").trim();

    if (!command) await menu();
    else if (command === "list") list();
    else if (command === "find" && what) await alone(() => find(what));
    else if (command === "add" && what) await alone(() => addFrom(what, sure));
    else if (command === "remove" && what) await alone(() => remove(what));
    else throw new Error("Use it with: find <word>, add <name or link>, remove <name>, or list");
} catch (e) {
    console.error(`\n  ${e.stderr?.toString().trim() || e.message}`);
    process.exitCode = 1;
} finally {
    input?.close();
}
