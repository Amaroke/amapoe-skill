# PoE2

Repo personnel de filtres de recherche et de skills pour Path of Exile 2. Le client du jeu est en anglais : garder les noms d'objets et de stats en anglais.

## Contenu

- `README.md` : recherches de coffre pour les waystones, 250 caractères au plus chacune.
- Skill `poe-build` : prochain achat, runes et passifs.
- Skill `favour` : quoi prendre dans les Favours d'un Ritual.
- Skill `poe-config` : applique à Kalandra les réglages et les recherches de ce repo. Le lancer après tout changement des recherches du README.

## Git

Repo non sensible : commit et push directement sur `main`, sans branche ni pull request. Cette règle remplace la règle globale sur les pull requests. Lancer les tests avant chaque push.

## Tests

```bash
node --test ".claude/skills/**/*.test.js"
```

## Captures

Une capture d'une grille d'objets PoE2 (omens, uniques), même envoyée sans texte : lancer le skill `favour`.
