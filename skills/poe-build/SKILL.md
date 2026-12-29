---
name: poe-build
description: Path of Exile 2 upgrades. Use it to compare a character with its best in slot target, or to know which passive, gem, jewel or piece of gear to change next, with its trade search.
argument-hint: "[budget per purchase in Divine Orbs] [details] [character name or poe.ninja link]"
---

# Next upgrades towards the target

First read `${CLAUDE_PLUGIN_ROOT}/shared/SETUP.md`: folders, commands, choice of the character. The plugin folder is `${CLAUDE_PLUGIN_ROOT}`.

Each run brings the worn character closer to its **target**, the best in slot build of `target.json`. The target is read-only here: `/amapoe:poe-bis`, typed by the player, is what changes it.

An advice is worth giving when it is simulated and keeps every minimum and requirement. A loss of DPS or EHP is acceptable when what it brings is worth it, mostly quality of life: movement speed, rarity, resource comfort, area. Judge it, and always give the loss next to the advice. Among those, `first` of `target.json` ranks before DPS and EHP. Priorities of the profile win over this rule.

## Steps

1. **Read** `profile.md`, then the character. Bring the game data up to date: on `TO UPDATE`, run it again without the option.

```bash
node lib/data.js --check
```

2. **Compare** with the target. `--save` adds the stats of the day to `history.json`:

```bash
node lib/target.js <character.xml> <target.json of the character folder> --save
```

   It gives the stats now and with the finished build, the goals of the build, the advice still open, each slot from the best finished piece to the worst with its missing stats, the pieces without a target, the shared rules and the supports to change. Without any slot in the target, say so, send the player to `/amapoe:poe-bis` and go on with the simulations alone.

3. **Follow up.** For each open advice, look at the character: set its `state` to `done` in `history.json` when it is followed. When the player refuses one, set `refused` and write it with the reason under Fixed choices of the profile. Never repeat a refused advice.

4. **Free changes.** Simulate, then keep the three best:
   - passives: free points first, then points to move, for the shared tree and each weapon set with the skill it serves. The ascendancy goes up to 8 points, and the sets must have the same number of points
   - gems: the supports that the comparison adds or removes, with their spirit, and the next level of each main skill with its requirements
   - runes and anoints. One that is not in the target is allowed as a temporary step when it brings clearly more on the current gear: call it temporary

   A change that costs less than 1 Chaos Orb counts as free, with its price.

5. **Three purchases, in cascade.** Go down the slots of the comparison, jewels and uniques included. For each, simulate a **step**: the base and affixes of the target, at values that can be found, usually below the top tier. Simulate the second purchase with the first one equipped, the third with both. Each step must hold on every weapon set of the character:
   - no `WARNING` in the simulation, except a loss of DPS or EHP that the gain is worth
   - every rule `OK` in the comparison: a leech or a spirit affix that leaves with the old piece must come back
   - the fixed choices of the profile

   When a step breaks one of them, repair it with a higher minimum on the piece or a rune, then simulate again. When it cannot be repaired, take the next slot.

6. **Prices** of the runes, gems, anoints and uniques advised, by exact name. A rare has no price: never estimate one.

```bash
node lib/prices.js "Soul Core of Topotante" "Skysliver"
```

7. **Save** the new XML and JSON over those of the character folder, in the profile what the player decided, and in today's entry of `history.json` the advice given. An advice that is still open and given again stays where it is:

```json
{ "date": "2026-01-31", "dps": 50000, "ehp": 10000, "rarity": 20, "advice": [{ "what": "Heavy Belt: 150 Life, 40% Fire Resistance", "state": "open" }] }
```

## Simulate

Path of Building is the source of every gain announced, on the character read in this run:

```bash
node lib/simulate.js <character.xml> <request.json>
```

Copy `main`, `set`, `config` and `minimums` from `simulation` in `target.json`. Each variant starts again from the original build. Every request is measured against three enemies, so put all the variants of a step in one request, four at most at once:

```json
{
  "main": "Boneshatter",
  "set": 1,
  "config": { "conditionLeeching": true, "enemyIsBoss": "Boss" },
  "minimums": { "FireResist": 75, "LootRarity": 20 },
  "variants": [
    { "name": "mace", "changes": [{ "slot": "Weapon 1", "item": "Rarity: RARE\nTest\nAnvil Maul\nQuality: 20\nSockets: S S\nRune: Greater Iron Rune\nRune: Greater Iron Rune\nImplicits: 0\n150% increased Physical Damage\n20% increased Attack Speed" }] },
    { "name": "runes", "changes": [{ "slot": "Gloves", "runes": ["Perfect Body Rune"] }] },
    { "name": "anoint", "changes": [{ "slot": "Amulet", "anoint": "Frazzled" }] },
    { "name": "gems", "changes": [{ "skill": "Boneshatter", "remove": ["Brutality I"], "add": ["Brutality II"], "level": 20, "quality": 20, "sets": [1] }] },
    { "name": "passives", "changes": [{ "passives": { "set": 0, "remove": [10772], "add": [1087], "attributes": { "10247": "Strength" } } }] },
    { "name": "jewel", "changes": [{ "slot": "Jewel 344", "item": "Rarity: RARE\nTest\nDiamond\nImplicits: 0\n12% increased Melee Damage" }] }
  ],
  "passives": { "set": 0, "points": 4 }
}
```

- `enemyIsBoss` is the enemy that ranks the advice: `None`, `Boss` or `Pinnacle`. A `WARNING` with two percentages means that the gain becomes a loss against another enemy: say it next to the advice.
- `minimums` warns when a stat ends below its value. A resistance without a minimum warns when it drops.
- `LootRarity` is the rarity of items found, in percent. `SkillLevel` is the level of the main skill, `SkillLevelOverCap` the levels lost above its cap: never advise a level that would be lost.
- `config` also works as a change of a variant, along with `characterLevel`, and `empty` next to `slot` to remove an item. An unknown name returns the close names.
- Adding a passive also takes its path, removing one also removes its dependents.
- `passives` at the root ranks the notables in reach and the least useful passives. `set` is 0 for shared points, 1 to 3 for the points of a set.
- An item is written with its implicits first, their number in `Implicits`, then its affixes without ranges.
- **A gain of zero means "not measured", not "useless"**: rage already at its maximum, area, duration, stun, triggered effect. Look for the condition to enable, otherwise judge from the text and say so.

Affixes, tiers, runes and trade labels of a base, then bases of a type by attributes, then names and texts of passives:

```bash
node lib/affixes.js "Champion Helm"
node lib/affixes.js --bases "Body Armour" str dex
node lib/passives.js <tree.nodes of the player>
```

## Rules

- A rare has 3 prefixes and 3 suffixes, all available on its base.
- The trade filter for DPS or defence is computed at 20% quality, without runes:

```text
physical DPS = (min + max) / 2 * (1 + sum of physical %) * 1.20 * attacks per second
armour, evasion or energy shield = (base + flat) * (1 + sum of %) * 1.20
```

- With a budget, it goes in the price filter of the trade site.
- Never advise corruption, even on a duplicate.

## Answer

This form and nothing else, in the player's language. Leave out an empty section. No list of what was tested, no method, no percentage of the target. Everything else waits for the player to ask for details.

```text
**DPS <now> | EHP <now> | Rarity <now> | Resistances <fire>/<cold>/<lightning>/<chaos>**
Since <date>: <advice followed>, DPS <change>, EHP <change>

**Free**
- <change>: <gain>

**To buy**
1. <base>: <stat> <minimum>+, <stat> <minimum>+, <stat> <minimum>+, <stat> <minimum>+
   Rarity <before> → <after> | DPS <before> → <after> | EHP <before> → <after> | <price, or "price to see on the trade site">
2. <piece>: <gain, with 1 equipped> | <price>
3. <piece>: <gain, with 1 and 2 equipped> | <price>

**Search for 1**
```

- Three free changes and three purchases at most, one line each except the first purchase.
- Four stats at most, the minimum only. If nothing shows up, the last one is the first to relax. For armour or a weapon, total defence or total DPS counts as one stat, with the category and the minimum of the equipment filter.
- Name the rune or anoint that a step needs, and mark a temporary one.
- End with one line for what is not measured, only if it changes a decision, and one line for the slots without a target with the command `/amapoe:poe-bis`.

The search is ready to copy: the base, then each stat, each alone in its own code block, with the minimum to enter written just above. Use the exact label, after `=>` in `affixes.js`. A "reduced" affix is searched as "increased" with a negative value. For life, attributes and resistances, prefer the site's totals, which also count the implicit, to be added to the minimum:

```bash
node lib/affixes.js --totals
```
