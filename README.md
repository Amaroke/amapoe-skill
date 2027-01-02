# poe-skills

A [Claude Code](https://claude.com/claude-code) plugin for Path of Exile 2. Give it your character: it sets up your stash searches, price overlay and loot filter, then tells you what to improve next.

| Command | What it does |
| --- | --- |
| `/amapoe:poe-filter` | Updates [Kalandra](https://github.com/davidcristian/Kalandra) from GitHub, its settings, your waystone and tablet searches and your loot filter |
| `/amapoe:poe-build` | Compares your character with its best in slot target, then gives at most three free changes and three purchases, with a trade search |
| `/amapoe:poe-progression` | Lists everything you have left to finish: permanent bonuses, quests, hidden quests, league challenges, Atlas trees, bosses and achievements |
| `/amapoe:poe-bis` | Designs the best in slot piece of each slot, which you validate one by one |

## How it works

### Character simulation

1. The script downloads the Path of Building export that poe.ninja publishes for your character.
2. Path of Building runs in the background, without its window, and computes damage and defences.
3. Every item, gem or passive that Claude suggests is simulated on your character first. A gain that cannot be measured is reported as such.
4. Gains are ranked against the enemy you choose, and an advice that turns into a loss against another one is reported.
5. The slots are ranked by what their finished piece would bring: first the stat you put first, such as rarity, then DPS and EHP. The advice is kept, so that the next run knows what you followed.

### Stash searches

Ready to click in Kalandra:

- **Good Breach** and **Juicy Breach**: the waystones and tablets of [Maxroll's rare monster strategy](https://maxroll.gg/poe2/currency/breach-rare-monster-farming-strategy).
- **Good Wraeclast** and **Juicy Wraeclast**: those of [Maxroll's castle rushing](https://maxroll.gg/poe2/currency/conquerors-of-wraeclast-castle-rushing).

Each search finds waystones and tablets together. The template is in [Search template](#search-template).

### Loot filter

The filter starts from the strictest level of [NeverSink's filter](https://github.com/NeverSinkDev/NeverSink-Filter-for-PoE2), then shows what your settings ask for: currency, Greater Runes, Verisium, gems and relics, with your own sound volumes. Trial keys (Inscribed Ultimatum and Barya) and Uncut Skill and Spirit Gems below level 19 are hidden. It can also keep NeverSink's choices and only hide, show or quiet the rules you name. It is generated on your PC from the latest NeverSink version and is not stored in this repo. An example of the result: [poe-filter](https://github.com/Amaroke/poe-filter).

### Nothing changes without your approval

`/amapoe:poe-filter` first shows every change with its old and new value. It applies them only after you agree, and refuses if anything changed in between. Kalandra's config is backed up before each write.

It also looks for a new version of Kalandra on GitHub, and installs it only after you agree and when the file has the SHA-256 that GitHub publishes. Set `kalandraChannel` to `prerelease` to also get the pre-releases.

## Requirements

- Windows, with Path of Exile 2 started at least once and its client in English
- [Claude Code](https://claude.com/claude-code)
- [Node.js](https://nodejs.org) 26 or later, and Git
- Chrome or Edge, used to find close builds on poe.ninja
- A character visible on [poe.ninja](https://poe.ninja/poe2/builds)
- For the overlay part, [Kalandra](https://github.com/davidcristian/Kalandra) installed and started once

## Setup

```bash
claude plugin marketplace add Amaroke/poe-skills
claude plugin install amapoe@amapoe
```

Start a new Claude Code session in any folder, then type:

```text
/amapoe:poe-build
```

On the first run, give your poe.ninja character link, account and league: Claude writes them in `amapoe/settings.local.json`, in your user folder. Updates never touch that folder.

The first run downloads about 110 MB of Path of Building files. Claude answers in your language.

To update:

```bash
claude plugin marketplace update amapoe
claude plugin update amapoe@amapoe
```

## Settings

Your files are in `amapoe`, in your user folder, or in the folder given by the `AMAPOE_HOME` environment variable.

| File | Content | Place |
| --- | --- | --- |
| [settings.json](settings.json) | Defaults: sounds, shown and hidden items, gold threshold, overlay options | plugin |
| `settings.local.json` | Your character, account and league, plus any default you want to override | `amapoe` |
| `characters/<name>/` | Your profile, your target, your stats and advice history | `amapoe` |
| `data/` | Affixes, bases, runes and passives downloaded from Path of Building | `amapoe` |

Your settings always win over what you changed inside Kalandra, except for the searches you added and your marks on the mods, which are kept.

## Limits

- The Good minimums are a choice, the Juicy ones come from the guides.
- The searches only look at the bonuses of a waystone: check its mods yourself before you play it.
- Prices of rare items are never estimated, and the trade site is never queried.
- The searches are tested on sample waystone and tablet texts, not by the game itself.

## Search template

The script reads the searches in this section.

English game client, 250 characters at most each. The section name becomes the search name in Kalandra. Each search finds both the waystones and the tablets of its strategy, and a Juicy item is also Good. The waystones are of tier 15 or 16, with six mods.

### 1. Good Breach

- Waystones: Item Rarity of 30% or more and Monster Effectiveness of 10% or more.
- Breach Tablets: Unstable Breaches spawn 2 additional Rare Monsters when Stabilised, with one of these mods: Monster Effectiveness, Effectiveness of Rare Breach Monsters, Rarity of Items, additional random Modifier.
- Wraeclast Besieged: 3 additional Rare Monsters or more.

```text
"er 1[56]\)|wn [2-5] a" "le: 0|wn [2-5] a" "m rarity: .(1.|[3-9]).%|wn [2-5] a" "iveness: .[1-9]\d|wn [2-5] a" "le:|wn [3-5] a|rs have 1.%|re b|ms f|ndom"
```

### 2. Juicy Breach

- Waystones: Item Rarity of 50% or more and Monster Effectiveness of 20% or more, the target of the guide.
- Breach Tablets: the same mod, with two of the four others. Each of the last four groups leaves one of them out, which means two of the four.
- Wraeclast Besieged: 5 additional Rare Monsters.

```text
"er 1[56]\)|wn [25] a" "le: 0|wn [25] a" "m rarity: .(1.|[5-9]).%|wn [25] a" "iveness: .(1.|[2-9]).%|wn [25] a" "le:|wn 5|rs have 1.%|re b|ms f" "le:|wn 5|rs have 1.%|re b|ndom" "le:|wn 5|rs have 1.%|ms f|ndom" "le:|wn 5|re b|ms f|ndom"
```

### 3. Good Wraeclast

- Waystones: any with six mods.
- Irradiated Tablets: increased Quantity of Waystones found in Map.

```text
"er 1[56]\)|irradiated" "le: 0|y of waystones f"
```

### 4. Juicy Wraeclast

- Waystones: the same, corrupted.
- Irradiated Tablets: the same mod, with Monster Effectiveness.

```text
"er 1[56]\)|irradiated" "le: 0|y of waystones f" "er 1[56]\)|rs have 1.% i" "corrupted|irradiated"
```

### Pieces

| Piece | Meaning |
| --- | --- |
| `er 1[56]\)` | tier 15 or 16 |
| `le: 0` | 0 revives, so six mods |
| `le:` | any waystone |
| `wn [25] a` | Unstable Breaches spawn 2 or 5 additional Rare Monsters |
| `rs have 1.%` | Monster Effectiveness |
| `re b` | Effectiveness of Rare Breach Monsters |
| `ms f` | Rarity of Items found |
| `ndom` | additional random Modifier |
| `y of waystones f` | Quantity of Waystones found |

A space between two groups means AND, `|` means OR.

## Tests

```bash
node --test "lib/*.test.js"
```

The simulator tests need Path of Building, downloaded on the first run.

## Credits

- [NeverSink](https://github.com/NeverSinkDev/NeverSink-Filter-for-PoE2) for the loot filter, MIT license
- [Path of Building Community](https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2) for the simulator and the game data, MIT license
- [poe.ninja](https://poe.ninja) for characters, builds and prices
- [poe2db](https://poe2db.tw) for the waystone and tablet mods
- [Kalandra](https://github.com/davidcristian/Kalandra) for the overlay

This project is under the [MIT license](LICENSE). It is not affiliated with or endorsed by Grinding Gear Games.
