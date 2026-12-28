# Analyse a character

Each character has a folder `characters/<name>/` in the personal folder, without any online backup:

- `profile.md`: what lasts. Links, priorities, build rules, simulated conditions, fixed choices, current goals, progress, target.
- `analyses/<YYYY-MM-DD>.md`: one file per day of analysis, to follow the progress. A second analysis on the same day rewrites that day's file. Older files are never changed.
- `<name>.xml` and `<name>.json`: the build read at the last analysis, for the next comparison.

Everything specific to a build goes in its profile, never in this file.

## Choose the character

The arguments are an optional budget per purchase in Divine Orbs, then the character. `/amapoe:poe build 5 MyCharacter`: 5 Divine Orbs at most per purchase. Without a budget, rank by gain and say so.

- **Name or link of a saved character**: read `profile.md` and the most recent analysis.
- **No argument**: take the character of `settings.local.json`.
- **Unknown link**: follow [NEW-CHARACTER.md](NEW-CHARACTER.md).

## Simulate

Path of Building is the source of every gain announced. `simulate.js` starts from the build read, applies changes and gives the stats before and after, with warnings on requirements, resistances and spirit:

```bash
node lib/simulate.js <character.xml> <request.json>
```

**Recompute everything at each run**, with the profile as it is now, even if the character did not move: a changed fixed choice, condition or priority changes the gains, the ranking and the cascade. Figures of past analyses are only for comparison. If the player changes the profile during the analysis, simulate again what depends on it before answering. Done when every gain announced or saved comes from a simulation made after the last profile change.

Each variant starts again from the original build. Put all the variants of a step in a single request, and run independent requests in parallel:

```json
{
  "main": "Charged Slash",
  "set": 1,
  "config": { "conditionLeeching": true, "conditionEnemyShocked": true },
  "variants": [
    { "name": "sword", "changes": [{ "slot": "Weapon 2", "item": "Rarity: RARE\nTest\nHoly Longsword\nQuality: 20\nSockets: S S\nRune: Greater Iron Rune\nRune: Greater Iron Rune\nImplicits: 0\n150% increased Physical Damage\n20% increased Attack Speed" }] },
    { "name": "runes", "changes": [{ "slot": "Gloves", "runes": ["Perfect Body Rune"] }] },
    { "name": "anoint", "changes": [{ "slot": "Amulet", "anoint": "Frazzled" }] },
    { "name": "gems", "changes": [{ "skill": "Charged Slash", "remove": ["Rage III"], "add": ["Rapid Attacks II"], "level": 20, "quality": 20, "sets": [1] }] },
    { "name": "passives", "changes": [{ "passives": { "set": 0, "remove": [58827], "add": [27950], "attributes": { "14340": "Strength" } } }] }
  ],
  "passives": { "set": 0, "points": 4 }
}
```

- `main` and `set`: the measured skill and the active weapon set. Give them to judge a secondary skill.
- `config`: combat conditions, taken from the profile. An unknown name returns the close names. `config` also works as a change of a variant, along with `characterLevel`, and `empty` next to `slot` to remove an item.
- Adding a passive also takes its path, removing one also removes its dependents.
- `passives` at the root ranks the notables in reach and the least useful passives. `set` is 0 for shared points, 1 to 3 for the points of a set.
- An item is written with its implicits first, their number in `Implicits`, then its affixes without ranges.

**A gain of zero means "not measured", not "useless"**: rage already at its maximum, area, duration, stun, triggered effect. Look for the condition to enable. If there is none, judge from the text and write it down.

## Steps

1. **Update the progress.** First bring the profile's Progress section in line with the order of [GOALS.md](GOALS.md): same families, same order, missing goals added as `unknown`, goals of the player kept. Mark as `done`, without asking, what the character or another `done` goal proves: level, ascendancy points, campaign nodes, bosses. Then ask a single multi-select AskUserQuestion with the items still `unknown` or `to do`: one family per question, in this order, `unknown` items first, four options at most per question, four questions at most, in one call. A family with more than four items left takes several questions. What does not fit waits for the next run, before the `to do` items already asked. Write the answers in the profile. An unchecked item becomes `to do`, but a skipped question changes nothing. Nothing to ask when everything is done.

2. **Read the character**, yourself, in the session's temporary folder:

```bash
node lib/poe-ninja.js <folder> <character link>
```

   The script reads poe.ninja's Path of Building export, without a browser. It takes profile and builds links, several at once. Done when the DPS and EHP simulated without any change are within 2% of poe.ninja's. Otherwise, say so in the answer.

3. **Compare** the new JSON with the saved one, and the advice of the last analysis with what was done. Done when every changed item, gem, passive and stat is listed.

4. **Check freshness.** On `TO UPDATE`, run it again without the option: Path of Building follows the same version.

```bash
node lib/data.js --check
```

5. **Search the web**, at each run, without opening a window: WebSearch, then `curl` to read a page. Two topics: the goals and quests left in the profile, and recent guides of the same build. Prefer Maxroll and the patch notes. A site that sells currency or boosts only counts if another source confirms it. Discard what predates the current patch. Give the links used in the answer.

6. **Read close builds**, chosen at each analysis: close level, better DPS and EHP. Then read them with `lib/poe-ninja.js`.

```bash
node lib/builds.js <poe.ninja search of the profile> <level> <DPS> <EHP>
```

   They give ideas, to simulate on the character afterwards. Discard what the budget or the fixed choices rule out. Done when every difference of gem, rune, base and notable was simulated or discarded. Without results, go on without them.

7. **Passives.** Rank the shared points, then each set with the skill it serves. Check the free points: the ascendancy goes up to 8, and the sets must have the same number of points. Done when every free point has a node and the next two or three levels are planned. Names and texts of the nodes, differences with a close build:

```bash
node lib/passives.js <tree.nodes of the player> [tree.nodes of the reference]
```

8. **Gems.** For each skill: right weapon set, supports, level, quality, free spirit. Remove each support of the main skill one by one, then simulate replacements for the weakest. Done when every skill is judged, or reported as useless.

9. **Missed bonuses and quests.** Campaign rewards are tree nodes: compare `tree.nodes` with the nodes of `data/passives.json`. A bonus with a choice has a name without text, for example `Karui Lesson`, `Clan Relics` or `Goddess of Justice`: the choice is in `VariantOverride` in the XML. The `Boon` nodes come from ten-rune Expedition Remnants. Complete with the profile's progress and the steps of [GOALS.md](GOALS.md). Done when the next three are chosen, permanent character bonuses first, then in the order of the progress list.

10. **Gear.** For each slot, simulate a realistic replacement: four or five good affixes, below their top tier. Done when every slot, jewels and secondary sets included, has its gain. Tiers, trade labels and runes of a base, then bases of a type by attributes:

```bash
node lib/affixes.js "Champion Helm"
node lib/affixes.js --bases "Body Armour" str dex
```

   When the profile has a target, each purchase is a step towards it: compare every slot with its validated line, then look for the step that brings the character closest to it. A step is **one piece or several swapped together**. Try several together when a piece alone breaks a resistance, an attribute, spirit, mana or a leech that another piece can bring back, or when two pieces are worth more together than apart. Simulate the step as a single variant with all its pieces, and keep the smallest group that holds the thresholds of the profile. A rule of the target shared by several slots is judged on the whole character.

   Choose three purchases, in the order to make them: the best gain on the profile's priorities, against the likely difficulty of finding the item and the budget. Simulate them as a cascade, each with the previous ones done and only at the announced minimums. Done when the cascade raises no warning and keeps the profile's thresholds. A warning is fixed by raising a minimum, or reported in the answer. `simulate.js` does not count rarity: add it up by hand.

11. **Current gear**, without changing items. Done when each point is judged on each item:

- quality under 20%, charms and flasks included
- sockets: simulate the best runes listed for the base. A resistance rune is a flaw when the overcap covers it
- amulet anoint: simulate three to five notables
- catalysts on rings and amulet: line `Quality (Life Modifiers): +20%` in the simulated item
- free affix: count the `{prefix}` and `{suffix}` of the XML, not the `None`, wrong when the item has a special affix
- `Corrupted` item: nothing can be changed

12. **Prices** of the runes, gems, catalysts and uniques advised, never those of rares. Exact names, in the league of `settings.local.json`:

```bash
node lib/prices.js "Soul Core of Topotante" "Skysliver"
```

13. **Save**: copy the XML and the JSON, write the day's analysis, and move what lasts to the profile. The target only changes through [TARGET.md](TARGET.md). Nothing to commit.

An analysis contains, in this order: stats, changes, passives, gems, bonuses and quests, purchases with their cascade, current gear, items, not verified.

## Rules

- A rare has 3 prefixes and 3 suffixes. An advised item only uses affixes available on its base.
- The trade filter for DPS or defence is computed at 20% quality, without runes:

```text
physical DPS = (min + max) / 2 * (1 + sum of physical %) * 1.20 * attacks per second
armour, evasion or energy shield = (base + flat) * (1 + sum of %) * 1.20
```

- Prices of rares are not read: never announce any. The budget goes in the price filter of the trade site.
- A fixed choice of the profile is not questioned, nor simulated otherwise.
- Corruption is only advised on a duplicate, never on the equipped gem or item.
- A `validated` line of the target is the end goal of its slot: a purchase uses its base and its affixes, at lower values, unless another one gives more within the budget. The target only holds the final piece: the lower values, the resistances to move from one slot to another and the order of the swaps are decided here, at each run.
- A current goal of the profile is recalled in one line, without being presented as new.

## Answer

No table. Four sections, always in this order, one line per advice with its gain, free ones first. A section without advice takes one line: "Nothing to change".

1. **Passives**: the node to take or remove, and the set.
2. **Gems**: the support, level or setting to change.
3. **Bonuses and quests**: the next three, with their reward and place.
4. **Gear**: a rune or an anoint only if the gain exceeds 5% DPS or EHP, with its price, then one detailed purchase, then the next two in one line each.

Never any rotation, farming, or reminder of the current gear: quality, catalysts and free affixes stay in the analysis file.

The detailed purchase has this shape:

```text
**Change your <slot>** (<current item>) for a <base>
Aim for: <stat> <minimum>+, <stat> <minimum>+, <stat> <minimum>+, <stat> <minimum>+
Gain: <two or three stats, before → after>
Maximum price: <budget> Divine Orbs. If nothing shows up, relax in this order: <stat>, <stat>
```

When the purchase is several pieces, give one block per piece, then a single `Gain` line for the whole group, and say that they are equipped together. The budget applies to each piece.

Four stats at most, from most to least important, with the minimum only. A secondary stat goes under "Ideally" when an affix is free: it is the first filter to relax. For armour or a weapon, total defence or total DPS counts as one stat. Add a "Warning" line only if the swap breaks a resistance or a requirement.

Under the detailed purchase, give what is needed to fill in the trade site search: the base, then each stat, each alone in its own code block to be copied in one click, with the minimum to enter written just above. For armour or a weapon, name the category and the minimum of the equipment filter.

Use the exact label, after `=>` in `affixes.js`. A "reduced" affix is searched as "increased" with a negative value. For life, attributes and resistances, prefer the site's totals, which also count the implicit, to be added to the minimum:

```bash
node lib/affixes.js --totals
```

End with what is not measured, if it changes a decision. The rest goes in the analysis file.
