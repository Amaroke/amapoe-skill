# Waystone searches

Paste these into the stash search box. English game client, tier 15 and 16 waystones, 250 characters at most each.

`{dangers}` is replaced by the mods that are too dangerous for the character.

Every tier 15 or 16 waystone matches exactly one of the searches 1 to 5. Juicy is a selection within Playable.

## 1. To Alch

Every uncorrupted normal or magic waystone, even with a dangerous mod.

Action: Orb of Alchemy, which replaces the mods of magic waystones.

```text
"er 1[56]\)" "y: [nm]" "!corr"
```

## 2. To Exalt

Safe uncorrupted rares that still have an open mod slot.

Action: Exalted Orb down to 0 revives, which means 6 mods. The waystone then leaves this search.

```text
"er 1[56]\)" "y: r" "le: [1-9]" "!corr|{dangers}"
```

## 3. To Corrupt

Safe uncorrupted rares with 6 mods.

Action: Vaal Orb to try for tier 16. The waystone can also drop to tier 14.

```text
"er 1[56]\)" "y: r" "le: 0" "!corr|{dangers}"
```

## 4. Trash

Rares and corrupted waystones with at least one dangerous mod.

Action: sell or discard.

```text
"er 1[4-6]\)" "y: r|corr" "{dangers}"
```

## 5. Playable

Every safe corrupted waystone, whatever its rarity.

Action: play.

```text
"er 1[4-6]\)" "corr" "!{dangers}"
```

## 6. Juicy

Playable waystones with at least one very big loot bonus.

Action: play with your best tablets.

```text
"er 1[4-6]\)" "corr" "m rarity: \+([5-9].|1..)%|k size: \+([3-9].|1..)%|r rarity: \+([5-9].|1..)%" "!{dangers}"
```

## Dangerous mods

{table}

## Pieces

| Piece | Meaning |
| --- | --- |
| `er 1[56]\)` | tier 15 or 16 |
| `er 1[4-6]\)` | tier 14, 15 or 16 |
| `y: [nm]` | Normal or Magic |
| `y: r` | Rare |
| `le: 0` | 0 revives, so 6 mods |
| `le: [1-9]` | at least 1 revive, so 5 mods at most |
| `corr` | corrupted. It can also match a mod that mentions corruption |
| `m rarity: \+([5-9].\|1..)%` | Item Rarity of 50% or more |
| `k size: \+([3-9].\|1..)%` | Pack Size of 30% or more |
| `r rarity: \+([5-9].\|1..)%` | Monster Rarity of 50% or more |

A space between two groups means AND, `|` means OR, `!` excludes.
