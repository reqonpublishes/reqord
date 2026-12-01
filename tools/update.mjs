// Installs Reqord, and keeps it up to date.
//
//   node tools/update.mjs            build whatever is new
//   node tools/update.mjs --install  build all of it, and add its shortcuts
//   node tools/update.mjs --on       update once a day
//   node tools/update.mjs --off      stop doing that
//
// Reqord is never closed. New plugins show after Ctrl+R, and a new app waits until Reqord
// is not open.

import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { buildApp } from "./app.mjs";
import { APP, git, HOME, MOD, ROOT, versions } from "./common.mjs";
import { alone, buildMod } from "./mod.mjs";

const TASK = "Reqord update";
const EXE = join(APP, "Reqord.exe");

const saved = name => existsSync(join(HOME, name)) ? readFileSync(join(HOME, name), "utf8").trim() : "";

/** Paths go in as variables, so nothing in them can be read as a command */
const powershell = (script, env) => execFileSync("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", "$ErrorActionPreference = 'Stop'\n" + script],
    { stdio: "inherit", env: { ...process.env, ...env } });

function schedule(on) {
    powershell(on
        ? `$action = New-ScheduledTaskAction -Execute 'conhost.exe' -Argument ('--headless "' + $env:RQ_NODE + '" "' + $env:RQ_SCRIPT + '"')
$trigger = New-ScheduledTaskTrigger -Daily -At '12:30'
$options = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -RunOnlyIfNetworkAvailable -ExecutionTimeLimit (New-TimeSpan -Minutes 30)
Register-ScheduledTask -TaskName $env:RQ_TASK -Action $action -Trigger $trigger -Settings $options -Force | Out-Null`
        : "if (Get-ScheduledTask -TaskName $env:RQ_TASK -ErrorAction SilentlyContinue) { Unregister-ScheduledTask -TaskName $env:RQ_TASK -Confirm:$false }",
    { RQ_TASK: TASK, RQ_NODE: process.execPath, RQ_SCRIPT: import.meta.filename });
    console.log(on ? "Reqord will update once a day." : "Reqord will no longer update by itself.");
}

/** On the desktop and in the Start menu, where Windows also looks for the name on notifications */
function shortcuts() {
    powershell(`$shell = New-Object -ComObject WScript.Shell
foreach ($place in 'Desktop', 'Programs') {
    $link = $shell.CreateShortcut((Join-Path ([Environment]::GetFolderPath($place)) 'Reqord.lnk'))
    $link.TargetPath = $env:RQ_EXE
    $link.WorkingDirectory = Split-Path $env:RQ_EXE
    $link.IconLocation = $env:RQ_EXE + ',0'
    $link.Save()
}`, { RQ_EXE: EXE });
}

function update(all) {
    const stable = git(ROOT, "ls-remote", "https://github.com/reqonpublishes/vencord-custom-plugins", "refs/heads/stable").split(/\s/)[0];
    if (!/^[0-9a-f]{40}$/.test(stable)) throw new Error("Could not see which plugins are newest");

    let changed = false;
    if (all || !existsSync(MOD) || saved("mod-version") !== stable) {
        buildMod();
        changed = true;
    }
    if (all || !existsSync(EXE) || saved("app-version") !== versions().vesktop) {
        buildApp();
        changed = true;
    }
    if (all) shortcuts();
    console.log(changed ? "Reqord is up to date. If it is open, press Ctrl+R in it." : "Reqord was already up to date.");
}

try {
    if (process.argv.includes("--on")) schedule(true);
    else if (process.argv.includes("--off")) schedule(false);
    else await alone(() => update(process.argv.includes("--install")));
} catch (e) {
    console.error(`\n  ${e.stderr?.toString().trim() || e.message}`);
    process.exitCode = 1;
}
