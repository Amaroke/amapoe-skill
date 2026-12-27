# amapoe-skill

Claude Code skills for Path of Exile 2. The game client is in English: keep item and stat names in English.

## Content

- Skill `poe-build`: next purchases, runes, passives and gems, simulated with Path of Building.
- Skill `poe-config`: waystone mods to discard, stash searches, Kalandra config and loot filter.
- `lib/`: code shared by both skills. poe.ninja reader, simulator, close builds, game data.
- `characters/<name>/` and `settings.local.json`: personal, ignored by Git.

## Public repo

Never commit an account name, a character name, a poe.ninja character link or a build read from poe.ninja. Tests use invented data: `lib/fixtures/build.xml` is a made-up build.

## Git

Commit and push directly to `main`, without a branch or pull request. Commit messages in English. Run the tests before each push.

## Tests

```bash
node --test "lib/*.test.js" ".claude/skills/**/*.test.js"
```
