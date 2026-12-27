# New character

1. Read the character, step 2 of [SKILL.md](SKILL.md).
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

6. Write `characters/<name>/profile.md` with the sections Priorities, Fixed choices, Current goals, Progress, Build rules, Simulated conditions and Target. Progress starts with this list, all `unknown`:
   - Campaign bonuses
   - Martyr of the First Edict, +1 passive, Site of the Chosen
   - Olroth's Boon, +1 weapon set point, ten-rune Expedition Remnant
   - Medved's Boon, 5% life and mana, ten-rune Expedition Remnant
   - Vorana's Boon, 5% to all elemental resistances, ten-rune Expedition Remnant
   - Uhtred's Boon, +10 spirit, ten-rune Expedition Remnant
   - Arbiter of Ash, Arbiter of Divinity
   - Trial of the Sekhemas and Trial of Chaos, final bosses
   - Expedition quest, five bosses
   - Master quests: Doryani, Hilda and Jado
   - Atlas trees: Abyss, Breach, Ritual, Delirium
7. If the character is the one to play now, put its link and its close builds search in `settings.local.json`, which `poe-config` uses.

Resume at step 1 of SKILL.md, without reading the character again or comparing it.
