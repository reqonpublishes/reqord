// Makes the Reqord app: Vesktop, at the version in versions.json, with the changes below.
//
// Every change has to fit exactly, or nothing is built. A new Vesktop that moved something
// stops here, instead of quietly becoming a Reqord that takes over Discord's links.

import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { APP, checkout, HOME, pnpm, ROOT, versions, VESKTOP } from "./common.mjs";

const files = new Map();

function read(file) {
    if (!files.has(file)) files.set(file, readFileSync(join(VESKTOP, file), "utf8").replaceAll("\r\n", "\n"));
    return files.get(file);
}

/** Change one exact piece of a file, which has to be there the given number of times */
function swap(file, from, to, times = 1) {
    const found = read(file).split(from).length - 1;
    if (found !== times) throw new Error(`${file} has changed: expected ${times} of ${JSON.stringify(from)}, found ${found}`);
    files.set(file, read(file).replaceAll(from, () => to));
}

/** Vesktop's name, where somebody sees it. Its copyright lines and the names code goes by stay */
function rename(file) {
    let changed = 0;
    const next = read(file).split("\n").map(line => {
        if (/^\s*(\*|\/\/|\/\*|import\b)/.test(line)) return line;
        return line.replace(/\b(Vesktop|vesktop window)\b/g, name => (changed++, name === "Vesktop" ? "Reqord" : "Reqord window"));
    }).join("\n");
    if (!changed) throw new Error(`${file} has changed: it no longer says Vesktop`);
    files.set(file, next);
}

function edit() {
    // Discord keeps opening discord:// links
    swap("src/main/main.ts", '    setAsDefaultProtocolClient("discord");\n\n', "");
    swap("src/main/main.ts", 'import { setAsDefaultProtocolClient } from "./utils/setAsDefaultProtocolClient";\n', "");

    // Discord's page looks for the Discord app on these ports. When it is open too, the page
    // stops to ask which to use, each time Reqord starts. Here it finds nothing.
    swap("src/main/main.ts", "        registerMediaPermissionsHandler();\n", `        registerMediaPermissionsHandler();
        session.defaultSession.webRequest.onBeforeRequest(
            {
                urls: Array.from({ length: 10 }, (_, i) => 6463 + i).flatMap(port =>
                    ["127.0.0.1", "localhost"].flatMap(host => [\`ws://\${host}:\${port}/*\`, \`http://\${host}:\${port}/*\`])
                )
            },
            (_details, callback) => callback({ cancel: true })
        );
`);
    swap("src/main/main.ts", 'import { app, BrowserWindow, nativeTheme } from "electron";', 'import { app, BrowserWindow, nativeTheme, session } from "electron";');

    // Discord keeps showing the game you play, unless Reqord is told to
    swap("src/shared/defaultSettings.ts", "arRPC: true", "arRPC: false");
    swap("static/views/first-launch.html", '<input type="checkbox" name="richPresence" checked />', '<input type="checkbox" name="richPresence" />');
    swap("static/views/first-launch.html", "Enable Rich presence (game activity)", "Show your games. Leave off if Discord is open too");

    // With no uninstaller beside it, Vesktop takes itself for a portable app and keeps the
    // sign-in inside its own folder, where replacing the app would delete it.
    swap("src/main/constants.ts", `export const PORTABLE =
    process.platform === "win32" &&
    !process.execPath.toLowerCase().endsWith("electron.exe") &&
    !existsSync(join(vesktopDir, "Uninstall Vesktop.exe"));`, "export const PORTABLE: boolean = false;");
    swap("src/main/constants.ts", "`Vesktop/${app.getVersion()} (https://github.com/Vencord/Vesktop)`", "`Reqord/${app.getVersion()}`");
    swap("src/main/constants.ts", "pipe\\\\vesktop-", "pipe\\\\reqord-");
    swap("src/main/main.ts", '"dev.vencord.vesktop"', '"app.reqord.desktop"');

    // Plugins come from Reqord's own build. Vesktop's would be replaced by plain Vencord.
    swap("src/main/vencordFilesDir.ts", 'join(SESSION_DATA_DIR, "vencordFiles")', 'join(dirname(process.execPath), "..", "mod")');
    swap("src/main/vencordFilesDir.ts", 'import { join } from "path";', 'import { dirname, join } from "path";');
    swap("src/main/vencordFilesDir.ts", 'import { SESSION_DATA_DIR } from "./constants";\n', "");

    const loader = "src/main/utils/vencordLoader.ts";
    const start = read(loader).indexOf("export async function downloadVencordFiles() {");
    const end = read(loader).indexOf("\nconst existsAsync", start);
    if (start < 0 || end < 0) throw new Error(`${loader} has changed`);
    swap(loader, read(loader).slice(start, end), `export async function downloadVencordFiles(): Promise<void> {
    throw new Error("Some of Reqord's files are missing. Run node tools/update.mjs --app to put them back.");
}
`);
    swap(loader, 'import { mkdirSync } from "fs";\n', "");
    swap(loader, "import { access, constants as FsConstants, rename, writeFile }", "import { access, constants as FsConstants }");
    swap(loader, 'import { VENCORD_FILES_DIR } from "main/vencordFilesDir";\n\n', "");
    swap(loader, "import { downloadFile, fetchie }", "import { fetchie }");

    swap("src/main/mainWindow.ts", `        {
            label: "Force Update Vencord",
            async click() {
                await downloadVencordFiles();
                relaunch();
            },
            toolTip: "Vesktop will automatically restart after this operation"
        },
`, "");
    swap("src/main/mainWindow.ts", 'updateSplashMessage("Downloading Vencord...");\n            ', "");
    swap("src/main/mainWindow.ts", `\${error}\\n\\nRepair will re-download Vencord and restart Vesktop.`, "${error}");
    swap("src/main/mainWindow.ts", '["Repair", "Quit", "Dismiss"] : ["Repair", "Quit"]', '["Try Again", "Quit", "Dismiss"] : ["Try Again", "Quit"]');
    swap("src/main/mainWindow.ts", `        updateSplashMessage("Repairing Vencord...");
        downloadVencordFiles().then(relaunch, showStartupError);`, "        relaunch();");
    swap("src/main/tray.ts", `        {
            label: "Repair Vencord",
            async click() {
                await downloadVencordFiles();
                relaunch();
            }
        },
`, "");
    swap("src/main/tray.ts", 'import { downloadVencordFiles } from "./utils/vencordLoader";\n', "");

    // and the app from tools/update.mjs, not Vesktop's releases
    swap("src/main/updater.ts", "autoUpdater.checkForUpdates().then(res => Boolean(res?.isUpdateAvailable))", "Promise.resolve(false)");
    swap("src/main/updater.ts", `    const res = await autoUpdater.checkForUpdates();
    if (res?.isUpdateAvailable && res.updateInfo) openUpdater(res.updateInfo);
`, "");

    // Nobody at Vesktop can help with a Reqord
    swap("src/renderer/components/SimpleErrorBoundary.tsx", `                Please make sure Vencord and Vesktop are fully up to date. You can get help in our{" "}
                <TextButton variant="link" onClick={openSupportChannel}>
                    Support Channel
                </TextButton>
`, "                Restart Reqord. If it keeps happening, run install.bat again.\n");
    swap("src/renderer/components/settings/Settings.tsx", "try to right click the Vesktop tray icon, then click 'Repair Vencord'. And make sure your Vesktop is up to date.", "run install.bat again.");

    for (const file of [
        "src/main/cli.ts", "src/main/main.ts", "src/main/mainWindow.ts", "src/main/tray.ts", "src/main/utils/clearData.ts",
        "src/renderer/components/settings/AutoStartToggle.tsx", "src/renderer/components/settings/DeveloperOptions.tsx",
        "src/renderer/components/settings/Settings.tsx", "src/renderer/components/settings/WindowsTransparencyControls.tsx",
        "src/renderer/components/settings/NotificationBadgeToggle.tsx", "src/renderer/index.ts",
        "static/views/first-launch.html", "static/views/splash.html"
    ]) {
        if (file.endsWith("NotificationBadgeToggle.tsx") && !/"[^"]*\bVesktop\b[^"]*"/.test(read(file))) continue;
        rename(file);
    }

    // Credit stays with the people who made it
    swap("static/views/about.html", "<title>About Vesktop</title>", "<title>About Reqord</title>");
    swap("static/views/about.html", '<h1 id="title">Vesktop v{{APP_VERSION}}</h1>', '<h1 id="title">Reqord v{{APP_VERSION}}</h1>');
    swap("static/views/about.html", "<p>Vesktop is a cross platform Discord Desktop client, aiming to give you a better Discord experience</p>",
        "<p>Reqord is built on Vesktop and Vencord, by Vendicated and contributors. It is not made by or connected with them, or with Discord.</p>");
    swap("static/views/about.html", "Vesktop is licensed under the", "Reqord, Vesktop and Vencord are licensed under the");
    swap("static/views/about.html", "empower Vesktop", "empower Reqord");

    swap("src/main/userAssets.ts", '"splash.webp"', '"splash.png"');

    const pkg = JSON.parse(read("package.json"));
    Object.assign(pkg, { name: "reqord", productName: "Reqord", description: "Reqord, built on Vesktop and Vencord" });
    delete pkg.homepage;
    const { build } = pkg;
    for (const part of ["protocols", "linux", "mac", "dmg", "nsis", "rpm"]) {
        if (!build[part]) throw new Error(`package.json has changed: no build.${part}`);
        delete build[part];
    }
    Object.assign(build, { appId: "app.reqord.desktop", productName: "Reqord", executableName: "Reqord", publish: null });
    build.win = { icon: "build/icon.ico", target: ["dir"] };
    files.set("package.json", JSON.stringify(pkg, null, 4) + "\n");
}

/** Every mistake but one: the part that records sound on Linux is not installed on Windows */
function checkTypes() {
    const { stdout, error, status } = spawnSync("pnpm exec tsc --noEmit --pretty false", { cwd: VESKTOP, shell: true, encoding: "utf8" });
    if (error) throw error;

    const mistakes = stdout.split(/\r?\n/).filter(line => /error TS\d+/.test(line));
    const real = mistakes.filter(line => !line.includes("TS2307: Cannot find module '@vencord/venmic'"));
    if (real.length || status !== 0 && !mistakes.length) throw new Error("Vesktop does not fit Reqord's changes:\n" + (real.join("\n") || stdout));
}

/** Put the new app where the old one is, and the old one back if that does not work */
function replaceApp(made) {
    const old = APP + ".old";
    rmSync(old, { recursive: true, force: true });

    if (existsSync(APP)) {
        try {
            renameSync(APP, old);
        } catch {
            throw new Error("Reqord is open. Quit it from its icon by the clock, then try again.");
        }
    }
    try {
        renameSync(made, APP);
    } catch (e) {
        if (existsSync(old)) renameSync(old, APP);
        throw e;
    }
    rmSync(old, { recursive: true, force: true });
}

export function buildApp() {
    checkout(VESKTOP, "https://github.com/Vencord/Vesktop", versions().vesktop);

    edit();
    for (const [file, text] of files) writeFileSync(join(VESKTOP, file), text);

    const art = name => join(ROOT, "assets", name);
    copyFileSync(art("icon.ico"), join(VESKTOP, "build", "icon.ico"));
    copyFileSync(art("icon.svg"), join(VESKTOP, "build", "icon.svg"));
    copyFileSync(art("icon.png"), join(VESKTOP, "static", "splash.png"));
    rmSync(join(VESKTOP, "static", "splash.webp"), { force: true });
    copyFileSync(art("tray.png"), join(VESKTOP, "static", "tray.png"));
    copyFileSync(art("tray.png"), join(VESKTOP, "static", "tray", "tray.png"));
    copyFileSync(art("trayUnread.png"), join(VESKTOP, "static", "tray", "trayUnread.png"));

    pnpm(VESKTOP, ["install", "--frozen-lockfile"]);
    checkTypes();
    rmSync(join(VESKTOP, "dist"), { recursive: true, force: true });
    pnpm(VESKTOP, ["package:dir"]);

    const made = readdirSync(join(VESKTOP, "dist")).filter(name => /^win.*unpacked$/.test(name));
    if (made.length !== 1 || !existsSync(join(VESKTOP, "dist", made[0], "Reqord.exe"))) throw new Error("The app was not made");

    replaceApp(join(VESKTOP, "dist", made[0]));
    writeFileSync(join(HOME, "app-version"), versions().vesktop);
}

if (process.argv[1] && import.meta.filename === process.argv[1]) buildApp();
