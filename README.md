<img src="assets/icon.png" width="96" alt="">

# Reqord

Your own Discord app for Windows, with your plugins built in. It has its own icon and its own
sign-in, and runs at the same time as normal Discord.

## Install

You need [Git](https://git-scm.com), [Node.js](https://nodejs.org) and [pnpm](https://pnpm.io).
Run **install.bat**. It adds Reqord to your desktop and Start menu, and updates your plugins
once a day.

To bring everything over from normal Discord, go to **Settings → Vencord → Plugins →
CloudSync** there and press **Save to File**. Then press **Load from File** in the same place
in Reqord. For the lists that sync, the same sync code in both works too.

## Add plugins

Run **add-plugin.bat**. Type a word to look through Equicord's plugins, a name to add one, or
paste a link to a Vencord plugin on GitHub, GitLab or Codeberg. Type `list` to see what you
added, and `remove` with a name to take one out.

- Vencord's own plugins are already there, in **Settings → Vencord → Plugins**.
- Each one is checked against this Vencord before it goes in. At the versions this was made
  with, 123 of Equicord's 206 passed the type check. Some of those still cannot be added:
  ones only made for another app, ones that need a plugin Reqord does not have, and ones with
  the same name as yours. Passing is no promise that it still works with today's Discord.
- An added plugin never changes by itself. Add it again to get a newer one: from a link that
  is its newest, and from Equicord it is the version in `versions.json`.
- If an update means one no longer fits, it is left out and the rest still work.
- BetterDiscord, Replugged and phone plugins are made differently and cannot be added.

Any plugin can see everything in your Discord, so only add ones you trust. What it says a
plugin can do comes from a quick look at its code. It is not a safety check.

## How it is different from normal Discord

Reqord is Discord's website in an app, the same as Vesktop. That is what lets it have its own
name and icon. It also means no Krisp and no game overlay, and screen sharing works differently.

- Links to Discord still open in normal Discord.
- Game activity is off at first, because normal Discord already shows it.
- Discord does not allow changed versions of its app, so it carries the same risk to your
  account as Vencord and Vesktop.

## How it is put together

| | |
| --- | --- |
| `versions.json` | The exact Vesktop and Equicord it uses |
| `tools/app.mjs` | Every change made to Vesktop. If one no longer fits, nothing is built |
| `tools/mod.mjs` | Builds Vencord with your plugins, from the `stable` branch of [vencord-custom-plugins](https://github.com/reqonpublishes/vencord-custom-plugins), then the added ones |
| `tools/plugins.mjs` | Adds and removes plugins |
| `tools/update.mjs` | Installs and updates. `--off` stops the daily update |
| `tools/art.mjs` | Draws the icons again after `assets/icon.svg` changes |

Everything built is in `%LOCALAPPDATA%\Reqord`. Your sign-in and settings are in
`%APPDATA%\reqord`, which updates never touch. Normal Discord's Vencord is never used or changed.

The daily update gets new plugins and the Vencord they were tested with. The app itself only
changes when `versions.json` does. It holds the browser Reqord runs in, so it needs moving to
new Vesktop releases to keep getting security fixes.

## Credits and license

Reqord is built on [Vesktop](https://github.com/Vencord/Vesktop) and
[Vencord](https://github.com/Vendicated/Vencord), by Vendicated and contributors. Plugins from
[Equicord](https://github.com/Equicord/Equicord) belong to their authors. Reqord is not made
by or connected with any of them, or with Discord.

[GPL-3.0-or-later](LICENSE), like Vesktop and Vencord. Anyone given a copy of Reqord has to be
able to get its source too, with their copyright notices kept.
