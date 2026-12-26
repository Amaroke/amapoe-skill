---
name: poe-config
description: Configure Kalandra, l'overlay de prix PoE2, avec les réglages et les filtres waystones de ce repo. À utiliser pour appliquer, vérifier ou modifier la config de Kalandra, ou après un changement des recherches du README.
argument-hint: "[rien pour appliquer, vérifier, ou le réglage à changer]"
---

# Configurer Kalandra

Ce repo est la source de la config :

- `reglages.json` : compte, ligue, touches, onglet de coffre, seuil de trash, mods dangereux.
- `README.md` à la racine : les recherches waystones, copiées dans le widget Map rolling. Le nom de la section devient le nom de la recherche.

## Étapes

1. **Changer un réglage**, si demandé : modifier `reglages.json` ou le README, jamais la config de Kalandra directement. Le format vient du code de Kalandra : https://github.com/davidcristian/Kalandra. Lancer les tests, puis publier sur main.
2. **Vérifier**, depuis la racine du repo. Kalandra peut rester ouvert :

```bash
node .claude/skills/poe-config/config.js --verifier
```

   `A JOUR` : rien à faire, le dire et s'arrêter. Sinon, la liste donne les réglages différents.
3. **Appliquer**, dans le terminal du joueur avec `run_in_terminal`. Une écriture dans AppData depuis les autres outils peut rester invisible pour Kalandra :

```bash
node .claude/skills/poe-config/config.js
```

   Le script attend jusqu'à 30 minutes que Kalandra soit fermé. Demander au joueur de le quitter par l'icône près de l'horloge, ne pas le couper soi-même.
4. **Contrôler** : relancer la vérification, qui doit répondre `A JOUR`.

## Garanties

- Une sauvegarde est créée à côté de la config avant chaque écriture.
- Les recherches et les marques ajoutées par le joueur sont gardées, comme les raccourcis des recherches.
- Pour revenir en arrière : quitter Kalandra et renommer la sauvegarde en `config.json`.

Le joueur doit lui-même rendre public l'onglet premium nommé `kalandra`, sans prix dessus.
