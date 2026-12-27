# amapoe-skill

Two [Claude Code](https://claude.com/claude-code) skills for Path of Exile 2. They read your character from its public poe.ninja page, simulate it with Path of Building, and turn the result into advice and settings you can use in game.

| Skill | What it does |
| --- | --- |
| `/poe-build` | Tells you what to improve next: passives, gems, missed permanent bonuses, then the next item to buy with its trade search |
| `/poe-config` | Finds the waystone mods that can kill your character in one hit, then updates your stash searches, the [Kalandra](https://github.com/davidcristian/Kalandra) overlay and your loot filter |

## How it works

### Character simulation

1. The script downloads the Path of Building export that poe.ninja publishes for your character.
2. Path of Building runs in the background, without its window, and computes damage and defences.
3. Every item, gem or passive that Claude suggests is simulated on your character first. A gain that cannot be measured is reported as such.

### Dangerous waystone mods

1. For each damage type, the script computes the biggest critical hit your character survives.
2. It compares it with the hit of a map boss, for every combination of mods a 6-mod waystone can have.
3. It discards as many mods as needed so that no waystone you keep lets that hit kill you. If that is impossible, it says so.
4. When several choices are equally safe, it protects the damage type where you are furthest behind similar builds on poe.ninja.

The result fills six stash searches: To Alch, To Exalt, To Corrupt, Trash, Playable and Juicy. The template is in [searches.md](.claude/skills/poe-config/searches.md). With `sed mon` (increased Monster Damage) and `hit ch` (monster critical hits) as dangerous mods, Trash becomes:

```text
"er 1[4-6]\)" "y: r|corr" "sed mon|hit ch"
```

### Loot filter

The filter starts from the strictest level of [NeverSink's filter](https://github.com/NeverSinkDev/NeverSink-Filter-for-PoE2), then shows what your settings ask for: currency, Greater Runes, Verisium, gems, trial keys and relics, with your own sound volumes. It is generated on your PC from the latest NeverSink version and is not stored in this repo.

### Nothing changes without your approval

`/poe-config` first shows every change with its old and new value. It applies them only after you agree, and refuses if anything changed in between. Kalandra's config is backed up before each write.

## Requirements

- Windows, with Path of Exile 2 started at least once and its client in English
- [Claude Code](https://claude.com/claude-code)
- [Node.js](https://nodejs.org) 26 or later, and Git
- Chrome or Edge, used to read public poe.ninja tables
- A character visible on [poe.ninja](https://poe.ninja/poe2/builds)
- For the overlay part, [Kalandra](https://github.com/davidcristian/Kalandra) installed and started once

## Setup

```bash
git clone https://github.com/Amaroke/amapoe-skill.git
cd amapoe-skill
cp settings.local.example.json settings.local.json
```

Fill in `settings.local.json` with your account, your league, your character link and a poe.ninja search for similar builds. Then open the folder in Claude Code and type:

```text
/poe-build
```

```text
/poe-config
```

The first run downloads about 110 MB of Path of Building files. Claude answers in your language.

## Settings

| File | Content | In Git |
| --- | --- | --- |
| [settings.json](.claude/skills/poe-config/settings.json) | Defaults: sounds, shown and hidden items, gold threshold, overlay options | yes |
| `settings.local.json` | Your account, league and character, plus any default you want to override | no |
| `characters/<name>/` | Your profile, past analyses, filled searches and dangerous mods | no |
| `lib/data/` | Affixes, bases, runes and passives downloaded from Path of Building | no |

Your settings always win over what you changed inside Kalandra, except for the searches and marks you added yourself, which are kept.

## Limits

- The danger computation covers single hits only. Damage over time, packs and monster speed are not measured.
- Shocked Ground is ignored on purpose, because you can walk around it. Remove it from `danger.ignored` in the settings to count it.
- Prices of rare items are never estimated.
- The searches are tested on sample waystone texts, not by the game itself.

## Tests

```bash
node --test "lib/*.test.js" ".claude/skills/**/*.test.js"
```

The simulator tests need Path of Building, downloaded on the first run.

## Credits

- [NeverSink](https://github.com/NeverSinkDev/NeverSink-Filter-for-PoE2) for the loot filter, MIT license
- [Path of Building Community](https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2) for the simulator and the game data, MIT license
- [poe.ninja](https://poe.ninja) for characters, builds and prices
- [Kalandra](https://github.com/davidcristian/Kalandra) for the overlay

This project is under the [MIT license](LICENSE). It is not affiliated with or endorsed by Grinding Gear Games.
