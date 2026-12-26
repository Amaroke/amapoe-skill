# Filtres waystones PoE2

Recherches à coller dans le coffre de Path of Exile 2, client en anglais, waystones de tier 15 et 16.

Testées sur des exemples de texte, pas encore dans le jeu. Limite du jeu : 250 caractères par recherche.

Chaque waystone de tier 15 ou 16 sort dans une seule recherche.

## 1. To Alch

Affiche les waystones normales ou magiques, non corrompues, sans danger.

Action : Orb of Alchemy sur les normales, Regal Orb sur les magiques.

```text
"er 1[56]\)" "y: [nm]" "!corr|imum p|less r|of every"
```

| Morceau | Effet |
| --- | --- |
| `"er 1[56]\)"` | tier 15 ou 16 |
| `"y: [nm]"` | rareté Normal ou Magic |
| `"!corr\|..."` | exclut les corrompues et les mods dangereux |

## 2. To Exalt

Affiche les rares non corrompues, sans danger, avec au moins 2 revives.

Action : Exalted Orb jusqu'à 1 revive, soit 5 mods. La waystone sort alors de la recherche.

```text
"er 1[56]\)" "y: r" "le: [2-9]" "!corr|imum p|less r|of every"
```

| Morceau | Effet |
| --- | --- |
| `"er 1[56]\)"` | tier 15 ou 16 |
| `"y: r"` | rareté Rare |
| `"le: [2-9]"` | au moins 2 revives, donc 4 mods au plus |
| `"!corr\|..."` | exclut les corrompues et les mods dangereux |

## 3. Trash

Affiche les waystones qui ont au moins un mod dangereux.

Action : À vendre ou à jeter.

```text
"er 1[56]\)" "imum p|less r|of every"
```

| Morceau | Effet |
| --- | --- |
| `"er 1[56]\)"` | tier 15 ou 16 |
| `"imum p\|less r\|of every"` | au moins un des trois mods dangereux |

## 4. OK Maps

Affiche les rares finies, sans danger, avec au moins 1 revive, sans gros bonus.

Action : À jouer.

```text
"er 1[56]\)" "y: r" "le: 1|corr" "!le: 0|imum p|less r|of every|m rarity: \+([4-9].|1..)%|k size: \+([3-9].|1..)%|r rarity: \+([4-9].|1..)%"
```

| Morceau | Effet |
| --- | --- |
| `"er 1[56]\)"` | tier 15 ou 16 |
| `"y: r"` | rareté Rare |
| `"le: 1\|corr"` | 1 revive, ou corrompue donc plus modifiable |
| `"!le: 0\|..."` | exclut les 0 revive, les mods dangereux et les gros bonus |

## 5. Good Maps

Affiche les rares finies, sans danger, avec au moins 1 revive et au moins un gros bonus.

Action : À jouer en priorité.

```text
"er 1[56]\)" "y: r" "le: 1|corr" "m rarity: \+([4-9].|1..)%|k size: \+([3-9].|1..)%|r rarity: \+([4-9].|1..)%" "!le: 0|imum p|less r|of every"
```

| Morceau | Effet |
| --- | --- |
| `"er 1[56]\)"` | tier 15 ou 16 |
| `"y: r"` | rareté Rare |
| `"le: 1\|corr"` | 1 revive, ou corrompue donc plus modifiable |
| `"m rarity...\|k size...\|r rarity..."` | au moins un des trois gros bonus |
| `"!le: 0\|..."` | exclut les 0 revive et les mods dangereux |

## 6. To Sort

Affiche le reste, sans danger : les waystones à 0 revive, et les normales ou magiques corrompues.

Action : À trier à la main.

```text
"er 1[56]\)" "le: 0|corr" "le: 0|y: [nm]" "!imum p|less r|of every"
```

| Morceau | Effet |
| --- | --- |
| `"er 1[56]\)"` | tier 15 ou 16 |
| `"le: 0\|corr"` | 0 revive, ou corrompue |
| `"le: 0\|y: [nm]"` | 0 revive, ou rareté Normal ou Magic |
| `"!imum p\|less r\|of every"` | exclut les mods dangereux |

## Morceaux communs

### Mods dangereux

| Morceau | Mod visé |
| --- | --- |
| `imum p` | baisse des résistances maximales |
| `less r` | récupération de vie et d'ES réduite |
| `of every` | aucun dégât pendant 3 secondes sur 10 |

### Gros bonus

| Morceau | Seuil |
| --- | --- |
| `m rarity: \+([4-9].\|1..)%` | Item Rarity de 40 % ou plus |
| `k size: \+([3-9].\|1..)%` | Pack Size de 30 % ou plus |
| `r rarity: \+([4-9].\|1..)%` | Monster Rarity de 40 % ou plus |

## Syntaxe

| Signe | Sens |
| --- | --- |
| espace entre deux groupes | ET |
| `\|` | OU |
| `!` | exclut |

`corr` peut aussi toucher un mod qui parle de corruption.
