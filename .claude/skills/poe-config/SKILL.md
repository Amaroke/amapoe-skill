---
name: poe-config
description: Finds the waystone mods that can kill the current character in one hit, then updates the waystone stash searches, the Kalandra price overlay and the NeverSink-based loot filter for Path of Exile 2. Use it to apply, check or change the Kalandra config, the loot filter or the waystone searches, to update NeverSink, or when the character's gear changed.
argument-hint: "[nothing to preview and apply, check, or the setting to change]"
---

# Configure searches, Kalandra and the loot filter

Answer in the user's language. Keep item and stat names in English.

- `settings.json`: public defaults. Keys, stash tab, trash threshold, ignored mods, filter name, gold minimum, sound volume from 0 to 300 by NeverSink tier (`tiers`, `t3` to `t5` for splinters) and by item (`volumes`, wins over tiers), hidden items (`hidden`), items always shown (`shown`).
- `settings.local.json` at the root: account, league, character link, close builds search, and any default to override. Ignored by Git. If it is missing, create it from `settings.local.example.json` with what the user gives you.
- `searches.md`: the template of the waystone searches. The section name becomes the search name. `{dangers}` is filled by the script.
- `mods.json`: the waystone mods that change a hit taken, with their high tier 15 and 16 value, search piece and Kalandra label. Values from https://poe2db.tw/us/Waystones, to review at each patch.
- `characters/<name>/`: `searches.md`, the filled searches, and `waystones.json`, the discarded mods and the close builds reference. Written by the script.

## Dangerous mods

The script reads the character on poe.ninja, takes its defences from Path of Building without active charms, then computes the biggest critical hit survived by damage type, for every possible 6-mod waystone.

- It discards as many mods as needed, and no more, so that no kept waystone lets a map boss critical hit kill. `IMPOSSIBLE` means no choice is enough.
- With equal safety, it protects the damage type furthest behind close builds. Physical below elemental is normal and does not count as a weakness.
- The reference is the median maximum hit of the ten closest builds in level and DPS. It is refreshed after seven days, more than two levels or a search change, which opens a minimised browser for about ten seconds. On failure the old one is kept and the script says so.
- The current mods stay when they are as safe and the gain is under 5%.
- `danger.ignored`: mods never discarded, by their name in `mods.json`. Shocked Ground is there because it can be walked around.
- A mod of `mods.json` that is not discarded loses its red mark in Kalandra, even one set by the player.
- Not measured: damage over time, monster speed, Enfeeble, Monster Effectiveness. Armour break is assumed to remove 25% of armour.

## Loot filter

Written in the game folder: NeverSink level 6, with every Stackable Currency, Omen and Greater Rune shown except `hidden`, and gold from the minimum set.

- `shown`: `types`, the NeverSink types where nothing is hidden, and `bases`, the uniques to show by base. The sound of those that level 6 hid is set to `volume`.
- Source: the most recent between NeverSink's GitHub and the online copy downloaded by the game.
- Style of an item that level 6 hides: the one of the strictest level that shows it.
- Never edit the generated file by hand.

## Steps

1. **Change a setting**, if asked: a personal one in `settings.local.json`, a default in `settings.json` or `searches.md`, never Kalandra's config directly. Kalandra's format comes from its code: https://github.com/davidcristian/Kalandra. For a tracked file, run the tests.
2. **Preview**, from the repo root. It changes neither Kalandra nor the filter:

```bash
node .claude/skills/poe-config/config.js
```

   Four sections: `DANGEROUS MODS`, `SEARCHES`, `KALANDRA` and the filter name, each `UP TO DATE`, `TO CHANGE` or `ERROR`. All up to date: say so and go to step 5.
3. **Ask for approval.** Show every change in plain words, with old and new values, then ask with AskUserQuestion. Point out a Kalandra setting that the player changed and that will be replaced, and that Kalandra will be closed and restarted if its section changes. Apply nothing without a clear yes. On a no, stop there.
4. **Apply** with the id after `PLAN` in the approved preview:

```bash
node .claude/skills/poe-config/config.js --apply <id>
```

   If the changes are no longer the approved ones, the script applies nothing: preview and ask again. Then run the preview once more: every section must be `UP TO DATE`, and Kalandra must be running. If the filter changed, tell the player to reload it in the game options, or to select it the first time.
5. **List the differences with NeverSink**:

```bash
node .claude/skills/poe-config/config.js --differences
```

   Group them by effect for the player, with item names, in this order: hidden here, shown here and hidden by NeverSink with the volume, changed volume. A group of more than twenty items can be summed up by family, with its exceptions.
6. **End the answer with "What changed"**, in the user's language. Four groups, in this order, with "nothing" for those that did not move:
   - **Dangerous mods**: added and removed, with the maximum hit before and after, and the damage type furthest behind close builds.
   - **Searches**: the name of each changed search and what it changes for the player.
   - **Kalandra**: marks and settings, before and after.
   - **Loot filter**: what is now hidden, shown, or changed in volume, threshold or tier. `THRESHOLD` and `MOVED` often come from a NeverSink update.

Nothing to commit after a run: everything it writes is personal or outside the repo.

## Guarantees

- If poe.ninja or Path of Building fails, or if the computation differs from Path of Building, the dangerous mods stay unchanged and the script shows the error.
- Kalandra's config is backed up next to it before each write. To go back: quit Kalandra and rename the backup to `config.json`.
- Searches and marks added by the player are kept, and so are the search hotkeys.
- If GitHub does not answer or NeverSink changes its format, the script shows an error and keeps the old filter.
- The game's own config is never modified.

The player must make the premium tab named in `tabName` public themselves, without prices on it.
