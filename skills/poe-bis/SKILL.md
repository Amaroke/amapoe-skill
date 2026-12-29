---
name: poe-bis
description: Design the best in slot target of a character, one piece at a time.
argument-hint: "[slot | list] [character name or poe.ninja link]"
disable-model-invocation: true
---

# Design the best in slot target

First read `${CLAUDE_PLUGIN_ROOT}/shared/SETUP.md`: folders, commands, choice of the character. The plugin folder is `${CLAUDE_PLUGIN_ROOT}`. The format of the simulation requests is in `${CLAUDE_PLUGIN_ROOT}/skills/poe-build/SKILL.md`, section Simulate.

The target is the min-max piece of every slot, whatever its price. The player shapes it by elimination: show everything a slot can have, let them judge each stat until three priority stats and a list of acceptable ones remain. poe-build then buys towards it.

## Saved form

`target.json` in the character folder holds what the code reads, one entry per slot:

```json
{
  "first": "LootRarity",
  "goals": { "SkillLevel": 40 },
  "simulation": { "main": "Boneshatter", "set": 1, "config": { "conditionLeeching": true, "enemyIsBoss": "Boss" }, "minimums": { "FireResist": 75, "LootRarity": 20 } },
  "slots": {
    "Belt": {
      "validated": "2026-01-31",
      "bases": ["Heavy Belt"],
      "next": "Headhunter",
      "priorities": ["+179 to maximum Life", "+351 to Armour", ["+45% to Fire Resistance", "+45% to Cold Resistance"]],
      "acceptable": [
        { "count": 1, "side": "prefix", "stats": ["+124 to maximum Mana"] },
        { "count": 2, "side": "suffix", "stats": ["+45% to Fire Resistance", "+27% to Chaos Resistance"] }
      ],
      "changes": [{ "slot": "Belt", "item": "Rarity: RARE\nTarget\nHeavy Belt\nImplicits: 0\n+179 to maximum Life" }]
    }
  },
  "rules": [{ "name": "Mana Leech", "stats": ["Leech 8.9% of Physical Attack Damage as Mana"], "slots": ["Gloves", "Ring"], "count": 1 }],
  "gems": { "Boneshatter": ["Brutality II"] },
  "finish": [{ "skill": "Boneshatter", "add": ["Brutality II"] }]
}
```

- A stat is the line of the item at its **maximum roll**, in the words of Path of Building. A list instead of a line means "one of these". A hybrid affix is a single stat, its lines joined by ` / `.
- `count` is how many of the `stats` the finished piece takes. Priorities and counts together fill the affixes of the piece.
- `unique` instead of `bases` names a unique, its rolls in `priorities`. `next` names the unique that replaces the piece later.
- `changes` equips the finished piece in the simulator, with its runes, anoint and passives for a jewel. The slot of a jewel is `Jewel <node>`.
- `first` is the stat that ranks before DPS and EHP, when the player has one. `enemyIsBoss` is the enemy that ranks the gains, and `minimums` are the thresholds of the profile, by the stat names of the simulator.
- `goals` are values that the finished build reaches as a whole, from every slot together, by the stat names of the simulator. They never raise a warning. `SkillLevel` is the level of the main skill, which stops at 40: a level above it is lost.
- `rules` are shared by several slots, `Ring` and `Charm` without number. `finish` holds the other changes of the finished build: supports, attributes.

The Target section of `profile.md` holds what `target.json` does not say, per slot: the excluded stats, so that they are never offered again, the catalyst, the corruption, the reasons and the choices to test. Never copy the stats there.

Only write validated slots: a slot without an entry is still to do. A validated entry counts as a fixed choice. The answers of a slot in progress stay in the session's temporary folder.

Order: main weapons, amulet, gloves, rings, jewels, body armour, helmet, boots, belt, weapons of the other sets, charms, flasks. Damage comes first because it decides which stats the armour has to provide.

## Steps

Handle one slot per answer: the next one without an entry, or the one that the player names.

1. **Build the reference.** The saved character with every validated piece equipped, a provisional item with maximum rolls in each slot still to do, and the conditions of the profile. The provisional items stay in the session's temporary folder and are never presented as a choice. Judge every candidate on this reference, never on the current gear: resistances, attributes, rage and penetration saturate differently at the end. Raise in `config` the conditions that a target affix raises, such as `multiplierRage` with maximum Rage, otherwise the affix shows no gain.

2. **List everything.** Done when every affix, base, unique, rune, anoint, catalyst and corruption that the slot accepts is in the list, even those that seem useless:

- `affixes.js "<base>"` and `affixes.js --bases`
- the affixes missing from `affixes.js`: desecrated in `ModVeiled.lua`, corrupted in `ModCorrupted.lua`, essences in `Essence.lua` with their text in `ModItem.lua` or `ModItemExclusive.lua`. These files are in `%LOCALAPPDATA%/poe-build/pob-<version>/src/Data`. The weight keys tell which base accepts them
- the uniques of the slot, in `Uniques/` of the same folder
- **what real players wear**: `readBuilds` of `lib/builds.js` with the profile's search of close builds, at two levels to cover the league, then `readCharacter` of `lib/poe-ninja.js` on each link, five at a time. Keep the characters whose main skill, `mainSocketGroup` of the XML, is the profile's. Count affixes, bases, uniques, anoints and catalysts of the slot, over all of them and over the best third in DPS times EHP. A stat that is often worn enters the list even when Path of Building shows no gain. Read the players once per session and keep the file for the next slots

3. **Measure each one alone.** One variant per affix, on the reference with that slot reduced to its base and its anoint. Split the variants over four requests run at once.

4. **Review the stats one by one.** Exclude in one grouped question the stats without any use for the build. Then ask one AskUserQuestion question per stat, four per call, most worn and strongest first: Priority, Acceptable or Excluded. Each question gives the maximum roll, the measured gain, the number of players who wear it, and what the player already said about it. Never exclude a stat silently. Then the base, the runes or anoint, the catalyst and the corruption, each option explained by what it does in game. Done when every stat has an answer, with three priorities.

5. **Check the whole build.** Simulate the three priorities with the best acceptable stats, then with the worst ones. Done when both keep every threshold of the profile, or when the answer names the slot that has to compensate.

6. **Propose** the entry of the slot, then ask with AskUserQuestion: validate, change, or keep it for later.

7. **Save** the entry and its notes once validated, before the next slot, then run the comparison. Done when the slot shows its gain and the finished build has no warning, or when the answer names the slot that has to compensate:

```bash
node lib/target.js <character.xml> <target.json>
```

   A validated piece can shift the others: simulate the validated lines again when the last slot is done, and only ask again about one that is no longer the best.

## Rules

- Three prefixes and three suffixes, one affix per group. Flasks and charms only have one of each: ask for one prefix and one suffix, without priorities. At most one desecrated affix per item, and one crafted affix unless a rune allows another. A rune can add a suffix.
- A rune with `limit = 1` in `ModRunes.lua` shows "Limited to: 1" in game. Count it once for the whole character, two weapons included, until the player says otherwise.
- The target has a single version, the best one that can exist. Intermediate versions belong to poe-build, unless the player asks for one.
- Values are the maximum rolls. Say so, and give for each affix the gain it brings, so that the player knows what to give up first.
- A stat that Path of Building does not measure is reported as such, never ranked by guess.
- Corruption is the last step on a finished piece and can ruin it: show its gain apart, never inside the reference.

## Answer

During the review: the questions, without repeating them in the text. At the end:

```text
**<slot>, <number> of <total>**
Base: <base>, or <accepted bases>
Priorities: <stat> <maximum>, <stat> <maximum>, <stat> <maximum>
Acceptable: <stat>, <stat>, <stat>, <stat>
Runes, anoint, catalyst: <choice>
Corruption: <best outcome> (<gain>)
Target build: <stats with the best acceptable ones>, <stats with the worst ones>
```

Then what is not measured, if it changes the choice, and the question. With `list`, give only the state of every slot, one line each.
