---
name: favour
description: Dit quoi prendre, différer ou ignorer dans la fenêtre Favours d'un Ritual PoE2. À utiliser dès que le joueur envoie une capture d'une grille d'objets PoE2 (omens, uniques), même recadrée, sans nom, sans prix et sans texte, ou qu'il liste des Favours ou demande quoi prendre avec son Tribute.
argument-hint: "[capture ou liste des Favours avec leur prix en Tribute]"
---

# Choisir ses Favours

## Étapes

1. **Lire la page.** Relever chaque objet avec son prix en Tribute, le Tribute restant, les rerolls restants, et les objets déjà différés (bordure). Si le Tribute manque, répondre quand même, par valeur en chaos. Sans noms visibles, identifier par les icônes, voir ci-dessous. Un objet incertain est signalé avec ses candidats, jamais deviné. Fini quand chaque objet de la page est relevé.
2. **Chercher les prix**, depuis le dossier de ce skill :

```bash
node prix.js "Omen of Whittling=4200" "Headhunter=15000"
```

   Pour un unique à plusieurs bases, écrire le nom puis la base. Une source en erreur ou un objet sans prix se signale dans la réponse.
3. **Regarder l'utilité pour le perso.** Lire `../poe-build/data/MyCharacter/bis.md`. Un objet de la cible passe devant un objet à vendre de valeur proche.
4. **Décider** avec les règles ci-dessous. Fini quand chaque objet a une décision et que le total dépensé tient dans le Tribute.

## Identifier par les icônes

Ouvrir https://poe.ninja/poe2/economy/conquerorsofwraeclast/omens dans le navigateur intégré, exécuter `icones.js` avec `javascript_tool`, puis appeler `galerie` et prendre une capture pour chaque type d'objet présent :

```js
galerie('omen')
galerie('amulet|ring')
galerie('helmet|glove|boots')
galerie('body')
galerie('shield|buckler|targe')
```

La taille dans la grille donne le type : 1x1 pour omen, amulette, anneau, joyau ou charme, 2x1 pour ceinture, 2x2 pour casque, gants ou bottes, 2x3 pour torse ou grand bouclier. Les paires Sinistral et Dextral se ressemblent : comparer en grand.

## Règles

- **Prendre** : objet utile au perso ou rentable, dont le prix tient dans le budget. Sur la dernière page, prendre le meilleur objet abordable.
- **Différer** : objet cher trop coûteux maintenant, ou premières pages quand il reste des rerolls. Il revient plus tard, moins cher. Lire les frais au survol du bouton, environ 10 à 15 % du prix.
- **Ignorer** : objet sous 1 chaos environ qui n'aide pas le perso. Différer coûte le Tribute des rerolls.
- **Reroll** : quand rien d'autre ne vaut le Tribute de la page, environ 1000 Tribute.
- Garder 1000 à 1500 Tribute après le dernier reroll, pour différer une bonne surprise. Viser 2000 pendant un Rite of the Nameless.
- Un objet différé à bordure rouge disparaît s'il n'est pas différé de nouveau.
- Le Tribute est perdu en quittant la map : finir par les petits Favours utiles, puis offrir le reste au King. Cette offre n'existe pas dans le Rite of the Nameless.

Toujours différer ou prendre, même sans prix trouvé : Omen of Sinistral ou Dextral Annulment, Sinistral ou Dextral Erasure, Whittling, Sanctification, Chance, ainsi que Headhunter et Mageblood.

Comparer d'abord les chaos pour 1000 Tribute, puis la valeur totale. Se méfier d'un unique avec peu d'annonces ou plusieurs variantes : son prix affiché est le moins cher, et ses jets comptent.

## Réponse

Aucun tableau, la décision d'abord :

```text
**Prends** : <objet> (<Tribute>, environ <prix> chaos)
**Diffère** : <objet>, <objet>
**Ignore** : <le reste>
**Ensuite** : <reroll, ou offre au King>
```

Ajouter une seule phrase de raison pour le premier choix, et un « Attention » si un prix manque ou semble peu fiable.

## Sources

Règles relevées le 2026-12-26, patch 1.0. Les relire si un patch change Ritual :

- https://conquestcapped.com/guides/path-of-exile-2/ritual-tribute-favours/
- https://conquestcapped.com/guides/path-of-exile-2/ritual-rewards/
