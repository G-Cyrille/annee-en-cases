# L’année en cases

[Ouvrir le calendrier](https://g-cyrille.github.io/annee-en-cases/)

Visualisez votre année sur une feuille. Sélectionnez une date ou faites glisser la souris sur plusieurs jours pour les colorer. Ajoutez vos congés, les vacances scolaires ou un agenda, puis imprimez le calendrier ou exportez-le en PDF ou en PNG.

## Confidentialité

Le calendrier est enregistré dans votre navigateur. L’import des fichiers `.ics` et `.zip` et les exports se font sur votre appareil.

**Copier le lien** inclut les noms et les dates du calendrier. Toute personne qui reçoit le lien peut les lire. Les agendas importés sont exclus par défaut. Vous pouvez les ajouter avec « Les inclure ». Les données sont encodées après le signe `#`, dans la partie de l’adresse que le navigateur n’envoie pas au serveur.

## Utilisation locale

Le site est en HTML, CSS et JavaScript, sans compilation. Depuis la racine du dépôt, lancez `python3 -m http.server 8000 --bind 127.0.0.1 --directory docs`, puis ouvrez [le calendrier local](http://127.0.0.1:8000/).

## Fichiers

| fichier | rôle |
|---|---|
| `docs/dates.js` | fériés, ponts, vacances, répétitions, priorités, relecture d'un état non fiable |
| `docs/agenda.js` | lit un `.ics` ou le `.zip` de Google Agenda : fuseaux, répétitions, dates déplacées ou annulées |
| `docs/feuille.js` | compose la feuille en millimètres : quatre dispositions, légende, tailles de texte, découpe du poster |
| `docs/rendu.js` | dessine cette même feuille en SVG (aperçu, impression), PDF vectoriel et PNG 300 ppp |
| `docs/app.js` | interface |
| `scripts/fontes.py` | refait les fontes depuis Radio Canada variable (OFL) |

## À savoir

- **Vacances scolaires** : dates officielles copiées de `fr-en-calendrier-scolaire` (data.education.gouv.fr) le 31 décembre 2026, de l'été 2025 à l'été 2028. La rentrée 2028 n'est pas publiée. À compléter dans `SCHOOL` de `dates.js`.
- **Deux fonds le même jour** : l'ordre est dans `PRIORITY` (date, férié, période, répétition, fête, dimanche, samedi). Hachures, bandes et ronds se superposent au fond.
- **Trois zones** : chaque zone est une ligne. Quand plusieurs sont affichées, le nom dit laquelle (« Hiver zone C ») et les vacances communes ne sont nommées qu'une fois.
- **Congés** : un groupe `perso` qui a un `quota`. Le compte porte sur la période affichée et ne retient que les jours travaillés (`work`) non fériés. Pour une période de juin à mai, choisir « De juin ».
- **Agenda** : copie figée, de l'année précédente à l'année suivante, 3 000 événements au plus. Un anniversaire simple vaut pour toutes les années. Importer à nouveau le même agenda le met à jour en gardant son nom et sa couleur. Une règle rare (`BYWEEKNO`, `BYYEARDAY`, horaire) ne donne que sa première date. Pas d'abonnement par adresse : les agendas en ligne refusent la lecture depuis une autre page, il faudrait un serveur.
- **Poster** : 2, 4 ou 8 A4 avec 10 mm de bord et 6 mm de recouvrement. La feuille est composée à la taille une fois collée, sans échelle. Les traits de coupe et la consigne tombent dans les bords coupés ou recouverts.
- **Emoji et autres alphabets** : absents des polices, ils sont posés en image dans le PDF.
- **« Année et légende »** décoché : l'année et la légende quittent la feuille, et le calendrier prend toute la place. Un titre saisi reste, en plus petit.
- **jsPDF 4.2.1** est copié dans `docs/vendor`, chargé au premier PDF. Il n'applique pas les options OpenType : les chiffres tabulaires sont donc les chiffres par défaut des fontes.

## Tests

Les tests d’interface utilisent Node.js, Chromium, les outils de Poppler et `zip`.

```sh
bun install --frozen-lockfile
bunx playwright-core install chromium
bun test
bun run test:ui
```

Les captures et les exports de test sont dans `test/shots/`. La variable `APP_URL` permet de tester une version en ligne.
