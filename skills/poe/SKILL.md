---
name: poe
description: Path of Exile 2 assistant for one character. Routes to its three parts, or runs them all for a full check-up.
argument-hint: "[filtre | build | progression] [budget per purchase in Divine Orbs] [character name or poe.ninja link]"
---

# Path of Exile 2 assistant

Three parts, each a skill of its own. Start it with the Skill tool and pass the arguments on:

| Request | Skill |
| --- | --- |
| Searches, waystones, tablets, Kalandra, loot filter | `amapoe:poe-filtre` |
| Passives, gems, jewels, gear, a budget, what to buy or improve | `amapoe:poe-build` |
| Boons, quests, league challenges, Atlas trees, achievements | `amapoe:poe-progression` |
| Nothing precise | The three, in this order, with one answer at the end: one section per part |

Designing the best piece of a slot belongs to `/amapoe:poe-bis`, which only the player can type: give them the command.

The parts share the plugin folder, `${CLAUDE_PLUGIN_ROOT}`, and the conventions of [SETUP.md](SETUP.md).
