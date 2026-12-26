---
name: poe-config
description: Configure Kalandra, l'overlay de prix PoE2, avec les réglages et les filtres waystones de ce repo, et génère le filtre d'objets Amaroke - Custom. À utiliser pour appliquer, vérifier ou modifier la config de Kalandra ou le filtre d'objets, pour mettre à jour NeverSink, ou après un changement des recherches du README.
argument-hint: "[rien pour appliquer, vérifier, ou le réglage à changer]"
---

# Configurer Kalandra et le filtre d'objets

Ce repo est la source de la config :

- `reglages.json` : compte, ligue, touches, onglet de coffre, seuil de trash, mods dangereux, nom du filtre d'objets, gold minimum, volume du son de 0 à 300 par palier NeverSink (`paliers`, `t3` à `t5` pour les splinters) et par objet (`volumes`, prioritaire), objets masqués (`masques`).
- `README.md` à la racine : les recherches waystones, copiées dans le widget Map rolling. Le nom de la section devient le nom de la recherche.

## Amaroke - Custom

Filtre d'objets écrit dans le dossier du jeu, avec une copie identique dans `filtres/` à la racine du repo : le niveau 6 de NeverSink, avec toutes les Stackable Currency, les Omen et les Greater Runes affichées sauf `masques`, et le gold à partir du minimum réglé.

- Base : la plus récente entre le GitHub de NeverSink et la copie en ligne téléchargée par le jeu.
- Style d'une currency ou d'une Greater Rune que le niveau 6 cache : celui du niveau le plus strict qui l'affiche, 5 puis 4 et ainsi de suite.
- Le fichier généré et sa copie ne sont jamais modifiés à la main.

## Étapes

1. **Changer un réglage**, si demandé : modifier `reglages.json` ou le README, jamais la config de Kalandra directement. Le format vient du code de Kalandra : https://github.com/davidcristian/Kalandra. Lancer les tests, puis publier sur main.
2. **Vérifier**, depuis la racine du repo. Kalandra peut rester ouvert :

```bash
node .claude/skills/poe-config/config.js --verifier
```

   Une ligne pour `KALANDRA`, une pour `Amaroke - Custom`. `A JOUR` sur les deux : le dire et passer à l'étape 7. Sinon, la liste donne les réglages Kalandra différents, et `A CHANGER` signale un filtre absent ou périmé.
3. **Appliquer** soi-même, sans demander au joueur :

```bash
node .claude/skills/poe-config/config.js
```

   Si sa config change, le script ferme Kalandra, de force s'il ne répond pas en 5 secondes, écrit la config puis relance Kalandra. Il régénère ensuite le filtre.
4. **Contrôler** : relancer la vérification, qui doit répondre `A JOUR` deux fois, et vérifier que Kalandra tourne.
5. **Publier la copie du filtre**, sans demander, si `git status --short filtres` montre un changement. Lancer les tests, puis depuis la racine :

```bash
git add filtres
git commit -m "Met à jour le filtre Amaroke - Custom" -- filtres
git push
```

6. **Si le filtre a changé**, dire au joueur de le recharger dans les options du jeu, ou de choisir `Amaroke - Custom` la première fois.
7. **Lister les différences avec NeverSink** à chaque lancement, même quand tout est à jour :

```bash
node .claude/skills/poe-config/config.js --differences
```

   Chaque ligne donne le changement, le palier, puis les objets. Dans la réponse, regrouper par effet pour le joueur, avec le nom des objets, dans cet ordre : masqué chez lui, affiché chez lui et masqué chez NeverSink avec le volume, volume changé, puis ce qui reste identique. Fini quand chaque ligne de la sortie est dans la réponse. Un groupe de plus de vingt objets peut se résumer par famille, avec ses exceptions.

## Garanties

- Une sauvegarde est créée à côté de la config avant chaque écriture.
- Les recherches et les marques ajoutées par le joueur sont gardées, comme les raccourcis des recherches.
- Si GitHub ne répond pas ou si NeverSink change de format, le script affiche une erreur et garde l'ancien filtre.
- La config du jeu n'est jamais modifiée.
- Pour revenir en arrière : quitter Kalandra et renommer la sauvegarde en `config.json`.

Le joueur doit lui-même rendre public l'onglet premium nommé `kalandra`, sans prix dessus.
