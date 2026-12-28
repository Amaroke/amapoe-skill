# Design the endgame target

The target is the min-max piece of every slot, whatever its price. The player validates it slot by slot. It lives in the Target section of the character's `profile.md`, chosen as in [BUILD.md](BUILD.md), and [BUILD.md](BUILD.md) then buys towards it.

## Saved form

One line per slot, in the order of the work: slot, base, prefixes, suffixes, runes or anoint, corruption, state.

- `validated <date>`: chosen by the player. It counts as a fixed choice.
- `to validate`: provisional. It only completes the simulated build. Every line without a state is `to validate`.

Order: main weapons, amulet, gloves, rings, jewels, body armour, helmet, boots, belt, weapons of the other sets, charms, flasks. Damage comes first because it decides which stats the armour has to provide.

## Steps

Handle one slot per answer: the next one `to validate`, or the one that the player names.

1. **Build the reference.** The saved character with every line of the target equipped, validated or not, and the conditions of the profile. Judge every candidate on this reference, never on the current gear: resistances, attributes, rage and penetration saturate differently at the end. Raise in `config` the conditions that a target affix raises, such as `multiplierRage` with maximum Rage, otherwise the affix shows no gain.

2. **List the candidates.** Done when each source is simulated or discarded with a reason:

- every base of the type whose requirements fit, from `affixes.js --bases`
- the top tier of every normal affix, from `affixes.js`
- the affixes missing from `affixes.js`: desecrated in `ModVeiled.lua`, corrupted in `ModCorrupted.lua`, essences in `Essence.lua` with their text in `ModItem.lua` or `ModItemExclusive.lua`. These files are in `%LOCALAPPDATA%/poe-build/pob-<version>/src/Data`. The weight keys tell which base accepts them
- the uniques of the slot, in `Uniques/` of the same folder
- runes, anoint, catalysts and a third socket

3. **Simulate** with `simulate.js`. First each affix in place of the weakest one, then the bases with the best set of affixes, then the runes. Keep each request to eight variants, and run three requests at once. Done when replacing any affix of the proposed piece by any other candidate lowers the priorities of the profile.

4. **Check the whole build.** Done when the reference with the proposed piece keeps every threshold of the profile, or when the answer names the slot that has to compensate.

5. **Propose**, then ask with AskUserQuestion: validate, the best alternative, or keep it for later. The free answer is for a change: simulate it, then propose again.

6. **Save** the answer in the profile at once, before the next slot. A validated piece can shift the others: simulate the validated lines again when the last slot is done, and only ask again about one that is no longer the best.

## Rules

- Three prefixes and three suffixes, one affix per group. At most one desecrated affix per item, and one crafted affix unless a rune allows another. A rune can add a suffix.
- A rune with `limit = 1` in `ModRunes.lua` shows "Limited to: 1" in game. Count it once for the whole character, two weapons included, until the player says otherwise.
- Values are the maximum rolls. Say so, and give for each affix the gain it brings, so that the player knows what to give up first.
- A stat that Path of Building does not measure is reported as such, never ranked by guess.
- Corruption is the last step on a finished piece and can ruin it: show its gain apart, never inside the reference.

## Answer

```text
**<slot>, <number> of <total>**
Base: <base>, <sockets>, <quality>
Prefixes: <affix> (<gain>), <affix> (<gain>), <affix> (<gain>)
Suffixes: <affix> (<gain>), <affix> (<gain>), <affix> (<gain>)
Runes: <runes>
Corruption: <best outcome> (<gain>)
Target build: <two or three stats, before → after>
Discarded: <the closest alternatives, with their loss>
```

Then what is not measured, if it changes the choice, and the question. With `target list`, give only the state of every slot, one line each.
