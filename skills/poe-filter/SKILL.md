---
name: poe-filter
description: Path of Exile 2 filters. Use it to set up, check or change the waystone, tablet and Sell stash searches, the Kalandra overlay or the loot filter.
argument-hint: "[what to change]"
---

# Searches, Kalandra and the loot filter

First read `${CLAUDE_PLUGIN_ROOT}/shared/SETUP.md`: folders, commands, choice of the character. The plugin folder is `${CLAUDE_PLUGIN_ROOT}`.

Kalandra and the loot filter only change after a clear yes from the player.

## Where the values come from

Defences and the loot filter are read again at each run, nothing to install:

| Value | Source |
| --- | --- |
| Dangerous waystone mods and big bonuses | `waystones.ratings`, `waystones.juicy` and `waystones.juicyPlus` in `settings.json`, a judgement on the tier 15 values of poe2db |
| Tablet mods | `tablets.best` and `tablets.good` in `settings.json`, a choice: no source publishes prices per mod |
| Character defences | Path of Building export of poe.ninja |
| What to sell | prices of poe.ninja, item descriptions of repoe-fork |
| Loot filter | NeverSink |
| Wording of the mods | poe2db, copied in `lib/mods.json`, to update after a patch |

Adapted to the character:

- A mod rated `waystones.discardFrom` or more is discarded. Scale: 0 harmless, 1 slower, 2 annoying, 3 risky, 4 dangerous, 5 deadly.
- An elemental maximum hit is usually 3 times the physical one, and a chaos one 2 times. At these ratios, within 25%, defences are balanced and the ratings do not change.
- When physical defence is weaker than that, the `elemental` and `chaos` mods lose 2 points and the `physical` ones gain 1. When elemental defence is weaker, the `elemental` mods gain 1. When chaos defence is weaker, only the `chaos` ones do.
- When life regeneration is zero or negative, the `recovery` mods gain 1 point.
- After a patch, in the plugin's Git repo, compare `lib/mods.json` with the `Waystones_top_tier` mods of https://poe2db.tw/us/Waystones, then rate the new or changed mods. A test fails when a mod has no rating.
- The best mod of a rare tablet gives its level, whatever its mechanic: Juicy + for `tablets.best`, Juicy for `tablets.good`, Good otherwise.
- `waystones.juicy` aims at the best quarter of the safe waystones and `waystones.juicyPlus` at the best 5%, estimated by drawing six mods with equal chances.

## Settings

`settings.json` holds the public defaults, `settings.local.json` the personal ones, which win. A list replaces the default list.

- `character`: poe.ninja link, in `settings.local.json` only.
- `waystones`: `add` and `keep`, mods to always discard or always accept, by their Kalandra label. `discardFrom`, `ratings` by label, `juicy` and `juicyPlus`, the minimum of each bonus in multiples of 10.
- `tablets`: `best` and `good`, a name and the piece of text to search.
- `sell`: `minimum`, the price in Chaos Orbs of one item, `lists`, the poe.ninja categories to sell among those of `LISTS` in `lib/sell.js`, and `keep`, the names never to sell. A local `keep` replaces the default one: repeat Divine Orb in it.
- `filter`: filter name, gold minimum, minimum level of Uncut Skill and Spirit Gems (`gemMinimum`), sound volume from 0 to 300 by NeverSink tier (`tiers`) and by item (`volumes`, which wins), hidden currency and trial keys (`hidden`), items always shown (`shown`).
- `kalandra`, `widgets`, `priceKey`, `modsKey`: Kalandra options, stash tab, trash threshold and keys.

The Sell searches cover the items of `sell.lists` worth `sell.minimum` or more: by default the Currency, Gem, Augment, Essence, Ritual, Breach, Abyss, Expedition and Delirium stash tabs, the most expensive first, in as many searches as the 250 characters need. Each one works on any stash tab. Fragments, tablets, rares and unique gear are left out. Offer to put in `keep` the priced items of the target: runes, supports, `next`.

The section "Search template" of the plugin's `README.md` holds the other stash searches. The section name becomes the search name in Kalandra.

## Loot filter

Written in the game folder: NeverSink level 6, with every Stackable Currency, Omen and Greater Rune shown except `hidden`, and gold from the minimum set.

- `shown`: `types`, the NeverSink types where nothing is hidden, except gems below `gemMinimum`, and `bases`, the uniques to show by base. The sound of those that level 6 hid is set to `volume`.
- Source: the most recent between NeverSink's GitHub and the online copy downloaded by the game.
- Style of an item that level 6 hides: the one of the strictest level that shows it.
- Never edit the generated file by hand.

## Steps

1. **Change a setting**, if asked: in the personal `settings.local.json`, which overrides any key of `settings.json`, never in the plugin folder nor in Kalandra's config. Changing a default or the search template for everyone is done in the plugin's Git repo, with its tests. Kalandra's format comes from its code: https://github.com/davidcristian/Kalandra.
2. **Preview**. It writes nothing:

```bash
node lib/config.js
```

   `WAYSTONE MODS` explains the choices. `SELL` counts the items covered, and names those that no search can isolate and those that also show other items: repeat both to the player. When it is `ERROR`, the old Sell searches stay. `KALANDRA` and the filter name are `UP TO DATE`, `TO CHANGE` or `ERROR`. All up to date: say so and go to step 5.
3. **Ask for approval.** Show every change in plain words, with old and new values and the reason of each discarded mod, except the Sell searches, summed up by their number and minimum, then ask with AskUserQuestion. Point out a Kalandra setting that the player changed and that will be replaced, and that Kalandra will be closed and restarted if its section changes. Apply nothing without a clear yes. On a no, stop there.
4. **Apply** with the id after `PLAN` in the approved preview:

```bash
node lib/config.js --apply <id>
```

   If the changes are no longer the approved ones, the script applies nothing: preview and ask again. Prices move, so this can happen with the Sell searches alone. Then run the preview once more: `KALANDRA` and the filter must be `UP TO DATE`, and Kalandra must be running. If the filter changed, tell the player to reload it in the game options, or to select it the first time.
5. **List the differences with NeverSink**, if the filter changed or the user asks:

```bash
node lib/config.js --differences
```

   Group them by effect for the player, with item names, in this order: hidden here, shown here and hidden by NeverSink with the volume, changed volume. Sum up a group of more than twenty items by family, with its exceptions.
6. **End with "What changed"**, in the user's language: searches, Kalandra marks and settings, loot filter, before and after. `THRESHOLD` and `MOVED` often come from a NeverSink update.

## Guarantees

- Kalandra's config is backed up next to it before each write. To go back: quit Kalandra and rename the backup to `config.json`.
- Searches added by the player, search hotkeys, and orange and green marks are kept. Red marks are exactly the discarded mods.
- If poe.ninja does not answer or changes its format, Kalandra keeps its searches and the script shows the error.
- If GitHub does not answer or NeverSink changes its format, the script shows an error and keeps the old filter.
- The game's own config is never modified.

The player must make the premium tab named in `tabName` public themselves, without prices on it.
