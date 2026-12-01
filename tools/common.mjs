import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";

if (process.platform !== "win32") throw new Error("Reqord is only set up for Windows so far");

export const ROOT = resolve(import.meta.dirname, "..");

/** Everything Reqord builds. What you are signed in to is kept elsewhere, in %APPDATA%\reqord */
export const HOME = join(process.env.LOCALAPPDATA, "Reqord");
export const APP = join(HOME, "app");
export const MOD = join(HOME, "mod");
export const BUILD = join(HOME, "build");
export const VENCORD = join(BUILD, "Vencord");
export const VESKTOP = join(BUILD, "Vesktop");
export const EQUICORD = join(BUILD, "Equicord");
export const OWN = join(BUILD, "plugins");
/** Plugins added from elsewhere, as they were on the day they were added */
export const ADDED = join(HOME, "added");

export const versions = () => JSON.parse(readFileSync(join(ROOT, "versions.json"), "utf8"));

export function git(dir, ...args) {
    return execFileSync("git", ["-C", dir, ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 1 << 28 }).trim();
}

/** pnpm is a .cmd, which only starts through a shell. Nothing typed in is ever passed here */
export function pnpm(cwd, args, options = {}) {
    const done = spawnSync(["pnpm", ...args].join(" "), { cwd, shell: true, stdio: "inherit", ...options });
    if (done.error || done.status !== 0) throw new Error(`pnpm ${args.join(" ")} failed`);
    return done;
}

/** Have exactly this commit of a project, with nothing left over from the last build */
export function checkout(dir, url, commit) {
    if (!/^[0-9a-f]{40}$/.test(commit)) throw new Error(`${commit} is not a commit`);

    if (!existsSync(join(dir, ".git"))) {
        mkdirSync(dir, { recursive: true });
        git(dir, "init", "--quiet");
        git(dir, "remote", "add", "origin", url);
    }

    let have = true;
    try {
        git(dir, "cat-file", "-e", `${commit}^{commit}`);
    } catch {
        have = false;
    }
    if (!have) git(dir, "fetch", "--quiet", "--depth", "1", "origin", commit);
    git(dir, "checkout", "--quiet", "--force", "--detach", commit);
}
