# New character

1. Read the character, as in [SETUP.md](SETUP.md).
2. Ask with AskUserQuestion what the link does not settle. A skipped question takes the default:
   1. Thresholds never to break. Default: 30% movement speed on boots, maximum elemental resistances, requirements.
   2. Balance of gains. Default: DPS and EHP equally, then rarity.
   3. Fixed choices, never to be questioned: skills, weapon sets, ascendancy, uniques. Default: the main skill and the ascendancy.
3. Deduce the build rules from keystones, skills and ascendancy: defence conversions, tags of the main skill, dead affixes.
4. Deduce the simulated conditions: those the build keeps up in a boss fight, each with its source.
5. Build the search for close builds:

```text
https://poe.ninja/poe2/builds/<league>?class=<ascendancy>&skills=<main skill>
```

6. Write `characters/<name>/profile.md` with the sections Priorities, Fixed choices, Current goals, Progress, Build rules, Simulated conditions and Target. Progress starts with every goal of the order of [poe-progression](../poe-progression/SKILL.md), one line each, by family, all `unknown`. Simulated conditions holds the source of each condition.
7. Write `target.json` with the conditions, and no slot yet:

```json
{ "simulation": { "main": "<main skill>", "set": 1, "config": {} }, "slots": {}, "rules": [], "gems": {}, "finish": [] }
```

8. If the character is the one to play now, put its link in `character` in `settings.local.json`: the filters adapt to it.

Then resume the part that was asked for, without reading the character again.
