# amapoe-skill

Claude Code plugin for Path of Exile 2. The game client is in English: keep item and stat names in English.

## Content

- `.claude-plugin/`: the plugin and its marketplace. No version: each pushed commit is a new version.
- `skills/poe/`: the `/amapoe:poe` skill. `SKILL.md` routes to `FILTERS.md` (searches, Kalandra, loot filter), `BUILD.md` (next upgrades) and `GOALS.md` (quests and Atlas trees).
- `lib/`: all the code. `config.js` previews and applies the filters, `simulate.js` runs Path of Building.
- `settings.json`, `searches.md`: public defaults and search template.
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
