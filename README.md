# Filtres waystones PoE2

Recherches à coller dans le coffre de Path of Exile 2, client en anglais, waystones de tier 15 et 16.

Testées sur des exemples de texte, pas encore dans le jeu. Limite du jeu : 250 caractères par recherche.

Chaque waystone de tier 15 ou 16 sort dans une seule des recherches 1 à 5. Juicy est une sélection dans Playable.

## 1. To Alch

Affiche toutes les waystones normales ou magiques non corrompues, même avec un mod dangereux.

Action : Orb of Alchemy, qui remplace les mods des magiques.

```text
"er 1[56]\)" "y: [nm]" "!corr"
```

| Morceau | Effet |
| --- | --- |
| `"er 1[56]\)"` | tier 15 ou 16 |
| `"y: [nm]"` | rareté Normal ou Magic |
| `"!corr"` | exclut les corrompues |

## 2. To Exalt

Affiche les rares non corrompues, sans danger, tant qu'il reste une place de mod.

Action : Exalted Orb jusqu'à 0 revive, soit 6 mods. La waystone sort alors de la recherche.

```text
"er 1[56]\)" "y: r" "le: [1-9]" "!corr|sed mon|hit ch"
```

| Morceau | Effet |
| --- | --- |
| `"er 1[56]\)"` | tier 15 ou 16 |
| `"y: r"` | rareté Rare |
| `"le: [1-9]"` | au moins 1 revive, donc 5 mods au plus |
| `"!corr\|sed mon\|hit ch"` | exclut les corrompues et les mods dangereux |

## 3. To Corrupt

Affiche les rares à 6 mods, non corrompues, sans danger.

Action : Vaal Orb pour tenter le tier 16. La waystone peut aussi descendre en tier 14.

```text
"er 1[56]\)" "y: r" "le: 0" "!corr|sed mon|hit ch"
```

| Morceau | Effet |
| --- | --- |
| `"er 1[56]\)"` | tier 15 ou 16 |
| `"y: r"` | rareté Rare |
| `"le: 0"` | 0 revive, donc 6 mods |
| `"!corr\|sed mon\|hit ch"` | exclut les corrompues et les mods dangereux |

## 4. Trash

Affiche les rares et les corrompues qui ont au moins un mod dangereux.

Action : À vendre ou à jeter.

```text
"er 1[4-6]\)" "y: r|corr" "sed mon|hit ch"
```

| Morceau | Effet |
| --- | --- |
| `"er 1[4-6]\)"` | tier 14, 15 ou 16 |
| `"y: r\|corr"` | rare, ou corrompue |
| `"sed mon\|hit ch"` | au moins un mod dangereux |

## 5. Playable

Affiche toutes les corrompues sans danger, quelle que soit leur rareté.

Action : À jouer.

```text
"er 1[4-6]\)" "corr" "!sed mon|hit ch"
```

| Morceau | Effet |
| --- | --- |
| `"er 1[4-6]\)"` | tier 14, 15 ou 16 |
| `"corr"` | corrompue, donc plus modifiable |
| `"!sed mon\|hit ch"` | exclut les mods dangereux |

## 6. Juicy

Affiche les Playable avec au moins un très gros bonus de butin.

Action : À jouer avec les meilleures tablets.

```text
"er 1[4-6]\)" "corr" "m rarity: \+([5-9].|1..)%|k size: \+([3-9].|1..)%|r rarity: \+([5-9].|1..)%" "!sed mon|hit ch"
```

| Morceau | Effet |
| --- | --- |
| `"er 1[4-6]\)"` | tier 14, 15 ou 16 |
| `"corr"` | corrompue, donc plus modifiable |
| `"m rarity: \+([5-9].\|1..)%\|k size: \+([3-9].\|1..)%\|r rarity: \+([5-9].\|1..)%"` | au moins un des trois gros bonus |
| `"!sed mon\|hit ch"` | exclut les mods dangereux |

## Morceaux communs

### Mods dangereux

| Morceau | Mod visé |
| --- | --- |
| `sed mon` | dégâts des monstres |
| `hit ch` | critique des monstres |

Choisis par `poe-config` selon les défenses actuelles du perso, ne pas les modifier à la main.

### Gros bonus

| Morceau | Seuil |
| --- | --- |
| `m rarity: \+([5-9].\|1..)%` | Item Rarity de 50 % ou plus |
| `k size: \+([3-9].\|1..)%` | Pack Size de 30 % ou plus |
| `r rarity: \+([5-9].\|1..)%` | Monster Rarity de 50 % ou plus |

Sur des waystones à 6 mods simulées à poids égaux, sans mod dangereux, Juicy en garde environ 13 %.

Sources : [tier 16 par corruption](https://mgn.gg/poe2/endgame-mapping-guide), [mods et bonus en 1.0.1](https://www.poe2way.com/db/item/waystone-tier-16/en).

## Syntaxe

| Signe | Sens |
| --- | --- |
| espace entre deux groupes | ET |
| `\|` | OU |
| `!` | exclut |

`corr` peut aussi toucher un mod qui parle de corruption.
