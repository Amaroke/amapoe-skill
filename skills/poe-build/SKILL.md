---
name: poe-build
description: Path of Exile 2 upgrades. Use it to compare a character with its best in slot target, or to know which passive, gem, jewel or piece of gear to change next, with its trade search.
argument-hint: "[budget per purchase in Divine Orbs] [character name or poe.ninja link]"
---

# Next upgrades towards the target

First read `${CLAUDE_PLUGIN_ROOT}/skills/poe/SETUP.md`: folders, commands, choice of the character. The plugin folder is `${CLAUDE_PLUGIN_ROOT}`.

Each run brings the worn character closer to its **target**, the best in slot build of `target.json`, by replacing its weakest part first. The target is read-only here: `/amapoe:poe-bis`, typed by the player, is what changes it.

## Steps

1. **Read** `profile.md`, then the character. Bring the game data up to date: on `TO UPDATE`, run it again without the option.

```bash
node lib/data.js --check
```

2. **Compare** with the target. `--save` adds the score of the day to `history.json`:

```bash
node lib/target.js <character.xml> <target.json of the character folder> --save
```

   It gives the score, DPS and EHP against the finished build, then each slot from the biggest gain of its finished piece to the smallest, the worn pieces without a target, the shared rules and the supports to change. A slot scores 60% on its priority stats and 40% on the others, at their rolls against the maximum. Without any slot in the target, say so, send the player to `/amapoe:poe-bis` and go on with the simulations alone.

3. **Passives.** Rank the shared points, then each weapon set with the skill it serves. Done when every free point has a node and the next two or three levels are planned, starting with the jewel sockets of the target. The ascendancy goes up to 8 points, and the sets must have the same number of points.

4. **Gems.** Simulate the supports that the comparison adds or removes, with their spirit, then the next level of each main skill with its requirements. Done when every line under `## Gems` is advised or has the reason to wait.

5. **Jewels.** Simulate a realistic version of each jewel below its target, in its socket, path included. Done when each one has its gain and its price if it is a unique.

6. **One piece of gear.** Go down the slots of the comparison, jewels apart, and simulate for each a **step**: the base and affixes of the target, at values that the budget can find, usually below the top tier. Keep the step with the best gain on the profile's priorities against the difficulty of finding it. It must hold on the three weapon sets:
   - every threshold of the profile, resistances, attributes and spirit
   - every rule `OK` in the comparison: a leech or a spirit affix that leaves with the old piece must come back
   - the anoint, bases and fixed choices of the target and of the profile

   When a step breaks one of them, repair it with a higher minimum on the piece or a rune, then simulate again. When it cannot be repaired, take the next slot and give the reason in one line. Done when a single piece is left, without any warning.

7. **Prices** of the runes, gems, anoints and uniques advised, by exact name:

```bash
node lib/prices.js "Soul Core of Topotante" "Skysliver"
```

8. **Save** the new XML and JSON over those of the character folder, and in the profile what the player decided.

## Simulate

Path of Building is the source of every gain announced, on the character read in this run:

```bash
node lib/simulate.js <character.xml> <request.json>
```

Copy `main`, `set` and `config` from `simulation` in `target.json`. Each variant starts again from the original build. Put the variants of a step in a few requests, run at once:

```json
{
  "main": "Charged Slash",
  "set": 1,
  "config": { "conditionLeeching": true },
  "variants": [
    { "name": "sword", "changes": [{ "slot": "Weapon 2", "item": "Rarity: RARE\nTest\nHoly Longsword\nQuality: 20\nSockets: S S\nRune: Greater Iron Rune\nRune: Greater Iron Rune\nImplicits: 0\n150% increased Physical Damage\n20% increased Attack Speed" }] },
    { "name": "runes", "changes": [{ "slot": "Gloves", "runes": ["Perfect Body Rune"] }] },
    { "name": "anoint", "changes": [{ "slot": "Amulet", "anoint": "Frazzled" }] },
    { "name": "gems", "changes": [{ "skill": "Charged Slash", "remove": ["Rage III"], "add": ["Rapid Attacks II"], "level": 20, "quality": 20, "sets": [1] }] },
    { "name": "passives", "changes": [{ "passives": { "set": 0, "remove": [58827], "add": [27950], "attributes": { "14340": "Strength" } } }] },
    { "name": "jewel", "changes": [{ "slot": "Jewel 2491", "item": "Rarity: RARE\nTest\nDiamond\nImplicits: 0\n12% increased Melee Damage" }] }
  ],
  "passives": { "set": 0, "points": 4 }
}
```

- `config` also works as a change of a variant, along with `characterLevel`, and `empty` next to `slot` to remove an item. An unknown name returns the close names.
- Adding a passive also takes its path, removing one also removes its dependents.
- `passives` at the root ranks the notables in reach and the least useful passives. `set` is 0 for shared points, 1 to 3 for the points of a set.
- An item is written with its implicits first, their number in `Implicits`, then its affixes without ranges.
- **A gain of zero means "not measured", not "useless"**: rage already at its maximum, area, duration, stun, triggered effect. Look for the condition to enable, otherwise judge from the text and say so.
- `simulate.js` does not count rarity: add it up by hand.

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

- The price of a rare is unknown: the budget goes in the price filter of the trade site. Without a budget, say so.
- Corruption is only advised on a duplicate, never on the equipped gem or item.

## Answer

No table. One line per advice, with its gain, free ones first. "Nothing to change" for an empty section.

1. **Score**: the percentage of the target and the change since the last run, DPS and EHP against the finished build, the three weakest slots with their percentage, then the worn pieces without a target with the command `/amapoe:poe-bis`.
2. **Passives**: the node to take or remove, and the set.
3. **Gems**: the support or level to change.
4. **Jewels**: the jewel, its socket, its minimums and its price.
5. **Gear**: one piece only.

```text
**Change your <slot>** (<current item>, <score>% of the target) for a <base>
Aim for: <stat> <minimum>+, <stat> <minimum>+, <stat> <minimum>+, <stat> <minimum>+
Gain: <two or three stats, before → after>, slot at <new score>% of the target
Maximum price: <budget> Divine Orbs. If nothing shows up, relax in this order: <stat>, <stat>
```

Four stats at most, from most to least important, with the minimum only. A secondary stat goes under "Ideally": it is the first filter to relax. For armour or a weapon, total defence or total DPS counts as one stat, with the category and the minimum of the equipment filter. Name the rune or anoint that the step needs, with its price.

Then the trade site search, ready to copy: the base, then each stat, each alone in its own code block, with the minimum to enter written just above. Use the exact label, after `=>` in `affixes.js`. A "reduced" affix is searched as "increased" with a negative value. For life, attributes and resistances, prefer the site's totals, which also count the implicit, to be added to the minimum:

```bash
node lib/affixes.js --totals
```

End with what is not measured, if it changes a decision.
