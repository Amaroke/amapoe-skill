# Stash searches

English game client, 250 characters at most each. The section name becomes the search name in Kalandra.

`{trash}` is replaced by the mods listed in `trash` in `settings.json`.

Waystones: every tier 15 or 16 waystone matches exactly one of the searches 1 to 5. Juicy is a selection within Playable.

Tablets: every tablet matches exactly one of the searches 7 and 8.

## 1. To Alch

Every uncorrupted normal or magic waystone, even with a trash mod.

Action: Orb of Alchemy, which replaces the mods of magic waystones.

```text
"er 1[56]\)" "y: [nm]" "!corr"
```

## 2. To Exalt

Uncorrupted rares without a trash mod that still have an open mod slot.

Action: Exalted Orb down to 0 revives, which means 6 mods. The waystone then leaves this search.

```text
"er 1[56]\)" "y: r" "le: [1-9]" "!corr|{trash}"
```

## 3. To Corrupt

Uncorrupted rares with 6 mods and no trash mod.

Action: Vaal Orb to try for tier 16. The waystone can also drop to tier 14.

```text
"er 1[56]\)" "y: r" "le: 0" "!corr|{trash}"
```

## 4. Trash

Rares and corrupted waystones with at least one trash mod.

Action: sell or discard.

```text
"er 1[4-6]\)" "y: r|corr" "{trash}"
```

## 5. Playable

Every corrupted waystone without a trash mod, whatever its rarity.

Action: play.

```text
"er 1[4-6]\)" "corr" "!{trash}"
```

## 6. Juicy

Playable waystones with at least one very big loot bonus.

Action: play with your best tablets.

```text
"er 1[4-6]\)" "corr" "m rarity: \+([5-9].|1..)%|k size: \+([3-9].|1..)%|r rarity: \+([5-9].|1..)%" "!{trash}"
```

## 7. Good Tablets

Unique tablets, and tablets with at least one mod that players pay for.

Action: play, or price check before selling.

```text
"tablet" "y: u|s found in map|of rare m|d eff|m modif|omens|tribute|rerolling|twice as l|closed pit|desecr|hiveb|unique bosses|simul|deliriousness|experience|tones dr|l veris|encased|logb"
```

## 8. Other Tablets

Every other tablet.

Action: reroll, or use on ordinary maps.

```text
"tablet" "!y: u|s found in map|of rare m|d eff|m modif|omens|tribute|rerolling|twice as l|closed pit|desecr|hiveb|unique bosses|simul|deliriousness|experience|tones dr|l veris|encased|logb"
```

## Waystone pieces

| Piece | Meaning |
| --- | --- |
| `er 1[56]\)` | tier 15 or 16 |
| `er 1[4-6]\)` | tier 14, 15 or 16 |
| `y: [nm]` | Normal or Magic |
| `y: r` | Rare |
| `le: 0` | 0 revives, so 6 mods |
| `le: [1-9]` | at least 1 revive, so 5 mods at most |
| `corr` | corrupted |
| `m rarity: \+([5-9].\|1..)%` | Item Rarity of 50% or more |
| `k size: \+([3-9].\|1..)%` | Pack Size of 30% or more |
| `r rarity: \+([5-9].\|1..)%` | Monster Rarity of 50% or more |

## Tablet pieces

| Tablet | Pieces |
| --- | --- |
| Any | `y: u` unique, `s found in map` item rarity, waystones and wombgifts, `of rare m` rare monsters, `d eff` monster effectiveness, `m modif` random modifiers, `experience` |
| Ritual | `omens`, `tribute`, `rerolling` |
| Abyss | `twice as l` pit rewards, `closed pit`, `desecr` Desecrated Currency |
| Breach | `hiveb` Hiveblood |
| Delirium | `unique bosses`, `simul` Simulacrum Splinters, `deliriousness` |
| Overseer | `tones dr` waystones dropped by bosses |
| Expedition | `l veris` additional Verisium Remnants and Sentries, `encased` additional bosses, `logb` Logbooks |

A space between two groups means AND, `|` means OR, `!` excludes.
