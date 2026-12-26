---
name: poe-build
description: Analyse un perso PoE2 depuis son lien poe.ninja avec Path of Building. Conseille dans l'ordre passifs, gemmes, bonus et quêtes manqués, prochain achat avec ses filtres de trade, améliorations du stuff actuel et farm. Marche pour toutes les classes.
disable-model-invocation: true
argument-hint: "[plafond par achat en Divine Orbs] [nom du perso ou lien poe.ninja]"
---

# Analyser un perso

Chaque perso enregistré a un dossier `persos/<nom>/` :

- `profil.md` : ce qui dure. Liens, priorités, règles du build, conditions simulées, choix imposés, objectifs en cours, avancement, farm, cible.
- `etat.md` : la dernière analyse seulement, réécrite en entier à chaque passage. L'historique est dans git.
- `<nom>.xml` et `<nom>.json` : le build lu à la dernière analyse, pour la comparaison suivante.

Tout ce qui est propre à un build va dans son profil, jamais dans ce fichier.

## Choisir le perso

Les arguments sont un plafond par achat en Divine Orbs, facultatif, puis le perso. `/poe-build 5 MyCharacter` : 5 Divine Orbs au plus par achat. Sans plafond, classer par gain et le dire.

- **Nom ou lien d'un perso enregistré** : lire `profil.md` et `etat.md`.
- **Sans argument** : prendre le perso enregistré s'il est seul, sinon demander lequel.
- **Lien inconnu** : suivre [NOUVEAU-PERSO.md](NOUVEAU-PERSO.md).

## Simuler

Path of Building est la source de tous les gains annoncés. `simuler.js` part du build lu, applique des changements et donne les stats avant et après, avec les alertes de prérequis, de résistance et d'esprit :

```bash
node simuler.js <perso.xml> <demande.json>
```

**Tout recalculer à chaque lancement**, avec le profil tel qu'il est maintenant, même si le perso n'a pas bougé : un choix imposé, une condition ou une priorité modifiés changent les gains, le classement et la cascade. Les chiffres de `etat.md` servent seulement à comparer. Si le joueur modifie le profil en cours d'analyse, resimuler ce qui en dépend avant de répondre. Fini quand chaque gain annoncé ou enregistré vient d'une simulation faite depuis la dernière modification du profil.

Chaque variante repart du build de départ. Mettre toutes les variantes d'une étape dans une seule demande, et lancer les demandes indépendantes en parallèle :

```json
{
  "principal": "Charged Slash",
  "set": 1,
  "config": { "conditionLeeching": true, "conditionEnemyShocked": true },
  "variantes": [
    { "nom": "épée", "changements": [{ "emplacement": "Weapon 2", "objet": "Rarity: RARE\nEssai\nHoly Longsword\nQuality: 20\nSockets: S S\nRune: Greater Iron Rune\nRune: Greater Iron Rune\nImplicits: 0\n150% increased Physical Damage\n20% increased Attack Speed" }] },
    { "nom": "runes", "changements": [{ "emplacement": "Gloves", "runes": ["Perfect Body Rune"] }] },
    { "nom": "enchantement", "changements": [{ "emplacement": "Amulet", "enchantement": "Frazzled" }] },
    { "nom": "gemmes", "changements": [{ "skill": "Charged Slash", "retirer": ["Rage III"], "ajouter": ["Rapid Attacks II"], "niveau": 20, "qualite": 20, "sets": [1] }] },
    { "nom": "passifs", "changements": [{ "passifs": { "set": 0, "retirer": [58827], "ajouter": [27950], "attributs": { "14340": "Strength" } } }] }
  ],
  "passifs": { "set": 0, "points": 4 }
}
```

- `principal` et `set` : le skill mesuré et le set d'armes actif. À donner pour juger un skill secondaire.
- `config` : les conditions de combat, prises dans le profil. Un nom inconnu renvoie les noms proches. `config` marche aussi comme changement d'une variante, avec `niveauPerso` et `vide` pour retirer un objet.
- `ajouter` un passif prend aussi son chemin, `retirer` enlève aussi sa suite.
- `passifs` à la racine classe les notables à portée et les passifs les moins utiles. `set` vaut 0 pour les points communs, 1 à 3 pour les points d'un set.
- Un objet s'écrit avec ses implicites d'abord, leur nombre dans `Implicits`, puis ses affixes sans fourchette.

**Un gain nul veut dire « non mesuré », pas « inutile »** : rage déjà au maximum, zone, durée, étourdissement, effet déclenché. Chercher la condition à activer. S'il n'y en a pas, juger sur le texte et l'écrire.

## Étapes

1. **Mettre l'avancement à jour.** Poser une seule question AskUserQuestion, à cocher, avec les points de la section Avancement du profil encore `inconnu` ou `à faire`, les plus utiles d'abord : quatre options au plus par question, quatre questions au plus, dans un seul appel. Écrire les réponses dans le profil. Un point non coché passe à `à faire`. Rien à demander quand tout est fait.

2. **Lire le perso**, soi-même, dans le dossier temporaire de la session :

```bash
node navigateur.js <dossier> <lien du perso>
```

   Le script ouvre Chrome ou Edge dans une fenêtre réduite dans la barre des tâches, avec un profil séparé, attend 90 secondes et la ferme. Si la page affiche une vérification, relancer en demandant au joueur d'ouvrir la fenêtre et de la valider. Ne jamais contourner la vérification. Fini quand le DPS et l'EHP simulés sans changement sont à moins de 2 % de ceux de poe.ninja. Sinon, le dire dans la réponse.

3. **Comparer** le nouveau JSON à celui du profil, et les conseils de `etat.md` à ce qui a été fait. Fini quand chaque objet, gemme, passif et stat changé est relevé.

4. **Vérifier la fraîcheur.** Sur `A METTRE A JOUR`, relancer sans l'option puis lancer les tests : Path of Building suit la même version.

```bash
node donnees.js --verifier
```

5. **Chercher sur le web**, à chaque lancement, sans ouvrir de fenêtre : WebSearch, puis `curl` pour lire une page. Trois sujets : les objectifs et quêtes restants du profil, les guides récents du même build, le farm du moment. Préférer Maxroll et les notes de patch. Un site qui vend de la monnaie ou des boosts ne compte que si une autre source confirme. Écarter ce qui date d'avant le patch actuel. Donner les liens utilisés dans la réponse.

6. **Lire les builds proches**, choisis à chaque analyse : niveau voisin, meilleurs en DPS et en EHP. Puis les lire avec `navigateur.js`.

```bash
node proches.js <recherche poe.ninja du profil> <niveau> <DPS> <EHP>
```

   Ils servent à trouver des idées, à simuler ensuite sur le perso. Écarter ce que le plafond ou les choix imposés excluent. Fini quand chaque écart de gemme, de rune, de base et de notable a été simulé ou écarté. Sans résultat, continuer sans.

7. **Passifs.** Classer les points communs, puis chaque set avec le skill qu'il sert. Contrôler les points libres : l'ascendance va à 8, et les sets doivent avoir le même nombre de points. Fini quand chaque point libre a un nœud, et que les deux ou trois prochains niveaux sont planifiés. Noms et textes des nœuds, écarts avec un build proche :

```bash
node passifs.js <tree.nodes du joueur> [tree.nodes de la référence]
```

8. **Gemmes et rotation.** Pour chaque skill : bon set d'armes, supports, niveau, qualité, esprit libre. Retirer chaque support du skill principal un par un, puis simuler des remplaçants à la place du plus faible. Déduire ensuite l'ordre des skills en combat, des gemmes et de leurs textes. Fini quand chaque skill est jugé et a un rôle, ou est signalé comme inutile.

9. **Bonus et quêtes manqués.** Les récompenses de campagne sont des nœuds de l'arbre : comparer `tree.nodes` aux nœuds de `donnees/passifs.json`. Un bonus à choix a un nom sans texte, par exemple `Karui Lesson`, `Clan Relics` ou `Goddess of Justice` : le choix est dans `VariantOverride` du XML. Les `Boon` viennent des Remnants d'Expedition à dix runes. Compléter avec l'avancement du profil. Fini quand les trois prochains sont choisis, bonus permanents du perso d'abord, puis dans l'ordre de l'avancement.

10. **Équipement.** Pour chaque emplacement, simuler un remplaçant réaliste : quatre à cinq bons affixes, sous leur palier max. Fini quand chaque emplacement, joyaux et sets secondaires compris, a son gain. Paliers, libellés de trade et runes d'une base, puis bases d'un type par attributs :

```bash
node affixes.js "Champion Helm"
node affixes.js --bases "Body Armour" str dex
```

   Choisir trois achats, dans l'ordre où les faire : le meilleur gain sur les priorités du profil, par rapport à la difficulté probable à trouver l'objet et au plafond. Les simuler en cascade, chacun avec les précédents faits et seulement aux minimums annoncés. Fini quand la cascade ne déclenche aucune alerte et garde les seuils du profil. Une alerte se corrige en relevant un minimum ou se signale dans la réponse. `simuler.js` ne compte pas la rareté : l'additionner à la main.

11. **Stuff actuel**, sans changer d'objet. Fini quand chaque point est jugé sur chaque objet :

- qualité sous 20 %, charmes et flasques compris
- châsses : simuler les meilleures runes de la liste de la base. Une rune de résistance est un défaut quand le surplus la couvre
- enchantement de l'amulette : simuler trois à cinq notables
- catalyseurs sur anneaux et amulette : ligne `Quality (Life Modifiers): +20%` dans l'objet simulé
- affixe libre : compter les `{prefix}` et `{suffix}` du XML, pas les `None`, faux quand l'objet a un affixe spécial
- objet `Corrupted` : rien n'est modifiable

12. **Prix** des runes, gemmes, catalyseurs et uniques conseillés, jamais ceux des rares. La catégorie est la fin de l'adresse sur poe.ninja : `runes`, `soul-cores`, `idols`, `breach-catalyst`, `uncut-gems`, `lineage-support-gems`, `liquid-emotions`, `currency`, `unique-weapons`, `unique-armours`, `unique-accessories`, `unique-charms`, `unique-jewels` :

```bash
node prix.js <ligue> "soul-cores=Soul Core of Topotante" "unique-weapons=Skysliver"
```

13. **Farm.** Une activité principale et une de rechange, selon le but et l'avancement du profil, avec ce que le perso supporte. Fini quand chacune a son réglage de carte et une source récente.

14. **Enregistrer**, sauf pour le perso de quelqu'un d'autre : copier le XML et le JSON, réécrire `etat.md`, et déplacer dans le profil ce qui dure. Modifier la cible seulement avec une simulation. Lancer les tests, commit et push.

`etat.md` contient, dans cet ordre : stats, changements, passifs, gemmes et rotation, bonus et quêtes, achats avec leur cascade, stuff actuel, farm, objets, non vérifié.

## Règles

- Un rare a 3 préfixes et 3 suffixes. Un objet conseillé utilise uniquement des affixes présents pour sa base.
- Le filtre de trade du DPS ou de la défense se calcule à 20 % de qualité, sans les runes :

```text
DPS physique = (min + max) / 2 * (1 + somme des % physiques) * 1.20 * attaques par seconde
armure, évasion ou bouclier = (base + fixe) * (1 + somme des %) * 1.20
```

- Les prix des rares ne sont pas lus : ne pas en annoncer. Le plafond se saisit dans le filtre de prix du site de trade.
- Un choix imposé du profil ne se rediscute pas et n'est pas simulé autrement.
- La corruption ne se conseille que sur un exemplaire en double, jamais sur la gemme ou l'objet porté.
- Un objectif en cours du profil se rappelle en une ligne, sans être reproposé comme une nouveauté.

## Réponse

Aucun tableau. Six sections, toujours dans cet ordre, une ligne par conseil avec son gain, les gratuits d'abord. Une section sans conseil tient en une ligne : « Rien à changer ».

1. **Passifs** : le nœud à prendre ou à retirer, et le set.
2. **Gemmes** : le support, le niveau ou le réglage à changer. La rotation en une à trois lignes, seulement si elle change.
3. **Bonus et quêtes** : les trois prochains, avec leur récompense et l'endroit.
4. **Équipement** : un achat détaillé, puis les deux suivants en une ligne chacun.
5. **Stuff actuel** : qualité, runes, enchantement, catalyseurs, affixes libres, avec le prix quand il est lu.
6. **Farm** : l'activité principale avec son réglage, puis celle de rechange.

L'achat détaillé a cette forme :

```text
**Change ton <emplacement>** (<objet actuel>) pour un <base>
Vise : <stat> <minimum>+, <stat> <minimum>+, <stat> <minimum>+, <stat> <minimum>+
Gain : <deux ou trois stats, avant → après>
Prix maximum : <plafond> Divine Orbs. Si rien ne sort, relâche dans l'ordre : <stat>, <stat>
```

Quatre stats au plus, de la plus à la moins importante, avec le minimum seul. Une stat secondaire va en « Idéalement » quand un affixe est libre : c'est le premier filtre à relâcher. Pour une armure ou une arme, la défense totale ou le DPS total compte comme une stat. Ajouter une ligne « Attention » seulement si l'échange casse une résistance ou un prérequis.

Sous l'achat détaillé, donner de quoi remplir la recherche du site de trade : la base, puis chaque stat, chacune seule dans son bloc de code pour être copiée d'un clic, avec le minimum à saisir écrit juste au-dessus. Pour une armure ou une arme, dire la catégorie et le minimum du filtre d'équipement.

Prendre le libellé exact, après `=>` dans `affixes.js`. Un affixe « reduced » se cherche en « increased » avec une valeur négative. Pour la vie, les attributs et les résistances, préférer les totaux du site, qui comptent aussi l'implicite, à ajouter au minimum :

```bash
node affixes.js --totaux
```

Terminer par ce qui n'est pas mesuré, s'il change une décision. Le reste va dans `etat.md`.
