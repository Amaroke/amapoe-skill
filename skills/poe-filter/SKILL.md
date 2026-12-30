---
name: poe-filter
description: Path of Exile 2 filters. Use it to set up, check or change the waystone and tablet stash searches, the Kalandra overlay or the loot filter.
argument-hint: "[what to change]"
---

# Searches, Kalandra and the loot filter

First read `${CLAUDE_PLUGIN_ROOT}/shared/SETUP.md`: folders, commands, choice of the character. The plugin folder is `${CLAUDE_PLUGIN_ROOT}`.

Kalandra and the loot filter only change after a clear yes from the player.

## Where the values come from

Defences and the loot filter are read again at each run, nothing to install:

| Value | Source |
| --- | --- |
| Dangerous waystone mods and big bonuses | `waystones.ratings` and `waystones.juicy` in `settings.json`, a judgement on the tier 15 values of poe2db |
| Tablet stats | `tablets` in `settings.json`, a choice of good rolls among the ranges of poe2db |
| Character defences | Path of Building export of poe.ninja |
| Loot filter | NeverSink |
| Wording of the mods | poe2db, copied in `lib/mods.json`, to update after a patch |

Adapted to the character:

- A mod rated `waystones.discardFrom` or more is discarded alone, and one rated `waystones.pairFrom` or more when another such mod is on the same waystone. Scale: 0 harmless, 1 slower, 2 annoying, 3 risky, 4 dangerous, 5 deadly.
- An elemental maximum hit is usually 3 times the physical one, and a chaos one 2 times. At these ratios, within 25%, defences are balanced and the ratings do not change.
- When physical defence is weaker than that, the `elemental` and `chaos` mods lose 2 points and the `physical` ones gain 1. When elemental defence is weaker, the `elemental` mods gain 1. When chaos defence is weaker, only the `chaos` ones do.
- When life regeneration is zero or negative, the `recovery` mods gain 1 point.
- After a patch, in the plugin's Git repo, compare `lib/mods.json` with the `Waystones_top_tier` mods of https://poe2db.tw/us/Waystones, then rate the new or changed mods. A test fails when a mod has no rating.
- The game search cannot add scores, only find a mod or a pair. A pair cannot be excluded, so the player sorts Trash before the other searches.
- A rare tablet is Juicy with a good roll of one stat of the map. The mods of a mechanic never count.
- `waystones.juicy` aims at the best quarter of the safe waystones, estimated by drawing six mods with equal chances: one bonus of `alone`, or a rarity and a pack size or effectiveness of `together`.

## Settings

`settings.json` holds the public defaults, `settings.local.json` the personal ones, which win. A list replaces the default list.

- `character`: poe.ninja link, in `settings.local.json` only.
- `waystones`: `add` and `keep`, mods to always discard or always accept, by their Kalandra label. `discardFrom`, `pairFrom`, `ratings` by label, `juicy.alone` and `juicy.together`, the minimum of each bonus in multiples of 10.
- `tablets`: a name and the piece of text to search, with its minimum roll. `null` turns a stat off.
- `filter`: filter name, gold minimum, minimum level of Uncut Skill and Spirit Gems (`gemMinimum`), sound volume from 0 to 300 by NeverSink tier (`tiers`) and by item (`volumes`, which wins), hidden currency and trial keys (`hidden`), items always shown (`shown`).
- `kalandra`, `widgets`, `priceKey`, `modsKey`: Kalandra options, stash tab, trash threshold and keys.

The section "Search template" of the plugin's `README.md` holds the stash searches. The section name becomes the search name in Kalandra.

## Loot filter

Written in the game folder: NeverSink level 6, with every Stackable Currency, Omen and Greater Rune shown except `hidden`, and gold from the minimum set.

- `shown`: `types`, the NeverSink types where nothing is hidden, except gems below `gemMinimum`, and `bases`, the uniques to show by base. The sound of those that level 6 hid is set to `volume`.
- Source: the most recent between NeverSink's GitHub and the online copy downloaded by the game.
- Style of an item that level 6 hides: the one of the strictest level that shows it.
- Never edit the generated file by hand.

## Steps

Every run starts with the question of step 1 and ends with the summary of step 7, whether something changed or not.

1. **Ask what to change**, before anything else, with AskUserQuestion and several choices allowed: loot filter, waystones, tablets, or nothing, only the summary. When the player already named the part or the change, do not ask again.
2. **Preview**. It writes nothing:

```bash
node lib/config.js
```

   `WAYSTONE MODS` gives the defences of the character, the score of every mod, what is discarded alone or in a pair, and the pairs that the search has no room for. `KALANDRA` and the filter name are `UP TO DATE`, `TO CHANGE` or `ERROR`.
3. **Review the chosen parts only**, one after the other, each with its current values in a short table, then AskUserQuestion with "keep" as an option and your recommendation first. A precise change already given needs no question.
   - Loot filter: what is hidden, what is shown and the volumes, from the differences of step 7.
   - Waystones: from the defences, the recovery and the fixed choices of `profile.md`, estimate what each mod of score 3 or more does to this character, and propose the scores to change with the reason. Then the minimums of `juicy.alone` and `juicy.together`.
   - Tablets: the stats and their minimum roll.
4. **Change the settings** that the player chose, in the personal `settings.local.json`, which overrides any key of `settings.json`, never in the plugin folder nor in Kalandra's config, then preview again. Changing a default or the search template for everyone is done in the plugin's Git repo, with its tests. Kalandra's format comes from its code: https://github.com/davidcristian/Kalandra.
5. **Ask for approval** when something is `TO CHANGE`, even if the player changed no setting. Show every change in plain words, with old and new values and the reason of each discarded mod, then ask with AskUserQuestion. Point out a Kalandra setting that the player changed and that will be replaced, and that Kalandra will be closed and restarted if its section changes. Apply nothing without a clear yes. All up to date, or a no: go to step 7.
6. **Apply** with the id after `PLAN` in the approved preview:

```bash
node lib/config.js --apply <id>
```

   If the changes are no longer the approved ones, the script applies nothing: preview and ask again. Then run the preview once more: `KALANDRA` and the filter must be `UP TO DATE`, and Kalandra must be running. If the filter changed, tell the player to reload it in the game options, or to select it the first time.
7. **Always end with the summary**, in the user's language, of the three parts, even those that the player did not choose. Start with what changed, before and after, or say that nothing did, and name what was refused or is in `ERROR`. `THRESHOLD` and `MOVED` often come from a NeverSink update. Then:
   - **Loot filter**: what is different from NeverSink, from the command below. Group by effect for the player, with item names, in this order: hidden here, shown here and hidden by NeverSink with the volume, changed volume. Sum up a group of more than twenty items by family, with its exceptions.
   - **Waystones**: what makes the score, with the defences of the character, every mod by score from 5 to 0 and the reason of each score that the character raised or lowered. Then the levels: what is Trash alone, what is Trash in a pair, the pairs that the search misses, and the minimums that make a waystone Juicy.
   - **Tablets**: each stat that counts with its minimum roll, what is Juicy and what never counts.

```bash
node lib/config.js --differences
```

   The minimums and the tablet stats are in `settings.json`, overridden by `settings.local.json`.

## Guarantees

- Kalandra's config is backed up next to it before each write. To go back: quit Kalandra and rename the backup to `config.json`.
- Searches added by the player, search hotkeys, and orange and green marks are kept. Red marks are exactly the mods discarded alone.
- If poe.ninja does not answer or changes its format, Kalandra keeps its searches and the script shows the error.
- If GitHub does not answer or NeverSink changes its format, the script shows an error and keeps the old filter.
- The game's own config is never modified.

The player must make the premium tab named in `tabName` public themselves, without prices on it.
