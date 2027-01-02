---
name: poe-filter
description: Path of Exile 2 filters. Use it to set up, check or change the waystone and tablet stash searches, the Kalandra overlay or the loot filter.
argument-hint: "[what to change]"
---

# Searches, Kalandra and the loot filter

First read `${CLAUDE_PLUGIN_ROOT}/shared/SETUP.md`: folders, commands, choice of the character. The plugin folder is `${CLAUDE_PLUGIN_ROOT}`.

Kalandra, its version included, and the loot filter only change after a clear yes from the player.

## Where the values come from

The loot filter is read again at each run, nothing to install:

| Value | Source |
| --- | --- |
| Waystone bonuses | `waystones.juicy` in `settings.json`, a choice from the tier 15 values of poe2db |
| Tablet stats | `tablets` in `settings.json`, a choice of good rolls among the ranges of poe2db |
| Loot filter | NeverSink |
| Wording of the mods | poe2db, copied in `lib/mods.json`, to update after a patch |

- Juicy only looks at the bonuses of a waystone, never at its mods: dangerous mods are ignored.
- `waystones.juicy` aims at about the best quarter of the 6-mod waystones, estimated by drawing six mods with equal chances: one bonus of `alone`, or a rarity and a pack size or effectiveness of `together`.
- A rare tablet is Juicy with a good roll of one stat of the map. The mods of a mechanic never count.
- After a patch, in the plugin's Git repo, compare `lib/mods.json` with the `Waystones_top_tier` mods of https://poe2db.tw/us/Waystones.

## Settings

`settings.json` holds the public defaults, `settings.local.json` the personal ones, which win. A list replaces the default list.

- `character`: poe.ninja link, in `settings.local.json` only.
- `waystones`: `juicy.alone` and `juicy.together`, the minimum of each bonus in multiples of 10.
- `tablets`: a name and the piece of text to search, with its minimum roll. `null` turns a stat off.
- `filter`: filter name, gold minimum (`null` keeps the one of NeverSink), minimum level of Uncut Skill and Spirit Gems (`gemMinimum`), hidden currency, trial keys and uniques by base (`hidden`), items always shown (`shown`), and:
  - `allCurrency`: `false` starts from level 6 as it is, instead of showing every currency.
  - Sound volume from 0 to 300, the last one wins: currency by NeverSink tier (`tiers`), any type or rule (`sounds`), item (`volumes`). `null` turns a default off.
  - A rule is written `type tier`, such as `ut->rare gear5b`. `hiddenRules` hides it, `disabledRules` removes it so that the next rules decide, `onlyBases` replaces its bases.
  - `publish`: path of the Git clone where the filter is published.
- `kalandra`, `widgets`, `priceKey`, `modsKey`: Kalandra options, stash tab, trash threshold and keys.
- `kalandraChannel`: `stable`, or `prerelease` to also get the versions that the author has not released to everyone.

The section "Search template" of the plugin's `README.md` holds the stash searches. The section name becomes the search name in Kalandra.

## Loot filter

Written in the game folder: NeverSink level 6. By default every Stackable Currency, Omen and Greater Rune is shown except `hidden`, and gold from the minimum set.

- `shown`: `types`, the NeverSink types where nothing is hidden, except gems below `gemMinimum`, and `bases`, the uniques, currency and runes to show by base. The sound of those that level 6 hid is set to `volume`, and a base without a sound gets one.
- Source: the most recent between NeverSink's GitHub and the online copy downloaded by the game.
- Style of an item that level 6 hides: the one of the strictest level that shows it.
- Never edit the generated file by hand.

## Steps

Every run starts with the question of step 1 and ends with the summary of step 9, whether something changed or not.

1. **Ask what to change**, before anything else, with AskUserQuestion and several choices allowed: loot filter, waystones, tablets, or nothing, only the summary. When the player already named the part or the change, do not ask again.
2. **Update Kalandra**, before the preview, because a new version can change its config. Every run checks GitHub, whatever the player chose. This writes nothing:

```bash
node lib/kalandra-update.js
```

   - `UP TO DATE`: go on.
   - `TO UPDATE`: read the release notes at the link, then ask with AskUserQuestion. Give the old and new version, whether it is a pre-release, the file with its size, and what changes for the player. Say that the installer is not signed and that Kalandra will be closed, then started again if it was open. A request to update Kalandra that names no version still needs this question. After a clear yes, install the approved version:

```bash
node lib/kalandra-update.js --install <version>
```

   The script installs nothing when the file does not have the SHA-256 published by GitHub, and backs up the config first. Run the check again: it must be `UP TO DATE`. On an error or a no, say so in the summary and go on with the installed version.
3. **Preview**. It writes nothing:

```bash
node lib/config.js
```

   `KALANDRA` and the filter name are `UP TO DATE`, `TO CHANGE` or `ERROR`.
4. **Review the chosen parts only**, one after the other, each with its current values in a short table, then AskUserQuestion with "keep" as an option and your recommendation first. A precise change already given needs no question.
   - Loot filter: what is hidden, what is shown and the volumes, from the differences of step 9.
   - Waystones: the minimums of `juicy.alone` and `juicy.together`.
   - Tablets: the stats and their minimum roll.
5. **Change the settings** that the player chose, in the personal `settings.local.json`, which overrides any key of `settings.json`, never in the plugin folder nor in Kalandra's config, then preview again. Changing a default or the search template for everyone is done in the plugin's Git repo, with its tests. Kalandra's format comes from its code: https://github.com/davidcristian/Kalandra.
6. **Ask for approval** when something is `TO CHANGE`, even if the player changed no setting. Show every change in plain words, with old and new values, then ask with AskUserQuestion. Point out a Kalandra setting that the player changed and that will be replaced, and that Kalandra will be closed and restarted if its section changes. Apply nothing without a clear yes. All up to date, or a no: go to step 9.
7. **Apply** with the id after `PLAN` in the approved preview:

```bash
node lib/config.js --apply <id>
```

   If the changes are no longer the approved ones, the script applies nothing: preview and ask again. Then run the preview once more: `KALANDRA` and the filter must be `UP TO DATE`, and Kalandra must be running. If the filter changed, tell the player to reload it in the game options, or to select it the first time.
8. **Publish**, only when `publish` is set and the filter there differs from the one of the game folder. Copy it over the `.filter` file of that clone, update the README when a choice changed, check that no account, character or poe.ninja link is in the diff, then commit and push. The yes of step 6 covers it when the question named the repo.
9. **Always end with the summary**, in the user's language, of the three parts, even those that the player did not choose. Start with what changed, before and after, the version of Kalandra included, or say that nothing did, and name what was refused or is in `ERROR`. `THRESHOLD` and `MOVED` often come from a NeverSink update. Then:
   - **Loot filter**: what is different from NeverSink, from the command below. Group by effect for the player, with item names, in this order: hidden here, shown here and hidden by NeverSink with the volume, changed volume. Sum up a group of more than twenty items by family, with its exceptions.
   - **Waystones**: the minimums that make a waystone Juicy, alone and together.
   - **Tablets**: each stat that counts with its minimum roll, what is Juicy and what never counts.

```bash
node lib/config.js --differences
```

   The minimums and the tablet stats are in `settings.json`, overridden by `settings.local.json`.

## Guarantees

- Kalandra's config is backed up next to it before each write. To go back: quit Kalandra and rename the backup to `config.json`.
- Searches added by the player, search hotkeys and marks on the mods are kept.
- If GitHub does not answer or NeverSink changes its format, the script shows an error and keeps the old filter.
- The game's own config is never modified.

The player must make the premium tab named in `widgets.appraiser.tabName` public themselves, without prices on it. Kalandra compares the name with its case: when the tab has another name, write it in `settings.local.json`.
