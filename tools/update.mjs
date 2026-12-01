// Builds Reqord, and keeps it up to date. tools/discord.mjs is what puts it into Discord.
//
//   node tools/update.mjs            build whatever is new
//   node tools/update.mjs --app      also build the separate app, and add its shortcuts
//   node tools/update.mjs --on       update once a day
//   node tools/update.mjs --off      stop doing that
//
// Nothing is ever closed. New versions show after Ctrl+R, and the separate app, if it was
// built, only changes while it is not open.

import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { buildApp } from "./app.mjs";
import { APP, HOME, MOD, versions } from "./common.mjs";
import { alone, buildMod, newest, versionOf } from "./mod.mjs";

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

function update(app) {
    let changed = false;
    if (!existsSync(MOD) || saved("mod-version") !== versionOf(newest())) {
        buildMod();
        changed = true;
    }
    if (app || existsSync(EXE) && saved("app-version") !== versions().vesktop) {
        buildApp();
        changed = true;
    }
    if (app) shortcuts();
    console.log(changed ? "Reqord is up to date. If Discord is open, press Ctrl+R in it." : "Reqord was already up to date.");
}

try {
    if (process.argv.includes("--on")) schedule(true);
    else if (process.argv.includes("--off")) schedule(false);
    else await alone(() => update(process.argv.includes("--app")));
} catch (e) {
    console.error(`\n  ${e.stderr?.toString().trim() || e.message}`);
    process.exitCode = 1;
}
