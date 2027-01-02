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

- **Waystones**: Juicy, about the best quarter of the 6-mod waystones, from their bonuses only. Dangerous mods are ignored.
- **Tablets**: Juicy Tablets, for a good roll of a stat of the map, never for a mechanic.
- **Breach Farm**: the waystones and the Breach Tablets of [Maxroll's rare monster strategy](https://maxroll.gg/poe2/currency/breach-rare-monster-farming-strategy).

The template is in [Search template](#search-template), and the minimums are in the settings.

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
| [settings.json](settings.json) | Defaults: waystone bonuses, tablet stats, sounds, shown and hidden items, gold threshold, overlay options | plugin |
| `settings.local.json` | Your character, account and league, plus any default you want to override | `amapoe` |
| `characters/<name>/` | Your profile, your target, your stats and advice history | `amapoe` |
| `data/` | Affixes, bases, runes and passives downloaded from Path of Building | `amapoe` |

Your settings always win over what you changed inside Kalandra, except for the searches you added and your marks on the mods, which are kept.

## Limits

- The rolls that make a tablet Juicy are a choice, in the settings.
- Juicy only looks at the bonuses of a waystone: check its mods yourself before you play it.
- Prices of rare items are never estimated, and the trade site is never queried.
- The Juicy share comes from a draw of six mods with equal chances: the real odds are not published.
- The searches are tested on sample waystone and tablet texts, not by the game itself.

## Search template

The script reads the searches in this section.

English game client, 250 characters at most each. The section name becomes the search name in Kalandra.

The script fills the braces: `{juicyRarity}` and `{juicyMonsters}` with the big bonuses, `{juicyTablet}` with the tablet stats.

### 1. Juicy

Tier 15 or 16 waystones, corrupted or not, with one bonus that reaches its minimum in `waystones.juicy.alone`, or a rarity and a pack size or effectiveness that both reach theirs in `waystones.juicy.together`. Their mods are not checked.

Action: play with your best tablets.

```text
"er 1[56]\)" "{juicyRarity}" "{juicyMonsters}"
```

### 2. Juicy Tablets

Rares with a good roll of a stat in `tablets`.

Action: play on Juicy waystones.

```text
"tablet" "y: r" "{juicyTablet}"
```

### 3. Breach Farm Waystones

Tier 15 waystones with six mods, Item Rarity of 50% or more and Monster Effectiveness of 20% or more, corrupted or not.

Action: play in Faridun Cities, then in Desert maps.

```text
"er 15\)" "le: 0" "m rarity: \+([5-9].|1..)%" "iveness: \+([2-9].|1..)%"
```

### 4. Breach Farm Tablets

Breach Tablets whose Unstable Breaches spawn 2 additional Rare Monsters when Stabilised, with at least two of these mods: Monster Effectiveness, Effectiveness of Rare Breach Monsters, Rarity of Items, additional random Modifier. Each group of three contains at least one of them, which means two of the four.

Action: play on Breach Farm waystones.

```text
"spawn 2 additional rare" "rs have 1.% i|ss of rare|y of items f" "rs have 1.% i|ss of rare|random m" "rs have 1.% i|y of items f|random m" "ss of rare|y of items f|random m"
```

### Waystone pieces

| Piece | Meaning |
| --- | --- |
| `er 1[56]\)` | tier 15 or 16 |
| `le: 0` | 0 revives, so six mods |
| `y: r` | Rare |
| `rarity: \+([5-9].\|1..)%` | Item Rarity or Monster Rarity of 50% or more, and so on for each bonus |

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
