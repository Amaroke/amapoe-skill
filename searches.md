# Stash searches

English game client, 250 characters at most each. The section name becomes the search name in Kalandra.

The script fills the braces: `{trash}` with the waystone mods to discard, `{juicy}` with the big bonuses, `{tablets}` with the tablets worth money.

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

Playable waystones with at least one bonus at half of its realistic ceiling or more, the "legendary" level of Waystone Analyzer.

Action: play with your best tablets.

```text
"er 1[4-6]\)" "corr" "{juicy}" "!{trash}"
```

## 7. Good Tablets

Types and uniques above `tablets.minimumChaos` on poe.ninja, and tablets with a mod listed in `tablets.mods`.

Action: play, or price check before selling.

```text
"tablet" "{tablets}"
```

## 8. Other Tablets

Every other tablet.

Action: reroll, or use on ordinary maps.

```text
"tablet" "!{tablets}"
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
| `m rarity: \+([5-9].\|1..)%` | Item Rarity of 50% or more, and so on for each bonus |

A space between two groups means AND, `|` means OR, `!` excludes.
