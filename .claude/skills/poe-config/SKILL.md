---
name: poe-config
description: Configure Kalandra, l'overlay de prix PoE2, avec les réglages et les filtres waystones de ce repo, adapte les mods de waystone à jeter aux défenses actuelles du perso, et génère le filtre d'objets Amaroke - Custom. À utiliser pour appliquer, vérifier ou modifier la config de Kalandra ou le filtre d'objets, pour mettre à jour NeverSink, quand le stuff du perso a changé, ou après un changement des recherches du README.
argument-hint: "[rien pour appliquer, vérifier, ou le réglage à changer]"
---

# Configurer Kalandra et le filtre d'objets

Ce repo est la source de la config :

- `reglages.json` : compte, ligue, touches, onglet de coffre, seuil de trash, réglages du danger, nom du filtre d'objets, gold minimum, volume du son de 0 à 300 par palier NeverSink (`paliers`, `t3` à `t5` pour les splinters) et par objet (`volumes`, prioritaire), objets masqués (`masques`), objets toujours affichés (`affiches`).
- `README.md` à la racine : les recherches waystones, copiées dans le widget Map rolling. Le nom de la section devient le nom de la recherche. Les mods dangereux y sont choisis par le script.
- `mods.json` : les mods de waystone qui changent un coup reçu, avec leur valeur haute de tier 15 et 16, leur morceau de recherche et leur libellé Kalandra. Valeurs de https://poe2db.tw/us/Waystones, à revoir à chaque patch.

## Mods dangereux

À chaque lancement, le script lit le perso sur poe.ninja, prend ses défenses dans Path of Building sans charme actif, puis calcule le plus gros coup critique tenu par type de dégâts, pour chaque waystone à 6 mods possible.

- Le coup d'un boss de map est le minimum à tenir. Il jette le moins de mods possible pour y arriver, sans dépasser `modsMax`. S'il n'y arrive pas, il prend ceux qui s'en approchent le plus.
- À minimum égal, il jette ceux qui protègent le type de dégâts où le perso est le plus en retard sur les builds proches. Un physique plus bas que l'élémentaire est normal et ne compte pas comme un retard.
- `reference.json` : coup maximum médian des dix builds les plus proches en niveau et en DPS, écrit par le script. Il est refait après sept jours, plus de deux niveaux d'écart ou un changement de recherche, ce qui ouvre un navigateur réduit une dizaine de secondes. En cas d'échec, l'ancien est gardé et le script le dit.
- Les mods actuels restent si le gain est de moins de 5 %.
- `danger` dans `reglages.json` : lien du perso, `builds`, la recherche poe.ninja des builds proches, `modsMax`, et `ignores`, les mods à ne jamais jeter, par leur nom dans `mods.json`.
- Un mod de `mods.json` qui n'est plus choisi perd sa marque rouge dans Kalandra, même posée par le joueur.
- Non mesurés : poison, saignement, vitesse des monstres, Enfeeble, Monster Effectiveness. Le bris d'armure est supposé retirer 25 % de l'armure.

## Amaroke - Custom

Filtre d'objets écrit dans le dossier du jeu, avec une copie identique dans `filtres/` à la racine du repo : le niveau 6 de NeverSink, avec toutes les Stackable Currency, les Omen et les Greater Runes affichées sauf `masques`, et le gold à partir du minimum réglé.

- `affiches` : `types`, les familles NeverSink dont rien n'est caché, ici Verisium, gemmes et clés de trial, et `bases`, les uniques à montrer par leur base, ici les reliques du Trial of the Sekhemas. Le son de ceux que le niveau 6 cachait est mis à `volume`.

- Base : la plus récente entre le GitHub de NeverSink et la copie en ligne téléchargée par le jeu.
- Style d'une currency ou d'une Greater Rune que le niveau 6 cache : celui du niveau le plus strict qui l'affiche, 5 puis 4 et ainsi de suite.
- Le fichier généré et sa copie ne sont jamais modifiés à la main.

## Étapes

1. **Changer un réglage**, si demandé : modifier `reglages.json` ou le README, jamais la config de Kalandra directement. Le format vient du code de Kalandra : https://github.com/davidcristian/Kalandra. Lancer les tests, puis publier sur main.
2. **Vérifier**, depuis la racine du repo. Kalandra peut rester ouvert :

```bash
node .claude/skills/poe-config/config.js --verifier
```

   Une ligne pour `DANGER`, une pour `KALANDRA`, une pour `Amaroke - Custom`. `A JOUR` sur les trois : le dire et passer à l'étape 7. Sinon, `DANGER` donne les mods gardés, ajoutés et retirés avec leur effet sur le perso, `KALANDRA` donne chaque recherche, marque et réglage différent avec sa valeur avant et après, et `Amaroke - Custom` donne les objets masqués, affichés, changés de volume, de seuil ou de palier depuis le dernier filtre.
3. **Appliquer** soi-même, sans demander au joueur :

```bash
node .claude/skills/poe-config/config.js
```

   Il met d'abord à jour les mods dangereux du README. Si la config de Kalandra change, le script ferme Kalandra, de force s'il ne répond pas en 5 secondes, écrit la config puis relance Kalandra. Il régénère ensuite le filtre.
4. **Contrôler** : relancer la vérification, qui doit répondre `A JOUR` trois fois, et vérifier que Kalandra tourne.
5. **Publier les recherches et la copie du filtre**, sans demander, si `git status --short README.md filtres .claude/skills/poe-config/reference.json` montre un changement. Lancer les tests, puis depuis la racine :

```bash
git add README.md filtres .claude/skills/poe-config/reference.json
git commit -m "Met à jour les mods dangereux et le filtre Amaroke - Custom" -- README.md filtres .claude/skills/poe-config/reference.json
git push
```

6. **Si le filtre a changé**, dire au joueur de le recharger dans les options du jeu, ou de choisir `Amaroke - Custom` la première fois.
7. **Lister les différences avec NeverSink** à chaque lancement, même quand tout est à jour :

```bash
node .claude/skills/poe-config/config.js --differences
```

   Chaque ligne donne le changement, le palier, puis les objets. Dans la réponse, regrouper par effet pour le joueur, avec le nom des objets, dans cet ordre : masqué chez lui, affiché chez lui et masqué chez NeverSink avec le volume, volume changé, puis ce qui reste identique. Fini quand chaque ligne de la sortie est dans la réponse. Un groupe de plus de vingt objets peut se résumer par famille, avec ses exceptions.

8. **Finir la réponse par « Ce qui a changé »**, depuis le lancement précédent et d'après la sortie de l'étape 3, ou de l'étape 2 si rien n'était à appliquer. Quatre lignes ou groupes, dans cet ordre, avec « rien » pour ceux qui n'ont pas bougé :
   - **Mods dangereux** : ajoutés et retirés, avec le coup maximum avant et après, et le type de dégâts en retard sur les builds proches.
   - **Recherches** : le nom de chaque recherche modifiée et ce qu'elle change pour le joueur.
   - **Kalandra** : marques et réglages, avant et après. Signaler un réglage que le joueur avait changé lui-même et que le repo a écrasé.
   - **Filtre d'objets** : ce qui est maintenant masqué, affiché, ou change de volume, de seuil ou de palier. `SEUIL` et `DEPLACE` viennent souvent d'une mise à jour de NeverSink.

## Garanties

- Si poe.ninja ou Path of Building échoue, ou si le calcul s'écarte de Path of Building, les mods dangereux restent inchangés et le script affiche l'erreur.
- Une sauvegarde est créée à côté de la config avant chaque écriture.
- Les recherches et les marques ajoutées par le joueur sont gardées, comme les raccourcis des recherches.
- Si GitHub ne répond pas ou si NeverSink change de format, le script affiche une erreur et garde l'ancien filtre.
- La config du jeu n'est jamais modifiée.
- Pour revenir en arrière : quitter Kalandra et renommer la sauvegarde en `config.json`.

Le joueur doit lui-même rendre public l'onglet premium nommé `kalandra`, sans prix dessus.
