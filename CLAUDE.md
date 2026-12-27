# amapoe-skill

Claude Code skill for Path of Exile 2. The game client is in English: keep item and stat names in English.

## Content

- `.claude/skills/poe/`: the `/poe` skill. `SKILL.md` routes to `FILTERS.md` (searches, Kalandra, loot filter) and `BUILD.md` (next upgrades).
- `lib/`: all the code. `config.js` previews and applies the filters, `simulate.js` runs Path of Building.
- `settings.json`, `searches.md`: public defaults and search template.
- `characters/<name>/` and `settings.local.json`: personal, ignored by Git.

## Public repo

Never commit an account name, a character name, a poe.ninja character link or a build read from poe.ninja. Tests use invented data: `lib/fixtures/build.xml` is a made-up build.

## Git

Commit and push directly to `main`, without a branch or pull request. Commit messages in English. Run the tests before each push.

## Tests

```bash
node --test "lib/*.test.js"
```
