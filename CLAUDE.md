# amapoe-skill

Claude Code plugin for Path of Exile 2. The game client is in English: keep item and stat names in English.

## Content

- `.claude-plugin/`: the plugin and its marketplace. No version: each pushed commit is a new version.
- `skills/`: `poe-filter` (searches, Kalandra, loot filter), `poe-build` (next upgrades towards the target) and `poe-progression` (quests, challenges, Atlas trees, one file per league).
- `shared/`: what the skills share, folders, commands and new characters.
- `skills/poe-bis/`: designs the target, only started by the player.
- `lib/`: all the code. `config.js` previews and applies the filters, `simulate.js` runs Path of Building, `target.js` compares a character with its target, `sell.js` writes the Sell searches from the prices.
- `settings.json`: public defaults.
- `README.md`: also the search template, read by `lib/searches.js`: keep the format of its numbered sections.
- `~/amapoe`: personal files, outside the repo: `settings.local.json`, `characters/<name>/` and `data/`. `lib/home.js` gives the path.

## Public repo

Never commit an account name, a character name, a poe.ninja character link or a build read from poe.ninja. Tests use invented data: `lib/fixtures/build.xml` is a made-up build.

## Git

Commit and push directly to `main`, without a branch or pull request. Commit messages in English. Run the tests before each push.

## Try local changes

```bash
claude --plugin-dir .
```

## Tests

```bash
node --test "lib/*.test.js"
```
