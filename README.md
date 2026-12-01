<img src="assets/icon.png" width="96" alt="">

# Reqord

Your own Discord mod for Windows, built on Vencord, with your plugins built in. It goes inside
Discord itself, so Discord keeps its own sign-in, updates, Krisp and game overlay.

## Install

You need [Git](https://git-scm.com), [Node.js](https://nodejs.org) and [pnpm](https://pnpm.io).
Run **install.bat** and choose which Discord to put it in. Only that one is changed, and it has
to be closed first. It also turns on updates once a day.

| | |
| --- | --- |
| See which Discords have it | `node tools/discord.mjs list` |
| Put it in one | `node tools/discord.mjs add ptb` (or `stable`, `canary`) |
| Take it out | `node tools/discord.mjs remove ptb` |

If Vencord was there before, Reqord takes its place, and taking Reqord out puts Vencord back.

**Two Discords:** Discord PTB and Canary each open beside normal Discord, with their own icon
and sign-in. Normal Discord uses the settings Vencord had, in `%APPDATA%\Vencord`. The others
each get their own, such as `%APPDATA%\Reqord DiscordPTB`, so two open at once cannot save over
each other. To copy everything across, use **Save to File** and **Load from File** in
**Settings → Plugins → CloudSync**.

## Add plugins

Run **add-plugin.bat**. Type a word to look through Equicord's plugins, a name to add one, or
paste a link to a Vencord plugin on GitHub, GitLab or Codeberg. Type `list` to see what you
added, and `remove` with a name to take one out. An added plugin goes to every Discord that has
Reqord.

**Settings → Plugins** shows your own plugins first, then added ones, then Vencord's.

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

## Updates

Once a day, Reqord gets your newest plugins and the Vencord they were tested with. They show
after Ctrl+R, and a bigger change needs Discord closed and opened again. If a new version
cannot be built, the one you have stays. `node tools/update.mjs` updates now, and adding
`--off` stops the daily one.

When Discord updates itself, Vencord's code moves Reqord to the new version. If Reqord is ever
gone after an update, run install.bat again.

Discord does not allow mods, so it carries the same risk to your account as Vencord.

## How it is put together

Vencord's code is not kept here. Reqord gets a tested version of it and makes its changes as it
builds. If Vencord changes some wording, that name stays Vencord's until it is fixed here, and
the update still goes in. If each Discord's settings could not be kept apart, nothing is built.

| | |
| --- | --- |
| `tools/brand.mjs` | Every change that makes Vencord into Reqord |
| `tools/mod.mjs` | Builds it with your plugins, from the `stable` branch of [vencord-custom-plugins](https://github.com/reqonpublishes/vencord-custom-plugins), then the added ones |
| `tools/discord.mjs` | Puts it into Discord and takes it out |
| `tools/plugins.mjs` | Adds and removes plugins |
| `tools/update.mjs` | Updates it |
| `tools/art.mjs` | Draws the icons again after `assets/icon.svg` changes. The copy of the letter in `brand.mjs` is changed by hand |
| `versions.json` | The exact Equicord it uses, and Vesktop for the separate app |

Everything built is in `%LOCALAPPDATA%\Reqord`.

## The separate app

`node tools/update.mjs --app` also builds Reqord as an app of its own, from Vesktop
(`tools/app.mjs`). It has no Krisp or game overlay. The mod does not need it, and it does not
move to new Vesktop versions by itself, which is where its browser's security fixes come from.

## Credits and license

Reqord is built on [Vencord](https://github.com/Vendicated/Vencord), and its separate app on
[Vesktop](https://github.com/Vencord/Vesktop), by Vendicated and contributors. Plugins from
[Equicord](https://github.com/Equicord/Equicord) belong to their authors. Reqord is not made
by or connected with any of them, or with Discord.

[GPL-3.0-or-later](LICENSE), like Vesktop and Vencord. Anyone given a copy of Reqord has to be
able to get its source too, with their copyright notices kept.
