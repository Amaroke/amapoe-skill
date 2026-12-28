# Shared conventions

Answer in the user's language. Keep item and stat names in English.

## Folders

- **Plugin folder**: the path that each `SKILL.md` gives. Replaced at each update, so changes go to the plugin's Git repo. Commands are written `node lib/<script>.js`: run them as `node "<plugin folder>/lib/<script>.js"`, with the quotes.
- **Personal folder**: `~/amapoe`, or `AMAPOE_HOME` when it is set. `settings.local.json`, `characters/` and `data/` start there, whatever the current folder. It has no online backup: ask before deleting anything in it.

## Character folder

`characters/<name>/` in the personal folder:

| File | Content | Written by |
| --- | --- | --- |
| `profile.md` | What lasts: priorities and thresholds, fixed choices, goals, progress, build rules, notes on the target | every part |
| `target.json` | The best piece of each slot, the best gems, the simulated conditions | poe-bis, and [NEW-CHARACTER.md](NEW-CHARACTER.md) for the conditions |
| `history.json` | One score per day against the target | `lib/target.js --save` |
| `<name>.xml`, `<name>.json` | The build at the last run of poe-build | poe-build |
| `analyses/` | Reports of older versions | nobody: leave them |

## Choose the character

- **Name or link of a saved character**: its folder.
- **No argument**: the character of `settings.local.json`.
- **Unknown link**: [NEW-CHARACTER.md](NEW-CHARACTER.md).

Read it into the session's temporary folder. The script takes profile and builds links of poe.ninja, several at once, without a browser:

```bash
node lib/poe-ninja.js <folder> <character link>
```

## Older characters

A `profile.md` with validated blocks in its Target section and no `target.json` beside it: write that file from the blocks and the simulated conditions, in the format of [poe-bis](../poe-bis/SKILL.md), before anything else. Leave the profile as it is.

## First run

Without `settings.local.json`, ask whether the user has an older clone of this repo. If so, copy its `settings.local.json` and `characters/` to the personal folder. Otherwise, create it there from the plugin's `settings.local.example.json` with the character link, account and league that the user gives.
