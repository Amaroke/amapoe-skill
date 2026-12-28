# amapoe-skill

A [Claude Code](https://claude.com/claude-code) plugin for Path of Exile 2. Give it your character: it sets up your stash searches, price overlay and loot filter, then tells you what to improve next.

| Command | What it does |
| --- | --- |
| `/amapoe:poe-filter` | Updates your waystone, tablet and Sell searches, the [Kalandra](https://github.com/davidcristian/Kalandra) overlay and your loot filter |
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

Ready to click in Kalandra, with values adapted to your character:

- **Waystones**: To Alch, To Exalt, To Corrupt, Trash, Good, Juicy for about the best quarter and Juicy + for about the best 5%. Every tier 15 mod listed by poe2db has a danger rating from 0 to 5 in the settings. Your character's defences raise or lower it, and a mod rated 4 or more is discarded.
- **Tablets**: Tablets To Alch, then Good, Juicy and Juicy + by the best mod of the tablet, whatever its mechanic.
- **Sell**: every item of the Currency, Gem, Augment, Essence, Ritual, Breach, Abyss, Expedition and Delirium stash tabs worth 20 Chaos Orbs or more on poe.ninja, the most expensive first. The game limits a search to 250 characters, so they take several searches, each valid on any tab. A list of items never to sell is in the settings.

The template is in [searches.md](searches.md). You can always refuse or accept a mod yourself in the settings.

### Loot filter

The filter starts from the strictest level of [NeverSink's filter](https://github.com/NeverSinkDev/NeverSink-Filter-for-PoE2), then shows what your settings ask for: currency, Greater Runes, Verisium, gems and relics, with your own sound volumes. Trial keys (Inscribed Ultimatum and Barya) and Uncut Skill and Spirit Gems below level 19 are hidden. It is generated on your PC from the latest NeverSink version and is not stored in this repo.

### Nothing changes without your approval

`/amapoe:poe-filter` first shows every change with its old and new value. It applies them only after you agree, and refuses if anything changed in between. Kalandra's config is backed up before each write.

## Requirements

- Windows, with Path of Exile 2 started at least once and its client in English
- [Claude Code](https://claude.com/claude-code)
- [Node.js](https://nodejs.org) 26 or later, and Git
- Chrome or Edge, used to find close builds on poe.ninja
- A character visible on [poe.ninja](https://poe.ninja/poe2/builds)
- For the overlay part, [Kalandra](https://github.com/davidcristian/Kalandra) installed and started once

## Setup

```bash
claude plugin marketplace add Amaroke/amapoe-skill
claude plugin install amapoe@amapoe
```

Start a new Claude Code session in any folder, then type:

```text
/amapoe:poe-build
```

On the first run, give your poe.ninja character link, account and league: Claude writes them in `amapoe/settings.local.json`, in your user folder. Updates never touch that folder.

If you used an older clone of this repo, copy its `settings.local.json` and `characters/` to that `amapoe` folder first.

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
| [settings.json](settings.json) | Defaults: waystone danger ratings and big bonuses, tablet mods, minimum price to sell, sounds, shown and hidden items, gold threshold, overlay options | plugin |
| `settings.local.json` | Your character, account and league, plus any default you want to override | `amapoe` |
| `characters/<name>/` | Your profile, your target, your stats and advice history | `amapoe` |
| `data/` | Affixes, bases, runes and passives downloaded from Path of Building | `amapoe` |

Your settings always win over what you changed inside Kalandra, except for the searches you added and your orange and green marks, which are kept.

## Limits

- No source publishes tablet prices per mod: the list of good mods is a choice, in the settings.
- The danger ratings are a judgement on the tier 15 values, not a simulation of the waystone. Desecrated mods are not rated.
- Prices of rare items are never estimated, and the trade site is never queried.
- The Juicy and Juicy + shares come from a draw of six mods with equal chances: the real odds are not published.
- A few items cannot be isolated by a Sell search, because their name is inside the name of a cheaper one. The preview lists them.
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
- [poe2db](https://poe2db.tw) for the waystone and tablet mods
- [repoe-fork](https://repoe-fork.github.io/poe2/) for the item descriptions
- [Kalandra](https://github.com/davidcristian/Kalandra) for the overlay

This project is under the [MIT license](LICENSE). It is not affiliated with or endorsed by Grinding Gear Games.
