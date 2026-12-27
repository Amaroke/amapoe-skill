# amapoe-skill

A [Claude Code](https://claude.com/claude-code) skill for Path of Exile 2. Give it your character: it sets up your stash searches, price overlay and loot filter, then tells you what to improve next.

| Command | What it does |
| --- | --- |
| `/poe` | Everything below, in one answer |
| `/poe filters` | Updates your waystone and tablet searches, the [Kalandra](https://github.com/davidcristian/Kalandra) overlay and your loot filter |
| `/poe build` | Advises passives, gems, missed permanent bonuses, then the next item to buy with its trade search |

## How it works

### Character simulation

1. The script downloads the Path of Building export that poe.ninja publishes for your character.
2. Path of Building runs in the background, without its window, and computes damage and defences.
3. Every item, gem or passive that Claude suggests is simulated on your character first. A gain that cannot be measured is reported as such.

### Stash searches

Eight searches, ready to click in Kalandra. Their values come from tools that follow the game, read again at each run:

- **Waystones**: To Alch, To Exalt, To Corrupt, Trash, Playable and Juicy. The dangerous mods and the big bonuses come from [Waystone Analyzer](https://github.com/Captain-VII/poe2-waystone-analyzer-v3). Your character's defences then decide which dangerous mods you can accept.
- **Tablets**: Good Tablets and Other Tablets, sorted with the poe.ninja prices of the day and a list of sought-after mods.

The template is in [searches.md](searches.md). You can always refuse or accept a mod yourself in the settings.

### Loot filter

The filter starts from the strictest level of [NeverSink's filter](https://github.com/NeverSinkDev/NeverSink-Filter-for-PoE2), then shows what your settings ask for: currency, Greater Runes, Verisium, gems, trial keys and relics, with your own sound volumes. It is generated on your PC from the latest NeverSink version and is not stored in this repo.

### Nothing changes without your approval

`/poe filters` first shows every change with its old and new value. It applies them only after you agree, and refuses if anything changed in between. Kalandra's config is backed up before each write.

## Requirements

- Windows, with Path of Exile 2 started at least once and its client in English
- [Claude Code](https://claude.com/claude-code)
- [Node.js](https://nodejs.org) 26 or later, and Git
- Chrome or Edge, used to find close builds on poe.ninja
- A character visible on [poe.ninja](https://poe.ninja/poe2/builds)
- For the overlay part, [Kalandra](https://github.com/davidcristian/Kalandra) installed and started once

## Setup

```bash
git clone https://github.com/Amaroke/amapoe-skill.git
cd amapoe-skill
cp settings.local.example.json settings.local.json
```

Fill in `settings.local.json` with your character link, account and league. Then open the folder in Claude Code and type:

```text
/poe
```

The first run downloads about 110 MB of Path of Building files. Claude answers in your language.

## Settings

| File | Content | In Git |
| --- | --- | --- |
| [settings.json](settings.json) | Defaults: tablet mods and minimum price, sounds, shown and hidden items, gold threshold, overlay options | yes |
| `settings.local.json` | Your character, account and league, plus any default you want to override | no |
| `characters/<name>/` | Your profile and past analyses | no |
| `lib/data/` | Affixes, bases, runes and passives downloaded from Path of Building | no |

Your settings always win over what you changed inside Kalandra, except for the searches you added and your orange and green marks, which are kept.

## Limits

- No source publishes tablet prices per mod: that list is a choice, in the settings. Prices per type and per unique are live.
- The dangerous mods come from a community list, not from a simulation of the waystone.
- Prices of rare items are never estimated.
- The searches are tested on sample waystone and tablet texts, not by the game itself.

## Tests

```bash
node --test "lib/*.test.js"
```

The simulator tests need Path of Building, downloaded on the first run.

## Credits

- [NeverSink](https://github.com/NeverSinkDev/NeverSink-Filter-for-PoE2) for the loot filter, MIT license
- [Path of Building Community](https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2) for the simulator and the game data, MIT license
- [poe.ninja](https://poe.ninja) for characters, builds and prices
- [Waystone Analyzer](https://github.com/Captain-VII/poe2-waystone-analyzer-v3) for the danger and bonus levels, read online and not copied
- [poe2db](https://poe2db.tw) for the waystone and tablet mods
- [Kalandra](https://github.com/davidcristian/Kalandra) for the overlay

This project is under the [MIT license](LICENSE). It is not affiliated with or endorsed by Grinding Gear Games.
