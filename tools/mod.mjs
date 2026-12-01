// Builds what Reqord loads: Vencord, your own plugins, and any added from elsewhere.
//
// Your own come first, from their tested version, and are built alone. Added ones go in
// after, and one that does not fit is left out - so nobody else's plugin can stop Reqord.

import { execFileSync, spawnSync } from "node:child_process";
import { copyFileSync, cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";

import { brand } from "./brand.mjs";
import { ADDED, checkout, git, HOME, MOD, OWN, pnpm, ROOT, VENCORD } from "./common.mjs";

const OWN_URL = "https://github.com/reqonpublishes/vencord-custom-plugins";
const USER = join(VENCORD, "src", "userplugins");
const LIST = join(ADDED, "added.json");
const LOCK = join(HOME, "busy");

/** Folders starting with _ are not plugins to Vencord, so the authors can be kept in one */
const SHARED = "_reqord";
export const AUTHORS = join(ADDED, "_authors.ts");

/** For Discord itself, then for the Reqord app */
const NEEDED = ["patcher.js", "preload.js", "renderer.js", "renderer.css", "vencordDesktopMain.js", "vencordDesktopPreload.js", "vencordDesktopRenderer.js", "vencordDesktopRenderer.css"];

/** { folder: { name, from, commit } } */
export function readAdded() {
    if (!existsSync(LIST)) return {};
    return JSON.parse(readFileSync(LIST, "utf8"));
}

export function writeAdded(added) {
    mkdirSync(ADDED, { recursive: true });
    writeFileSync(LIST + ".tmp", JSON.stringify(added, null, 4));
    renameSync(LIST + ".tmp", LIST);
}

/** One build at a time: the daily update and adding a plugin share their folders */
export async function alone(run) {
    mkdirSync(HOME, { recursive: true });
    try {
        mkdirSync(LOCK);
    } catch {
        if (Date.now() - statSync(LOCK).mtimeMs < 30 * 60_000) throw new Error("Reqord is already being built. Try again in a few minutes.");
        rmSync(LOCK, { recursive: true, force: true });
        mkdirSync(LOCK);
    }
    try {
        return await run();
    } finally {
        rmSync(LOCK, { recursive: true, force: true });
    }
}

export function sourcesIn(dir) {
    return readdirSync(dir, { recursive: true, withFileTypes: true })
        .filter(entry => entry.isFile() && /\.[jt]sx?$/.test(entry.name))
        .map(entry => join(entry.parentPath, entry.name));
}

export const entryOf = dir => ["index.ts", "index.tsx", "index.js", "index.jsx"].map(name => join(dir, name)).find(existsSync);

/** A plugin's own name, which is what Vencord keeps it under - not its folder */
export function nameIn(file) {
    const text = readFileSync(file, "utf8");
    const at = text.indexOf("definePlugin(");
    return at < 0 ? null : text.slice(at).match(/\bname:\s*(["'`])(.+?)\1/)?.[2] ?? null;
}

/** Every plugin that is there without the added ones, by name */
export function builtInNames() {
    const added = new Set(Object.keys(readAdded()));
    const names = new Set();
    for (const dir of ["plugins/_api", "plugins/_core", "plugins", "userplugins"].map(part => join(VENCORD, "src", part))) {
        if (!existsSync(dir)) continue;
        for (const entry of readdirSync(dir, { withFileTypes: true })) {
            if (entry.name.startsWith("_") || dir === USER && added.has(entry.name)) continue;
            const file = entry.isDirectory() ? entryOf(join(dir, entry.name)) : join(dir, entry.name);
            const name = file && nameIn(file);
            if (name) names.add(name);
        }
    }
    return names;
}

/** Copy a plugin without its history, or any link that could lead out of its folder */
export function copyPlugin(from, to) {
    rmSync(to, { recursive: true, force: true });
    cpSync(from, to, {
        recursive: true,
        filter: path => !/(^|[\\/])(\.git|node_modules)$/.test(path) && !lstatSync(path).isSymbolicLink()
    });
}

/** Equicord keeps its authors beside Vencord's, so that import is pointed at a copy of them */
function useAuthors(dir) {
    for (const file of sourcesIn(dir)) {
        const text = readFileSync(file, "utf8");
        const next = text.replace(/import\s*\{([^}]*)\}\s*from\s*(["'])@utils\/constants\2;?/g, (whole, list) => {
            const parts = list.split(",").map(part => part.trim()).filter(Boolean);
            const theirs = parts.filter(part => /^EquicordDevs\b/.test(part));
            if (!theirs.length) return whole;

            const rest = parts.filter(part => !theirs.includes(part));
            const path = relative(dirname(file), join(USER, SHARED, "authors")).replaceAll("\\", "/");
            return (rest.length ? `import { ${rest.join(", ")} } from "@utils/constants";\n` : "")
                + `import { ${theirs.join(", ")} } from "${path}";`;
        });
        if (next !== text) writeFileSync(file, next);
    }
}

/** Put an added plugin where Vencord builds it from */
export function place(folder, from = join(ADDED, folder)) {
    if (existsSync(AUTHORS)) {
        mkdirSync(join(USER, SHARED), { recursive: true });
        copyFileSync(AUTHORS, join(USER, SHARED, "authors.ts"));
    }
    copyPlugin(from, join(USER, folder));
    useAuthors(join(USER, folder));
}

export const takeOut = folder => rmSync(join(USER, folder), { recursive: true, force: true });

/** What TypeScript finds wrong, by the folder it is in. "" is anywhere else */
export function mistakes() {
    const { stdout, error, status } = spawnSync("pnpm exec tsc --noEmit --pretty false", { cwd: VENCORD, shell: true, encoding: "utf8", maxBuffer: 1 << 28 });
    if (error) throw error;

    const found = {};
    for (const line of stdout.split(/\r?\n/)) {
        const said = line.match(/^(.+?)\(\d+,\d+\): error TS\d+: (.*)/);
        if (!said) continue;
        const folder = said[1].replaceAll("\\", "/").match(/^src\/userplugins\/([^/]+)/)?.[1] ?? "";
        (found[folder] ??= []).push(said[2]);
    }
    if (status !== 0 && !Object.keys(found).length) throw new Error("TypeScript could not check the plugins:\n" + stdout.slice(0, 2000));
    return found;
}

/** Plugins this one says it needs that are not there. TypeScript cannot see these: they are only names */
export function missingPlugins(dir, names) {
    const text = readFileSync(entryOf(dir), "utf8");
    const needed = text.match(/\bdependencies:\s*\[([^\]]*)\]/)?.[1].match(/["'`]([^"'`]+)["'`]/g)?.map(name => name.slice(1, -1)) ?? [];
    return needed.filter(name => !names.has(name));
}

/** The newest version of your own plugins that passed every check */
export function newest() {
    const stable = git(ROOT, "ls-remote", OWN_URL, "refs/heads/stable").split(/\s/)[0];
    if (!/^[0-9a-f]{40}$/.test(stable)) throw new Error("Could not see which plugins are newest");
    return stable;
}

/** What a build is made from. A change to Reqord itself also needs a new one */
export const versionOf = stable => `${stable} ${git(ROOT, "rev-parse", "HEAD")}`;

/** Get your own plugins and the Vencord they were tested with, and make it Reqord */
export function buildOwn(stable) {
    checkout(OWN, OWN_URL, stable);

    const wanted = readFileSync(join(OWN, "vencord-version.txt"), "utf8").trim();
    if (!existsSync(join(VENCORD, ".git"))) checkout(VENCORD, "https://github.com/Vendicated/Vencord", wanted);
    // Without last time's name changes, which would stop it from moving forward
    git(VENCORD, "checkout", "--quiet", "--force", "HEAD");

    if (existsSync(USER)) {
        for (const folder of [SHARED, ...Object.keys(readAdded())]) takeOut(folder);
    }
    execFileSync(process.execPath, [join(OWN, "tools", "install.mjs")], { stdio: "inherit", env: { ...process.env, VENCORD_DIR: VENCORD } });

    const own = readdirSync(join(OWN, "plugins"), { withFileTypes: true }).filter(entry => entry.isDirectory()).map(entry => entry.name);
    for (const what of brand(stable.slice(0, 7), own)) console.warn(`  Still has Vencord's name, as it has changed: ${what}`);

    const [wrong] = Object.values(mistakes()).flat();
    if (wrong) throw new Error(`Reqord does not fit this Vencord: ${wrong}`);
}

/** Swap in the new build, and go back to the old one if that does not work */
function publish() {
    const dist = join(VENCORD, "dist");
    for (const name of NEEDED) {
        if (!existsSync(join(dist, name))) throw new Error(`The build has no ${name}`);
    }

    const next = MOD + ".new";
    const old = MOD + ".old";
    rmSync(next, { recursive: true, force: true });
    rmSync(old, { recursive: true, force: true });
    mkdirSync(next, { recursive: true });
    for (const name of readdirSync(dist).filter(name => /^(vencordDesktop|patcher\.|preload\.|renderer\.)/.test(name))) copyFileSync(join(dist, name), join(next, name));
    writeFileSync(join(next, "package.json"), "{}");

    if (existsSync(MOD)) renameSync(MOD, old);
    try {
        renameSync(next, MOD);
    } catch (e) {
        if (existsSync(old)) renameSync(old, MOD);
        throw e;
    }
    rmSync(old, { recursive: true, force: true });
}

// Reqord gets its updates from tools/update.mjs. Vencord's own updater looks for a Git
// folder that is not there.
const buildAll = () => {
    rmSync(join(VENCORD, "dist"), { recursive: true, force: true });
    pnpm(VENCORD, ["build", "--disable-updater"]);
};

/** Build and swap in what is there now. Says which added plugins had to be left out, and why */
export function finish() {
    const added = readAdded();
    const names = builtInNames();
    const left = {};

    const leave = (folder, why) => {
        left[added[folder].name] = why;
        takeOut(folder);
    };

    for (const folder of Object.keys(added)) {
        try {
            if (names.has(added[folder].name)) {
                leave(folder, "there is already a plugin with this name");
                continue;
            }
            place(folder);
            const missing = missingPlugins(join(USER, folder), names);
            if (missing.length) leave(folder, `it needs ${missing.join(", ")}`);
        } catch (e) {
            leave(folder, e.message);
        }
    }

    const inUse = () => Object.keys(added).filter(folder => !(added[folder].name in left));
    if (inUse().length) {
        // One plugin can lean on another, so taking one out can break the next
        for (let found = mistakes(), bad; (bad = inUse().filter(folder => found[folder])).length; found = mistakes()) {
            for (const folder of bad) leave(folder, found[folder][0]);
            if (!inUse().length) break;
        }
    }

    try {
        buildAll();
    } catch (e) {
        const rest = inUse();
        if (!rest.length) throw e;
        for (const folder of rest) leave(folder, "it could not be built");
        buildAll();
    }

    publish();
    return left;
}

export function buildMod() {
    const stable = newest();
    // Forgotten first, so a build that fails is tried again next time
    rmSync(join(HOME, "mod-version"), { force: true });
    const version = versionOf(stable);
    buildOwn(stable);
    const left = finish();
    writeFileSync(join(HOME, "mod-version"), version);
    for (const [name, why] of Object.entries(left)) console.warn(`  Left out ${name}: ${why}`);
}

if (process.argv[1] && import.meta.filename === process.argv[1]) await alone(buildMod);
