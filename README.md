# Filtres waystones PoE2

Recherches à coller dans le coffre de Path of Exile 2, client en anglais, waystones de tier 15 et 16.

Testées sur des exemples de texte, pas encore dans le jeu. Limite du jeu : 250 caractères par recherche.

Les recherches 1 à 4 trient : chaque waystone de tier 15 ou 16 sort dans une seule. Chill XP et Juicy sont des sélections dans Playable, une même map peut sortir dans les deux.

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

Affiche les rares non corrompues, sans danger, tant qu'il reste une place de mod.

Action : Exalted Orb jusqu'à 0 revive, soit 6 mods. La waystone sort alors de la recherche.

```text
"er 1[56]\)" "y: r" "le: [1-9]" "!corr|imum p|less r|of every"
```

| Morceau | Effet |
| --- | --- |
| `"er 1[56]\)"` | tier 15 ou 16 |
| `"y: r"` | rareté Rare |
| `"le: [1-9]"` | au moins 1 revive, donc 5 mods au plus |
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

## 4. Playable

Affiche toutes les waystones finies, sans danger : 6 mods, ou corrompues quelle que soit leur rareté.

Action : À jouer.

```text
"er 1[56]\)" "le: 0|corr" "!imum p|less r|of every"
```

| Morceau | Effet |
| --- | --- |
| `"er 1[56]\)"` | tier 15 ou 16 |
| `"le: 0\|corr"` | 0 revive, ou corrompue donc plus modifiable |
| `"!imum p\|less r\|of every"` | exclut les mods dangereux |

## 5. Chill XP

Affiche les Playable faciles qui rapportent de l'expérience.

Action : À jouer pour monter de niveau sans mourir.

```text
"er 1[56]\)" "le: 0|corr" "k size: \+(1[5-9]|[2-9].)%|eness: \+([3-9].|1..)%" "!imum p|less r|of every|critical d|er damage|ent speed"
```

| Morceau | Effet |
| --- | --- |
| `"er 1[56]\)"` | tier 15 ou 16 |
| `"le: 0\|corr"` | 0 revive, ou corrompue donc plus modifiable |
| `"k size...\|eness..."` | Pack Size de 15 % ou plus, ou Monster Effectiveness de 30 % ou plus |
| `"!imum p\|..."` | exclut les mods dangereux et les mods qui tapent fort |

## 6. Juicy

Affiche les Playable avec au moins un très gros bonus de butin.

Action : À jouer avec les meilleures tablets.

```text
"er 1[56]\)" "le: 0|corr" "m rarity: \+([5-9].|1..)%|k size: \+([3-9].|1..)%|r rarity: \+([5-9].|1..)%" "!imum p|less r|of every"
```

| Morceau | Effet |
| --- | --- |
| `"er 1[56]\)"` | tier 15 ou 16 |
| `"le: 0\|corr"` | 0 revive, ou corrompue donc plus modifiable |
| `"m rarity...\|k size...\|r rarity..."` | au moins un des trois gros bonus |
| `"!imum p\|less r\|of every"` | exclut les mods dangereux |

## Morceaux communs

### Mods dangereux

| Morceau | Mod visé |
| --- | --- |
| `imum p` | baisse des résistances maximales |
| `less r` | récupération de vie et d'ES réduite |
| `of every` | aucun dégât pendant 3 secondes sur 10 |

### Mods qui tapent fort

Exclus de Chill XP seulement.

| Morceau | Mod visé |
| --- | --- |
| `critical d` | chance et dégâts critiques des monstres |
| `er damage` | dégâts des monstres, et pénétration des résistances |
| `ent speed` | vitesse d'attaque, d'incantation et de déplacement |

### Bonus

| Morceau | Seuil | Recherche |
| --- | --- | --- |
| `k size: \+(1[5-9]\|[2-9].)%` | Pack Size de 15 % ou plus | Chill XP |
| `eness: \+([3-9].\|1..)%` | Monster Effectiveness de 30 % ou plus | Chill XP |
| `m rarity: \+([5-9].\|1..)%` | Item Rarity de 50 % ou plus | Juicy |
| `k size: \+([3-9].\|1..)%` | Pack Size de 30 % ou plus | Juicy |
| `r rarity: \+([5-9].\|1..)%` | Monster Rarity de 50 % ou plus | Juicy |

2 % de Monster Effectiveness donnent 1 % d'expérience et 1 % de quantité d'objets, mais 2 % de résistance aux monstres. Sur des waystones à 6 mods simulées à poids égaux, sans mod dangereux, Chill XP en garde environ 18 % et Juicy 14 %.

Sources : [mods et bonus en 1.0.1](https://www.poe2way.com/db/item/waystone-tier-16/en), [Monster Effectiveness](https://www.poe2way.com/db/waystones/en).

## Syntaxe

| Signe | Sens |
| --- | --- |
| espace entre deux groupes | ET |
| `\|` | OU |
| `!` | exclut |

`corr` peut aussi toucher un mod qui parle de corruption.
