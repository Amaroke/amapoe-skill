---
name: poe-build
description: Analyse un perso PoE2 depuis son lien poe.ninja, donne les trois prochains achats avec leurs filtres de trade et corrige runes et passifs. Marche pour toutes les classes.
disable-model-invocation: true
argument-hint: "[lien poe.ninja, ou nom d'un perso enregistré]"
---

# Analyser un perso

Chaque perso enregistré a un dossier `persos/<nom>/` :

- `profil.md` : lien, référence, priorités, budget, règles du build, cible.
- `etat.md` : la dernière analyse, remplacée à chaque passage. L'historique est dans git.

Tout ce qui est propre à un build va dans son profil, jamais dans ce fichier.

## Choisir le perso

- **Nom ou lien d'un perso enregistré** : lire ses deux fichiers.
- **Sans argument** : prendre le perso enregistré s'il est seul, sinon demander lequel.
- **Lien inconnu** : faire l'étape 1, puis poser avec AskUserQuestion les questions que le lien ne tranche pas :
  1. À qui est le perso : au joueur, à enregistrer, ou à quelqu'un d'autre, sans rien écrire.
  2. Le guide ou le perso de référence. À défaut, un perso de même ascendance et même skill principal, mieux classé sur poe.ninja.
  3. Les priorités, dans l'ordre.
  4. Le budget par achat.

  Une question sautée prend la valeur par défaut. Priorités par défaut : résistances élémentaires au maximum, vitesse de déplacement, vie ou bouclier d'énergie, résistance chaos, dégâts du skill principal. Budget par défaut : non précisé.

  Déduire ensuite les règles du build des keystones, des skills et de l'ascendance : conversions de défense, tags du skill principal, affixes morts. Pour un perso à enregistrer, écrire `profil.md` avec les sections Priorités, Règles du build, Cible et Repères.

## Étapes

1. **Lire le perso** et sa référence, soi-même, sans rien demander au joueur :

```bash
node navigateur.js <lien du perso> <lien de la référence>
```

   Le script ouvre Chrome ou Edge dans un profil séparé, lit chaque page et referme. Il attend 90 secondes : si la page affiche une vérification, demander au joueur de la valider dans la fenêtre, ne pas la contourner. Sortie longue : l'écrire dans le dossier temporaire de la session. Fini quand chaque emplacement a un objet ou est noté vide, et que les passifs sont lus. En dernier recours, demander au joueur de coller le code Path of Building.
2. **Comparer à `etat.md`**, s'il existe. Fini quand chaque objet changé et chaque écart de stat est relevé.
3. **Vérifier la fraîcheur.** Si la commande répond `A METTRE A JOUR`, relancer sans l'option, puis lancer les tests. Relire le guide s'il a changé depuis la date du profil.

```bash
node donnees.js --verifier
```

4. **Noter chaque emplacement en pourcentage.** Moyenne des affixes, chacun valant son jet divisé par son palier max, et 0 s'il est mort ou libre. Diviseur : 6 pour un rare, 4 pour un joyau rare, 2 pour un charme ou une flasque. Un unique se juge par son utilité, sans note. Fini quand les sets d'armes utilisés, joyaux, charmes et flasques ont aussi leur note. Les paliers, les libellés de trade et les runes possibles d'une base :

```bash
node affixes.js "Champion Helm"
```

5. **Diagnostiquer les runes et l'enchantement d'amulette.** Pour chaque châsse, comparer la rune à la liste de la même commande. Une rune de résistance est un défaut quand un autre élément a du surplus gaspillé. Fini quand chaque châsse est jugée.
6. **Diagnostiquer les passifs.** Le deuxième argument est facultatif. Contrôler aussi les points d'ascendance manquants sur 8, les attributs sous leur prérequis (`Str`, `Dex`, `Int` contre `ReqStr`, `ReqDex`, `ReqInt`) et les joyaux. Fini quand chaque écart est classé : à corriger, à prendre aux prochains niveaux, ou choix valable.

```bash
node passifs.js <tree.nodes du joueur> <tree.nodes de la référence>
```

7. **Choisir trois achats**, dans l'ordre où les faire : les emplacements qui servent le mieux les priorités du profil par rapport à leur coût probable et au budget. Chaque achat suppose les précédents faits, au minimum de leurs seuils. Calculer les seuils à partir des pertes réelles : après l'échange, résistances élémentaires, Force, Dextérité, Intelligence et Esprit restent au-dessus de leurs minimums. Fini quand chaque seuil est justifié par une perte ou par un gain chiffré. Pour comparer les bases d'un type, par attributs :

```bash
node affixes.js --bases "Body Armour" str dex
```

8. **Enregistrer**, sauf pour le perso de quelqu'un d'autre. Remplacer `etat.md` : stats, objets avec leur note, achats conseillés, défauts de runes et de passifs. Modifier la cible du profil seulement si une source ou un calcul le justifie. Commit et push.

## Règles de calcul

- Un rare a 3 préfixes et 3 suffixes. Un objet conseillé utilise uniquement des affixes présents pour sa base.
- Après la campagne, l'équipement et les passifs doivent apporter 130 par résistance élémentaire : 75 + 60 de pénalité, moins 5 de quête. Le chaos n'a pas de pénalité : 75.
- Valeurs affichées en boutique, à 20 % de qualité :

```text
DPS physique = (min + max) / 2 * (1 + somme des % physiques) * 1.20 * attaques par seconde
armure, évasion ou bouclier = (base + fixe) * (1 + somme des %) * 1.20
```

- Aucun moteur de simulation ici : présenter les gains comme calculés à la main, et les DPS et EHP de poe.ninja comme mesurés.

## Réponse

Aucun tableau. Trois achats, du plus urgent au moins urgent, chacun sous cette forme :

```text
**1. Change ton <emplacement>** (<objet actuel>) pour un <base>
Vise : <stat> <minimum>+, <stat> <minimum>+, <stat> <minimum>+, <stat> <minimum>+
Gain : <deux ou trois stats, avant → après>
```

Quatre stats au plus, de la plus à la moins importante, avec le minimum seul. Une stat secondaire du profil va en « Idéalement » quand un affixe est libre : c'est le premier filtre à relâcher. Pour une armure ou une arme, la défense totale ou le DPS total compte comme une stat. Ajouter une ligne « Attention » seulement si l'échange casse une résistance ou un prérequis.

Sous chaque achat, donner de quoi remplir la recherche du site de trade : la base, puis chaque stat, chacune seule dans son bloc de code pour être copiée d'un clic, avec le minimum à saisir écrit juste au-dessus. Pour une armure, dire la catégorie et le minimum du filtre d'équipement à la place de la base.

Prendre le libellé exact, après `=>` dans `affixes.js`. Un affixe « reduced » se cherche en « increased » avec une valeur négative. Pour la vie, les attributs et les résistances, préférer les totaux du site, qui comptent aussi l'implicite, à ajouter au minimum :

```bash
node affixes.js --totaux
```

Ensuite, une ligne par correction :

- **Runes** : la rune à mettre, l'emplacement, le gain.
- **Passifs** : le nœud à prendre ou la correction à faire.

Les notes, les pertes et les calculs restent dans `etat.md`, pas dans la réponse.
