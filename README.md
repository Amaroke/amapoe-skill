# amapoe-skill

Two [Claude Code](https://claude.com/claude-code) skills for Path of Exile 2. One reads your character and advises your next upgrades. The other sets up your stash searches, price overlay and loot filter.

| Skill | What it does |
| --- | --- |
| `/poe-build` | Tells you what to improve next: passives, gems, missed permanent bonuses, then the next item to buy with its trade search |
| `/poe-config` | Updates your waystone and tablet searches, the [Kalandra](https://github.com/davidcristian/Kalandra) overlay and your loot filter |

## How it works

### Character simulation

1. The script downloads the Path of Building export that poe.ninja publishes for your character.
2. Path of Building runs in the background, without its window, and computes damage and defences.
3. Every item, gem or passive that Claude suggests is simulated on your character first. A gain that cannot be measured is reported as such.

### Stash searches

Eight searches, ready to click in Kalandra:

- **Waystones**: To Alch, To Exalt, To Corrupt, Trash, Playable and Juicy. Each waystone falls in one step of the crafting, and Trash holds those with a mod you refuse.
- **Tablets**: Good Tablets, with the mods that players pay for, and Other Tablets.

The searches are in [searches.md](.claude/skills/poe-config/searches.md) and the refused mods in [settings.json](.claude/skills/poe-config/settings.json). By default, Trash discards critical hits and reduced recovery:

```text
"er 1[4-6]\)" "y: r|corr" "hit ch|less rec"
```

The right list depends on your build. To measure a waystone against your character, use [PoE2 Upgrade Checker](https://github.com/ets-public/poe2-upgrade-checker).

### Loot filter

The filter starts from the strictest level of [NeverSink's filter](https://github.com/NeverSinkDev/NeverSink-Filter-for-PoE2), then shows what your settings ask for: currency, Greater Runes, Verisium, gems, trial keys and relics, with your own sound volumes. It is generated on your PC from the latest NeverSink version and is not stored in this repo.

### Nothing changes without your approval

`/poe-config` first shows every change with its old and new value. It applies them only after you agree, and refuses if anything changed in between. Kalandra's config is backed up before each write.

## Requirements

- Windows, with Path of Exile 2 started at least once and its client in English
- [Claude Code](https://claude.com/claude-code)
- [Node.js](https://nodejs.org) 26 or later, and Git
- Chrome or Edge, used to read public poe.ninja tables
- For `/poe-build`, a character visible on [poe.ninja](https://poe.ninja/poe2/builds)
- For the overlay part, [Kalandra](https://github.com/davidcristian/Kalandra) installed and started once

## Setup

```bash
git clone https://github.com/Amaroke/amapoe-skill.git
cd amapoe-skill
cp settings.local.example.json settings.local.json
```

Fill in `settings.local.json` with your account and your league. Then open the folder in Claude Code and type:

```text
/poe-build
```

```text
/poe-config
```

The first `/poe-build` downloads about 110 MB of Path of Building files. Claude answers in your language.

## Settings

| File | Content | In Git |
| --- | --- | --- |
| [settings.json](.claude/skills/poe-config/settings.json) | Defaults: refused waystone mods, sounds, shown and hidden items, gold threshold, overlay options | yes |
| `settings.local.json` | Your account and league, plus any default you want to override | no |
| `characters/<name>/` | Your profile and past analyses | no |
| `lib/data/` | Affixes, bases, runes and passives downloaded from Path of Building | no |

Your settings always win over what you changed inside Kalandra, except for the searches you added and your orange and green marks, which are kept.

## Limits

- The refused mods and the good tablets are a choice, not a computation. Tablet prices move during a league.
- Prices of rare items are never estimated.
- The searches are tested on sample waystone and tablet texts, not by the game itself.

## Tests

```bash
node --test "lib/*.test.js" ".claude/skills/**/*.test.js"
```

The simulator tests need Path of Building, downloaded on the first run.

## Credits

- [NeverSink](https://github.com/NeverSinkDev/NeverSink-Filter-for-PoE2) for the loot filter, MIT license
- [Path of Building Community](https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2) for the simulator and the game data, MIT license
- [poe.ninja](https://poe.ninja) for characters, builds and prices
- [poe2db](https://poe2db.tw) for the waystone and tablet mods
- [Kalandra](https://github.com/davidcristian/Kalandra) for the overlay

This project is under the [MIT license](LICENSE). It is not affiliated with or endorsed by Grinding Gear Games.
