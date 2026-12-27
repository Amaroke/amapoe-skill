---
name: poe-config
description: Updates the waystone and tablet stash searches, the Kalandra price overlay and the NeverSink-based loot filter for Path of Exile 2. Use it to apply, check or change the Kalandra config, the loot filter or the stash searches, to choose the waystone mods to discard, or to update NeverSink.
---

# Configure searches, Kalandra and the loot filter

Answer in the user's language. Keep item and stat names in English.

## Files

- `settings.json`: public defaults.
  - `trash`: waystone mods to discard. `mod` is Kalandra's label, `piece` the text searched in the stash.
  - `filter`: filter name, gold minimum, sound volume from 0 to 300 by NeverSink tier (`tiers`) and by item (`volumes`, which wins), hidden items (`hidden`), items always shown (`shown`).
  - `kalandra`, `widgets`, `priceKey`, `modsKey`: Kalandra options, stash tab, trash threshold and keys.
- `settings.local.json` at the root: account, league, and any default to override. Ignored by Git. If it is missing, create it from `settings.local.example.json` with what the user gives you. A list replaces the default list.
- `searches.md`: the stash searches. The section name becomes the search name in Kalandra. `{trash}` is filled from `trash`.
- `fixtures/mods.json`: waystone and tablet mods from https://poe2db.tw/us/Waystones and https://poe2db.tw/us/Tablet, used by the tests.

## Choosing mods

- **Waystones**: discard what kills the character, not what lowers the loot. Nothing here computes the danger: [PoE2 Upgrade Checker](https://github.com/ets-public/poe2-upgrade-checker) measures a waystone against a character with Path of Building.
- **Tablets**: Good Tablets lists the mods that players pay for. Check recent prices before changing it, on the trade site or in a guide for the current patch.
- After a patch, update `fixtures/mods.json`. The tests then show the pieces that match nothing or too much.

## Loot filter

Written in the game folder: NeverSink level 6, with every Stackable Currency, Omen and Greater Rune shown except `hidden`, and gold from the minimum set.

- `shown`: `types`, the NeverSink types where nothing is hidden, and `bases`, the uniques to show by base. The sound of those that level 6 hid is set to `volume`.
- Source: the most recent between NeverSink's GitHub and the online copy downloaded by the game.
- Style of an item that level 6 hides: the one of the strictest level that shows it.
- Never edit the generated file by hand.

## Steps

1. **Change a setting**, if asked: a personal one in `settings.local.json`, a default in `settings.json` or `searches.md`, never Kalandra's config directly. Kalandra's format comes from its code: https://github.com/davidcristian/Kalandra. For a tracked file, run the tests.
2. **Preview**, from the repo root. It writes nothing:

```bash
node .claude/skills/poe-config/config.js
```

   Two sections: `KALANDRA` and the filter name, each `UP TO DATE`, `TO CHANGE` or `ERROR`. All up to date: say so and go to step 5.
3. **Ask for approval.** Show every change in plain words, with old and new values, then ask with AskUserQuestion. Point out a Kalandra setting that the player changed and that will be replaced, and that Kalandra will be closed and restarted if its section changes. Apply nothing without a clear yes. On a no, stop there.
4. **Apply** with the id after `PLAN` in the approved preview:

```bash
node .claude/skills/poe-config/config.js --apply <id>
```

   If the changes are no longer the approved ones, the script applies nothing: preview and ask again. Then run the preview once more: every section must be `UP TO DATE`, and Kalandra must be running. If the filter changed, tell the player to reload it in the game options, or to select it the first time.
5. **List the differences with NeverSink**, if the filter changed or the user asks:

```bash
node .claude/skills/poe-config/config.js --differences
```

   Group them by effect for the player, with item names, in this order: hidden here, shown here and hidden by NeverSink with the volume, changed volume. Sum up a group of more than twenty items by family, with its exceptions.
6. **End with "What changed"**, in the user's language: searches, Kalandra marks and settings, loot filter, before and after. `THRESHOLD` and `MOVED` often come from a NeverSink update.

## Guarantees

- Kalandra's config is backed up next to it before each write. To go back: quit Kalandra and rename the backup to `config.json`.
- Searches added by the player, search hotkeys, and orange and green marks are kept. Red marks are exactly the `trash` list.
- If GitHub does not answer or NeverSink changes its format, the script shows an error and keeps the old filter.
- The game's own config is never modified.

The player must make the premium tab named in `tabName` public themselves, without prices on it.
