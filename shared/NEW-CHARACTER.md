# New character

1. Read the character, as in [SETUP.md](SETUP.md).
2. Ask with AskUserQuestion what the link does not settle. A skipped question takes the default:
   1. Thresholds never to break. Default: 30% movement speed on boots, maximum elemental resistances, requirements.
   2. Balance of gains: DPS and EHP equally, with or without rarity first, which becomes `first`. Default: without.
   3. Enemy that ranks the gains: ordinary boss, final boss or map monsters. Default: ordinary boss.
   4. Fixed choices, never to be questioned: skills, weapon sets, ascendancy, uniques. Default: the main skill and the ascendancy.
3. Deduce the build rules from keystones, skills and ascendancy: defence conversions, tags of the main skill, dead affixes.
4. Deduce the simulated conditions: those the build keeps up in a boss fight, each with its source. A wrong one distorts every gain: have the player confirm them with AskUserQuestion before writing them.
5. Build the search for close builds:

```text
https://poe.ninja/poe2/builds/<league>?class=<ascendancy>&skills=<main skill>
```

6. Write `characters/<name>/profile.md`: the search of step 5 at the top, then the sections Priorities, Fixed choices, Current goals, Progress, Build rules, Simulated conditions and Target. Leave Progress empty: [poe-progression](../skills/poe-progression/SKILL.md) fills it. Simulated conditions holds the source of each condition.
7. Write `target.json` in the format of [poe-bis](../skills/poe-bis/SKILL.md), section Saved form: `simulation` with the conditions, the enemy and the thresholds that the simulator measures, then `slots`, `rules`, `gems` and `finish` empty. Leave `first` out without a stat to rank first.
8. Without a `character` in `settings.local.json`, put the link there: the filters adapt to it. If another one is there, ask whether to replace it.

Then resume the part that was asked for, without reading the character again.
