# PoE2

Repo personnel de filtres de recherche et de skills pour Path of Exile 2. Le client du jeu est en anglais : garder les noms d'objets et de stats en anglais.

## Contenu

- `README.md` : recherches de coffre pour les waystones, 250 caractères au plus chacune.
- `filtres/` : copie du filtre d'objets généré par `poe-config`, à ne pas modifier à la main.
- Skill `poe-build` : prochains achats, runes, passifs et gemmes simulés avec Path of Building, pour tout perso PoE2 depuis son lien poe.ninja.
- Skill `poe-config` : applique à Kalandra les réglages et les recherches de ce repo, choisit les mods de waystone à jeter selon les défenses du perso, et génère le filtre d'objets Amaroke - Custom. Le lancer après tout changement des recherches du README.

## Git

Repo non sensible : commit et push directement sur `main`, sans branche ni pull request. Cette règle remplace la règle globale sur les pull requests. Lancer les tests avant chaque push.

## Tests

```bash
node --test ".claude/skills/**/*.test.js"
```
