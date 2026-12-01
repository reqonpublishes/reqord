// Makes Vencord into Reqord: its name, its icon and its own places in settings.
//
// Vencord moves forward by itself, so its wording can change at any time. A name that no
// longer fits is left as Vencord's and said so, as that is no reason to hold back a fix.
// Only what keeps somebody's data apart has to fit.
//
// Vencord's Cloud, About window, support checks, copyright lines and the names code goes by
// all stay Vencord's.

import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { VENCORD } from "./common.mjs";

const PLUGINS_PAGE = "src/components/settings/tabs/plugins";
const MAIN_PAGE = "src/components/settings/tabs/vencord";

const HEADER = `/*
 * Reqord, built on Vencord
 * Copyright (c) 2026 reqonpublishes and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
`;

/** The letter in assets/icon.svg */
const LETTER = "M148 112h128c64 0 108 40 108 98 0 42-23 74-60 89l62 101h-82l-54-91h-32v42l-70 49V112zm70 62v76h53c25 0 41-15 41-38s-16-38-41-38z";

/** [file, what is there, what goes there instead] */
const NAMES = [
    ["src/plugins/_core/settings.tsx", '                title: "Vencord",\n                panelTitle: "Vencord Settings",', '                title: "Reqord",\n                panelTitle: "Reqord Settings",'],
    ["src/plugins/_core/settings.tsx", 'useTitle: () => "Vencord Settings"', 'useTitle: () => "Reqord Settings"'],
    ["src/plugins/_core/settings.tsx", "Where to put the Vencord settings section", "Where to put the Reqord settings section"],
    ["src/api/Commands/index.ts", 'username: "Vencord"', 'username: "Reqord"'],
    ["src/api/ChatButtons.tsx", 'label="Vencord Buttons"', 'label="Reqord Buttons"'],
    ["src/api/SettingsSync/offline.ts", "Is this even a Vencord Settings file?", "Is this a Reqord or Vencord settings file?"],
    ["src/api/SettingsSync/offline.ts", 'name: "Vencord Settings Backup"', 'name: "Reqord Settings"'],
    ["src/main/ipcMain.ts", '"Vencord QuickCSS Editor"', '"Reqord QuickCSS Editor"'],
    ["src/main/csp/manager.ts", '"Vencord Host Permissions"', '"Reqord Host Permissions"'],
    ["src/main/trayMenu.ts", 'label: "Vencord",', 'label: "Reqord",'],
    ["src/components/settings/tabs/sync/BackupAndRestoreTab.tsx", "reinstalling Vencord or Discord", "reinstalling Reqord or Discord"],
    [`${MAIN_PAGE}/NotificationSettings.tsx`, "Notifications sent by Vencord.", "Notifications sent by Reqord."],
    [`${MAIN_PAGE}/NotificationSettings.tsx`, "<strong>Vencord Notifications</strong>", "<strong>Reqord Notifications</strong>"],
    [`${MAIN_PAGE}/NotificationSettings.tsx`, "Always use Vencord notifications", "Always use Reqord notifications"],
    [`${MAIN_PAGE}/index.tsx`, 'text="View Source Code"', 'text="Vencord Source Code"'],
    [`${PLUGINS_PAGE}/index.tsx`, "This plugin is required for Vencord to function.", "This plugin is required for Reqord to function."],
    [`${PLUGINS_PAGE}/index.tsx`, 'label: "Show UserPlugins"', 'label: "Show Reqord and Added"'],
    ["src/userplugins/pluginHub/index.tsx", "Every one of these plugins in one place, under Vencord.", "Every one of these plugins in one place, under Reqord."],
    ["src/userplugins/pluginHub/index.tsx", "look under <strong>Vencord</strong>", "look under <strong>Reqord</strong>"],
    ["src/userplugins/pluginHub/index.tsx", "Hides Vencord and every other plugin", "Hides Reqord and every other plugin"],
    ["src/userplugins/pluginHub/HubPage.tsx", "Hides Vencord and every other plugin", "Hides Reqord and every other plugin"],
    ["src/userplugins/cloudSync/SyncPanel.tsx", "Your Vencord settings, Quick CSS", "Your Reqord settings, Quick CSS"],
    ["src/userplugins/cloudSync/SyncPanel.tsx", "Includes your Vencord settings", "Includes your Reqord settings"]
];

const aboutCard = version => `${HEADER}
import { Card } from "@components/Card";
import { Heading } from "@components/Heading";
import { Link } from "@components/Link";
import { Paragraph } from "@components/Paragraph";
import { Margins } from "@utils/margins";
import { React } from "@webpack/common";

import gitHash from "~git-hash";

export function ReqordCard() {
    return (
        <Card defaultPadding className={Margins.bottom16} style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <svg width={56} height={56} viewBox="0 0 512 512" aria-hidden="true" style={{ flexShrink: 0 }}>
                <defs>
                    <linearGradient id="vc-reqord-logo" x1="0" y1="0" x2="1" y2="1">
                        <stop offset="0" stopColor="#ff8a5c" />
                        <stop offset="1" stopColor="#e0325f" />
                    </linearGradient>
                </defs>
                <rect x="16" y="16" width="480" height="480" rx="116" fill="url(#vc-reqord-logo)" />
                <path fill="#fff" fillRule="evenodd" d="${LETTER}" />
            </svg>
            <div>
                <Heading>Reqord</Heading>
                <Paragraph>Version ${version}. Updates by itself once a day, and shows after Ctrl+R.</Paragraph>
                <Paragraph>
                    Built on <Link href="https://github.com/Vendicated/Vencord">Vencord</Link> {gitHash}, by Vendicated and contributors.
                </Paragraph>
            </div>
        </Card>
    );
}
`;

const groups = own => `${HEADER}
import { Heading } from "@components/Heading";
import { Paragraph } from "@components/Paragraph";
import { Margins } from "@utils/margins";
import { React } from "@webpack/common";
import type { JSX } from "react";

import { PluginMeta } from "~plugins";

const OWN = new Set<string>(${JSON.stringify(own)});

function groupOf(name: string) {
    const meta = PluginMeta[name];
    if (!meta?.userPlugin) return "Vencord Plugins";
    return OWN.has(meta.folderName.split("/").at(-1)!) ? "Reqord Plugins" : "Added Plugins";
}

/** The cards are keyed by their plugin's name, and stay in the order they came in */
export function PluginGroups({ plugins, className }: { plugins: JSX.Element[]; className: string; }) {
    if (!plugins.length) return <Paragraph className={Margins.top20}>No plugins meet the search criteria.</Paragraph>;

    return ["Reqord Plugins", "Added Plugins", "Vencord Plugins"].map(title => {
        const here = plugins.filter(plugin => groupOf(String(plugin.key)) === title);
        return here.length > 0 && (
            <React.Fragment key={title}>
                <Heading tag="h4" className={Margins.top20}>{title}</Heading>
                <div className={className}>{here}</div>
            </React.Fragment>
        );
    });
}
`;

/** Change Vencord's files, which have to be as they came. Returns what no longer fits */
export function brand(version, own) {
    const files = new Map();
    const missed = [];

    const read = file => {
        if (!files.has(file)) files.set(file, readFileSync(join(VENCORD, file), "utf8").replaceAll("\r\n", "\n"));
        return files.get(file);
    };

    /** Make every one of these changes to a file, or none of them */
    const change = (file, ...pairs) => {
        let text;
        try {
            text = read(file);
        } catch (e) {
            if (e.code !== "ENOENT") throw e;
            return false;
        }
        for (const [from, to] of pairs) {
            if (text.split(from).length !== 2) return false;
            text = text.replace(from, () => to);
        }
        files.set(file, text);
        return true;
    };

    const must = (file, ...pairs) => {
        if (!change(file, ...pairs)) throw new Error(`${file} has changed, so Reqord could not keep each Discord's settings apart`);
    };

    // Vencord keeps one settings file for every Discord. Two open at once would each save
    // their own copy over the other's. Normal Discord keeps the one it has, and the others
    // get their own. The name of the program is all that tells them apart this early on.
    must("src/main/utils/constants.ts",
        ['import { join } from "path";', 'import { basename, join } from "path";'],
        ["export const DATA_DIR =", `const program = basename(process.execPath).replace(/\\.exe$/i, "");
const folder = program.toLowerCase() === "discord" ? "Vencord" : \`Reqord \${program}\`;

export const DATA_DIR =`],
        [': join(app.getPath("userData"), "..", "Vencord")', ': join(app.getPath("userData"), "..", folder)']);
    must("src/main/patcher.ts",
        ['process.env.DATA_DIR = join(app.getPath("userData"), "..", "Vencord");', "process.env.DATA_DIR = DATA_DIR;"],
        ["import { IS_VANILLA }", "import { DATA_DIR, IS_VANILLA }"]);

    for (const [file, from, to] of NAMES) {
        if (!change(file, [from, to])) missed.push(`${file}: ${from.trim().split("\n")[0]}`);
    }

    const nice = (what, ...args) => {
        const fits = change(...args);
        if (!fits) missed.push(what);
        return fits;
    };

    // Both versions, as anybody helping with a problem needs Vencord's
    nice("the version in settings", "src/plugins/_core/settings.tsx",
        ["const rows = [`Vencord ${gitHash}${additionalInfo}`];", `const rows = ["Reqord ${version}", \`Vencord \${gitHash}\${additionalInfo}\`];`]);

    const icons = "src/components/Icons.tsx";
    const icon = read(icons).match(/export function MainSettingsIcon\([\s\S]*?\n\}\n/)?.[0];
    const drawn = icon?.replace('viewBox="0 0 24 24"', 'viewBox="119 108 296 296"').replace(/(\s)d="[^"]+"/, (_, space) => `${space}fillRule="evenodd"${space}d="${LETTER}"`);
    if (!drawn?.includes(LETTER) || !drawn.includes("119 108") || !change(icons, [icon, drawn])) missed.push("the icon in settings");

    if (nice("the card on the main page", `${MAIN_PAGE}/index.tsx`,
        ['import { openPlayground } from "./playground";\n', 'import { openPlayground } from "./playground";\nimport { ReqordCard } from "./ReqordCard";\n'],
        ["        <SettingsTab>\n            {isDonor(", "        <SettingsTab>\n            <ReqordCard />\n\n            {isDonor("],
        ['wrapTab(VencordSettings, "Vencord Settings")', 'wrapTab(VencordSettings, "Reqord Settings")'])) {
        files.set(`${MAIN_PAGE}/ReqordCard.tsx`, aboutCard(version));
    }

    if (nice("your plugins' own section", `${PLUGINS_PAGE}/index.tsx`,
        ['import { PluginCard } from "./PluginCard";\n', 'import { PluginCard } from "./PluginCard";\nimport { PluginGroups } from "./PluginGroups";\n'],
        ['            <Heading tag="h4" className={Margins.top20}>Plugins</Heading>\n\n', ""],
        [`                    <div className={cl("grid")}>
                        {plugins.length
                            ? plugins
                            : <Paragraph>No plugins meet the search criteria.</Paragraph>
                        }
                    </div>
`, `                    <PluginGroups plugins={plugins} className={cl("grid")} />
`])) {
        files.set(`${PLUGINS_PAGE}/PluginGroups.tsx`, groups(own));
    }

    for (const [file, text] of files) writeFileSync(join(VENCORD, file), text);
    return missed;
}
