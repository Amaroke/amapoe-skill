---
name: poe-build
description: Analyse mon perso PoE2, donne le prochain achat avec ses filtres de boutique et corrige runes et passifs.
disable-model-invocation: true
argument-hint: "[lien poe.ninja du perso]"
---

Sans argument, le perso est MyCharacter. Son lien, ses références et son BIS sont dans `data/MyCharacter/bis.md`. Un autre perso a son propre dossier `data/<nom>/`, avec les mêmes sections.

## Étapes

1. **Lire le perso.** Ouvrir le lien dans le navigateur intégré, attendre 5 secondes, exécuter `extract.js` avec `javascript_tool`. Faire de même avec le perso de l'auteur du guide, noté dans `bis.md`. Fini quand chaque emplacement a un objet ou est noté vide, et que les deux listes de passifs sont lues. Si le code est introuvable, demander au joueur de le coller.
2. **Comparer au dernier instantané** de `snapshots/`. Fini quand chaque objet changé et chaque écart de stat est relevé.
3. **Vérifier la fraîcheur.** Si la version de PoB2 en tête de `affixes.md` n'est plus la dernière, mettre à jour `affixes.md`, `runes.md` et `arbre.json` (identifiant vers nom, type et stats, tiré de `src/TreeData/<version>/tree.json`). Si le guide a changé depuis la date notée dans `bis.md`, le relire.
4. **Noter chaque emplacement en pourcentage.** Moyenne des affixes, chacun valant son jet divisé par son palier max de `affixes.md`, et 0 s'il est mort ou libre. Diviseur : 6 pour un rare, 4 pour un joyau rare, 2 pour un charme ou une flasque. Fini quand sets d'armes 2 et 3, joyaux, charmes et flasques ont aussi leur note.
5. **Diagnostiquer les runes et l'enchantement d'amulette.** Pour chaque châsse, comparer la rune à `runes.md`. Une rune de résistance est un défaut quand un autre élément a du surplus gaspillé. Fini quand chaque châsse est jugée.
6. **Diagnostiquer les passifs.** Exécuter la commande ci-dessous. Contrôler aussi les points d'ascendance manquants sur 8, les attributs sous leur prérequis (`Str`, `Dex`, `Int` contre `ReqStr`, `ReqDex`, `ReqInt`) et les joyaux. Fini quand chaque écart avec la référence est classé : à corriger, à prendre aux prochains niveaux, ou choix valable.

```bash
node passifs.js <tree.nodes du joueur> <tree.nodes de l'auteur>
```

7. **Choisir trois achats**, dans l'ordre où les faire : les emplacements qui servent le mieux les priorités du joueur par rapport à leur coût probable. Chaque achat suppose les précédents faits, au minimum de leurs seuils. Calculer les seuils à partir des pertes réelles : après l'échange, résistances élémentaires, Force, Dextérité, Intelligence et Esprit restent au-dessus de leurs minimums. Fini quand chaque seuil est justifié par une perte ou par un gain chiffré.
8. **Mettre à jour les fichiers.** Écrire `snapshots/<date>.md` avec les notes, les trois achats conseillés et les défauts de runes et de passifs. Modifier `bis.md` seulement si une source ou un calcul le justifie, avec une ligne dans l'historique.

## Règles de calcul

- Un rare a 3 préfixes et 3 suffixes. Un objet conseillé utilise uniquement des affixes présents pour son emplacement.
- Somme des résistances élémentaires de l'équipement : 130 par élément, soit 75 + 60 de pénalité, moins 5 de quête. Le chaos n'a pas de pénalité : 75.
- Iron Reflexes convertit l'évasion en armure : additionner armure et évasion pour comparer deux bases.
- Charged Slash est à la fois mêlée, frappe, zone et projectile : les passifs de projectile comptent.
- Valeurs affichées en boutique, à 20 % de qualité :

```text
DPS physique = (min + max) / 2 * (1 + somme des % physiques) * 1.20 * attaques par seconde
armure ou évasion = (base + fixe) * (1 + somme des %) * 1.20
```

- Aucun moteur de simulation ici : présenter les gains comme calculés à la main, et les DPS et EHP de poe.ninja comme mesurés.

## Réponse

Aucun tableau. Trois achats, du plus urgent au moins urgent, chacun sous cette forme :

```text
**1. Change ton <emplacement>** (<objet actuel>) pour un <base>
Vise : <stat> <minimum>+, <stat> <minimum>+, <stat> <minimum>+, <stat> <minimum>+
Gain : <deux ou trois stats, avant → après>
```

Quatre stats au plus, de la plus à la moins importante, avec le minimum seul, plus la rareté ou l'armure appliquée aux dégâts élémentaires en « Idéalement » quand un affixe est libre. Le filtre « Idéalement » est le premier à relâcher. Pour une armure ou une arme, l'armure totale ou le DPS total compte comme une stat. Ajouter une ligne « Attention » seulement si l'échange casse une résistance ou un prérequis.

Sous chaque achat, donner de quoi remplir la recherche du site de trade : la base, puis chaque stat, chacune seule dans son bloc de code pour être copiée d'un clic, avec le minimum à saisir écrit juste au-dessus. Pour une armure, dire la catégorie et le minimum d'armure du filtre d'équipement à la place de la base.

Libellés exacts du site, relevés le 2026-12-24. Pour une autre stat, relever le sien sur le site :

```text
+#% total to all Elemental Resistances
+#% total to Chaos Resistance
+#% total to Cold Resistance
+#% total to Lightning Resistance
+# total maximum Life
+# total to Dexterity
# to Level of all Melee Skills
#% increased Armour
#% of Armour also applies to Elemental Damage
#% increased Rarity of Items found
```

Les deux derniers sont déduits du texte des affixes, pas relevés sur le site.

Les totaux comptent l'implicite : l'ajouter au minimum.

Ensuite, une ligne par correction :

- **Runes** : la rune à mettre, l'emplacement, le gain.
- **Passifs** : le nœud à prendre ou la correction à faire.

Les notes, les pertes et les calculs restent dans l'instantané, pas dans la réponse.
