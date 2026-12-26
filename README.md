# Filtres waystones PoE2

Recherches à coller dans le coffre de Path of Exile 2, client en anglais, waystones de tier 15 et 16.

Testées sur des exemples de texte, pas encore dans le jeu. Limite du jeu : 250 caractères par recherche.

## 1. Nulles

Affiche les waystones qui ont au moins un mod dangereux.

Action : À vendre, ou Chaos Orb pour tenter de remplacer un mod au hasard.

```text
"er 1[56]\)" "imum p|less r|of every"
```

| Morceau | Effet |
| --- | --- |
| `"er 1[56]\)"` | tier 15 ou 16 |
| `"imum p\|less r\|of every"` | au moins un des trois mods dangereux |

## 2. À alch

Affiche les waystones normales ou magiques, non corrompues.

Action : Orb of Alchemy sur les normales, Regal Orb sur les magiques.

```text
"er 1[56]\)" "y: [nm]" "!corr"
```

| Morceau | Effet |
| --- | --- |
| `"er 1[56]\)"` | tier 15 ou 16 |
| `"y: [nm]"` | rareté Normal ou Magic |
| `"!corr"` | exclut les corrompues |

## 3. À booster

Affiche les rares qui ont encore de la place pour des mods.

Action : Exalted Orb jusqu'à 0 revive, soit 6 mods.

```text
"er 1[56]\)" "y: r" "le: [1-9]" "!corr|imum p|less r|of every"
```

| Morceau | Effet |
| --- | --- |
| `"er 1[56]\)"` | tier 15 ou 16 |
| `"y: r"` | rareté Rare |
| `"le: [1-9]"` | au moins 1 revive, donc moins de 6 mods |
| `"!corr\|..."` | exclut les corrompues et les mods dangereux |

## 4. À corrompre

Affiche les waystones à 6 mods, sans danger, mais sans gros bonus.

Action : Vaal Orb, résultat aléatoire et irréversible.

```text
"er 1[56]\)" "le: 0" "!corr|imum p|less r|of every|m rarity: \+([4-9].|1..)%|k size: \+(1[89]|[2-9].)%|r rarity: \+([4-9].|1..)%"
```

| Morceau | Effet |
| --- | --- |
| `"er 1[56]\)"` | tier 15 ou 16 |
| `"le: 0"` | 0 revive, donc 6 mods |
| `"!corr\|..."` | exclut les corrompues, les mods dangereux et les gros bonus |

## 5. Bonnes

Affiche les waystones à 6 mods, sans danger, avec au moins un gros bonus.

Action : À jouer telles quelles.

```text
"er 1[56]\)" "le: 0" "m rarity: \+([4-9].|1..)%|k size: \+(1[89]|[2-9].)%|r rarity: \+([4-9].|1..)%" "!imum p|less r|of every"
```

| Morceau | Effet |
| --- | --- |
| `"er 1[56]\)"` | tier 15 ou 16 |
| `"le: 0"` | 0 revive, donc 6 mods |
| `"m rarity...\|k size...\|r rarity..."` | au moins un des trois gros bonus |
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
| `k size: \+(1[89]\|[2-9].)%` | Pack Size de 18 % ou plus |
| `r rarity: \+([4-9].\|1..)%` | Monster Rarity de 40 % ou plus |

## Syntaxe

| Signe | Sens |
| --- | --- |
| espace entre deux groupes | ET |
| `\|` | OU |
| `!` | exclut |

`corr` peut aussi toucher un mod qui parle de corruption.
