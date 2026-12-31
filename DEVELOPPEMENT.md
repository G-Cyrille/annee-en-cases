# Développer L’année en cases

[Retour au guide d’utilisation](README.md) · [Lancer le site en local](README.md#installation-locale)

Le navigateur charge directement les modules JavaScript du dossier [`docs/`](docs/). GitHub Pages publie ce dossier depuis la branche `main`. Les outils ci-dessous servent aux tests et à la préparation des polices.

## Lancer les tests

Installez [Bun](https://bun.sh/), [Node.js](https://nodejs.org/), `zip` et les utilitaires Poppler (`pdfinfo`, `pdftotext`, `pdftoppm` et `pdfimages`). Depuis la racine du dépôt, exécutez les commandes suivantes.

```sh
bun install --frozen-lockfile
bunx playwright-core install chromium
bun test
bun run test:ui
```

- **`bun test`** vérifie les règles du calendrier, les thèmes et la lecture des agendas.
- **`bun run test:ui`** démarre un serveur local temporaire et lance les parcours Chromium sur ordinateur, tablette et téléphone. Les captures, agendas fictifs et exports sont écrits dans `test/shots/`, ignoré par Git.

Pour vérifier un déploiement, indiquez son URL complète, avec la barre oblique finale.

```sh
APP_URL=https://g-cyrille.github.io/annee-en-cases/ bun run test:ui
```

## Où intervenir

| Fichier | Responsabilité |
| --- | --- |
| [`docs/app.js`](docs/app.js) | Interface, stockage local, liens de partage et import des fichiers |
| [`docs/dates.js`](docs/dates.js) | Jours fériés, ponts, vacances, répétitions, calcul des congés, textes des (i) et validation des calendriers reçus |
| [`docs/themes.js`](docs/themes.js) | Catalogue des thèmes, couleurs déduites, bandeau des mois et validation des thèmes reçus |
| [`docs/drapeaux/`](docs/drapeaux/) | Vignettes des drapeaux |
| [`docs/agenda.js`](docs/agenda.js) | Lecture des fichiers iCalendar et ZIP, fuseaux horaires et exceptions aux répétitions |
| [`docs/feuille.js`](docs/feuille.js) | Composition en millimètres, légende et découpage des posters |
| [`docs/rendu.js`](docs/rendu.js) | Aperçu et impression en SVG, export PDF vectoriel et image PNG |
| [`docs/style.css`](docs/style.css) | Interface adaptative et styles d’impression |

## Points à vérifier lors d’une modification

### Calendrier et import

- Les dates de `SCHOOL` dans [`dates.js`](docs/dates.js) désignent le premier et le dernier jour sans classe inclus. Vérifiez les trois zones dans la [source officielle](https://data.education.gouv.fr/explore/dataset/fr-en-calendrier-scolaire/) et actualisez les dates de couverture dans l’interface et le README. Les vacances communes ne portent qu’un seul libellé.
- Si plusieurs couleurs de fond se superposent, `PRIORITY` détermine laquelle l’emporte. Les hachures, les bandes et les ronds se dessinent par-dessus.
- Le compteur de congés tient compte des jours travaillés et des jours fériés de la période affichée. Pour un exercice de juin à mai, choisissez juin comme premier mois et une durée de 12 mois.
- L’import couvre les années de la feuille, l’année précédente et l’année suivante. Un nouvel import de la même source remplace les événements en conservant le nom et la couleur. Les règles horaires, `BYWEEKNO` et `BYYEARDAY` se limitent à la première occurrence.

- Un pont compte de 1 à 4 jours ouvrés (`max`) entre deux repos. À partir de 5, chaque semaine ordinaire en serait un.

### Thèmes

- Pour ajouter un thème, complétez `GROUPS` dans [`themes.js`](docs/themes.js) : couleur des week-ends, couleur des jours fériés, autres couleurs et bandeau des mois. `complete` en déduit les douze couleurs de la feuille. Les tests vérifient qu’elles restent faciles à distinguer.
- Donnez des noms neutres aux thèmes inspirés d’une œuvre ou d’un jeu, identifiant compris. N’ajoutez ni marque, ni logo, ni image.
- Les drapeaux des pays viennent de [flag-icons 7.5.0](https://github.com/lipis/flag-icons) (MIT). Conservez leur [licence](docs/drapeaux/LICENCE-flag-icons.txt). Ceux de l’Espagne, des régions et des fiertés sont dessinés pour ce projet.
- En mode **Sans lignes**, les cases colorées voisines se chevauchent légèrement pour éviter un fil clair entre elles. Vérifiez l’aperçu, le PDF et le PNG.

### Données et partage

La fonction `clean` valide les données du stockage local et celles des liens reçus, `cleanTheme` celles des thèmes personnels. Le thème personnel affiché voyage en entier dans le lien. En cas de changement du format, vérifiez la lecture des anciennes données et l’exclusion des agendas importés lors d’un partage par défaut. Utilisez uniquement des données fictives dans les tests, les captures et les rapports de bugs.

### Impression et polices

- L’aperçu et les exports utilisent la même composition. Désactiver **Année et légende** agrandit la grille et conserve un éventuel titre personnalisé.
- Les posters prévoient une marge de 10 mm et un recouvrement de 6 mm par feuille A4. Vérifiez le résultat à taille réelle.
- L’export PNG vise 300 ppp et réduit la résolution si le navigateur limite les dimensions de l’image.
- [jsPDF 4.2.1](docs/vendor/jspdf.umd.min.js) est chargé au premier export PDF. Les caractères absents des polices, notamment certains emoji, sont intégrés sous forme d’images.

Pour régénérer les polices à partir de la version variable de [Radio Canada](https://github.com/cbcrc/radiocanadafonts), installez [FontTools](https://fonttools.readthedocs.io/) et lancez [`scripts/fontes.py`](scripts/fontes.py) depuis la racine du dépôt.

```sh
python3 scripts/fontes.py 'RadioCanada[wdth,wght].ttf'
```

Le script intègre les chiffres tabulaires par défaut pour aligner les nombres dans le PDF. Conservez la [licence OFL](docs/fonts/OFL.txt) avec les polices.
