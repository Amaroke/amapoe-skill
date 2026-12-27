# Stash searches

English game client, 250 characters at most each. The section name becomes the search name in Kalandra.

The script fills the braces: `{trash}` with the waystone mods to discard, `{juicy}` with the big bonuses, `{general}` and `{mechanic}` with the good tablet mods.

Waystones: every tier 15 or 16 waystone matches exactly one of the searches 1 to 6.

Tablets: To Alch and Juicy never overlap. The other rares match no search: use them on ordinary maps.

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

## 5. Good

Every corrupted waystone without a trash mod or a big bonus, whatever its rarity.

Action: play.

```text
"er 1[4-6]\)" "corr" "!{trash}|{juicy}"
```

## 6. Juicy

Corrupted waystones without a trash mod, with at least one bonus that reaches its minimum in `waystones.juicy`.

Action: play with your best tablets.

```text
"er 1[4-6]\)" "corr" "{juicy}" "!{trash}"
```

## 7. Tablets To Alch

Every uncorrupted normal or magic tablet. A tablet can only become rare with the Atlas passives Environment of the Exceptional or Divine Power.

Action: Orb of Alchemy, which replaces the mods of magic tablets.

```text
"tablet" "y: [nm]" "!corr"
```

## 8. Juicy Tablets

Every unique tablet, and the rares with at least two good mods: one of `tablets.mods.Any` and one of a mechanic.

Action: play on your best waystones, or price check before selling.

```text
"tablet" "y: [ru]" "y: u|{general}" "y: u|{mechanic}"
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
| `(m rarity\|r rarity): \+([5-9].\|1..)%` | Item Rarity or Monster Rarity of 50% or more, and so on for each bonus |

A space between two groups means AND, `|` means OR, `!` excludes.
