---
name: poe-progression
description: Path of Exile 2 progression. Use it for permanent bonuses and Boons, quests, hidden quests, league challenges, Atlas Masters and trees, endgame bosses or achievements left to finish.
argument-hint: "[goal, or what is done] [character name or poe.ninja link]"
---

# Progression

First read `${CLAUDE_PLUGIN_ROOT}/shared/SETUP.md`: folders, commands, choice of the character. The plugin folder is `${CLAUDE_PLUGIN_ROOT}`.

The goals are in one file per league, beside this one: [Conquerors of Wraeclast](conquerors-of-wraeclast.md). It gives their order, steps, places, rewards and sources. `?` marks what is still to confirm.

## Steps

A question on one goal gets an answer on that goal only. When the player says what is done, by name or by number of the last list of this conversation, write it in the profile, then answer with the new next three goals.

Otherwise:

1. **Check the age of the file.** For a new league, or a patch released since its date, read the patch notes and the guides again: goals added, removed or changed. A goal of the file that the sources no longer name is reported, not dropped. In the plugin's Git repo, write the result in the file of the league. Elsewhere, keep it for this answer and say so.
2. **Align** the Progress section of `profile.md` with the order of the file: same families, missing goals added as `unknown`, goals of the player kept.
3. **Deduce.** Read the character, then mark as `done` what it or another `done` goal proves: level, ascendancy points, campaign nodes, bosses. Campaign rewards and Boons are tree nodes: compare `tree.nodes` with `data/passives.json`. A bonus with a choice has a name without text, for example `Karui Lesson`, `Clan Relics` or `Goddess of Justice`: the choice is in `VariantOverride` in the XML.
4. **Check on the web** the next three goals, permanent bonuses first, then in the order: steps, place and reward. Prefer the patch notes and Maxroll. A site that sells currency or boosts only counts if another source confirms it.

Never ask the player to tick goals: the list below is the question.

## Answer

1. The next three goals, two lines each at most: place and steps, then reward and source.
2. **Everything left**, numbered from 1 without a break, by family: every goal that is not `done`, one line each with its next step or place, its reward and `to confirm` when it has a `?` or is `unknown`. A campaign bonus only appears when it is missing. Leave nothing out to make the list shorter.
3. One line: how many goals are done, and "Tell me the numbers that are done".
