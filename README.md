# L’année en cases

Préparez vos congés, repérez les ponts et comparez les vacances scolaires sur une seule feuille. Chaque jour est une case à colorer. Vous pouvez ensuite imprimer le calendrier, le télécharger ou envoyer une copie modifiable.

**[Ouvrir L’année en cases](https://g-cyrille.github.io/annee-en-cases/)** · Gratuit, sans compte ni installation.

[![Exemple de calendrier 2027 avec les vacances de la zone B, un séjour en août et des anniversaires](images/calendrier-2027.png)](https://g-cyrille.github.io/annee-en-cases/)

## Utiliser le calendrier

1. **Choisissez la période.** Réglez l’année, le premier mois et la durée (3, 6 ou 12 mois). Pour une année scolaire, commencez en septembre et choisissez 12 mois.
2. **Affichez vos repères.** Dans **Jours à colorer**, activez les jours fériés, les ponts possibles et une ou plusieurs zones scolaires. Vérifiez l’option **Avec l’Alsace-Moselle**, active par défaut. Le bouton **(i)** d’une ligne explique ce qu’elle contient et liste ses dates, par exemple les académies et les vacances de la zone A.
3. **Ajoutez vos dates.** Touchez une case ou faites glisser la souris sur plusieurs jours. Donnez un nom à la sélection et validez avec **Ajouter**. Pour un anniversaire, cochez **Chaque année**. Pour un week-end sur deux, utilisez **+ Répétition**.
4. **Personnalisez la feuille.** Sélectionnez une pastille de couleur pour changer le fond ou ajouter des hachures, une bande ou un rond. Dans **Thème**, choisissez les couleurs, la séparation des cases (**Quadrillage**, **Séparées** ou **Sans lignes**) et les informations à afficher.

### Trouver les ponts

Activez **Ponts possibles**, puis réglez **Jours à poser, au plus** de 1 à 4. Avec 1, seuls les jours isolés entre deux repos sont marqués. Avec 2, les deux côtés du mercredi 14 juillet 2027 s’ajoutent. Le bouton **(i)** indique combien de jours d’affilée donne chaque pont.

### Choisir ou créer un thème

**+ Plus de thèmes** ouvre 105 thèmes : inspirations de 2026, drapeaux des fiertés, pays et régions, ambiances. La feuille change dès que vous en touchez un. Un bandeau aux couleurs du thème souligne chaque mois. Décochez **Bandeau des mois** pour le retirer.

Pour créer le vôtre, partez du thème affiché avec **+ Créer le mien à partir de…**, puis modifiez son nom, ses couleurs, le papier et le texte. Il rejoint **Mes thèmes** sur votre appareil. Un papier sombre consomme beaucoup d’encre à l’impression.

### Compter ses congés

Choisissez **+ Congés**, indiquez votre solde de départ et vos jours travaillés, puis sélectionnez vos dates sur la feuille. Dans **Ranger avec**, vérifiez que le groupe **Congés** est sélectionné. Le compteur déduit uniquement les jours travaillés hors jours fériés, sur la période affichée.

Par exemple, l’Ascension tombe le jeudi 6 mai 2027. Si vous travaillez du lundi au vendredi, sélectionnez du 6 au 9 mai dans **Congés**. Le compteur déduit **1 jour** pour **4 jours de repos**.

### Importer un agenda

Exportez votre agenda au format `.ics` depuis Apple, Outlook ou Google Agenda. Vous pouvez aussi utiliser directement l’archive `.zip` de Google Agenda.

Dans **Importer mon agenda**, choisissez le fichier, sélectionnez les agendas à afficher et vérifiez l’option **Avec les rendez-vous** avant de cliquer sur **Importer**. Pour actualiser les événements, utilisez **Mettre à jour** avec un nouvel export.

### Imprimer ou partager

| Besoin | Action |
| --- | --- |
| Imprimer sur une feuille | Choisissez la disposition, le format et l’orientation, puis **Imprimer** ou **Télécharger le PDF**. |
| Créer un poster | Dans le menu des formats, choisissez 2, 4 ou 8 feuilles A4. Imprimez à **100 %** et assemblez les feuilles en suivant les traits de coupe. |
| Envoyer un aperçu | Utilisez **Image PNG** pour partager la feuille telle qu’elle apparaît. |
| Envoyer une copie modifiable | Utilisez **Copier le lien**. Chaque personne modifie sa propre copie. Les changements ultérieurs restent indépendants. |

## Confidentialité

> [!IMPORTANT]
> **Toute personne qui reçoit le lien peut lire les données qu’il contient.** Masquer un groupe ou décocher **Noms dans les cases** ne retire pas ces informations du lien. Pour ne montrer que la feuille visible, vérifiez l’aperçu et envoyez une image PNG.

- **Sur votre appareil.** Le navigateur enregistre le calendrier dans son stockage local. Il lit les fichiers importés et produit les PDF et les images sur place. L’application n’envoie ni vos fichiers ni vos événements à un serveur.
- **Dans le lien.** Le lien contient les réglages, les noms et les dates, y compris ceux des autres années. Si la feuille utilise un thème personnel, il en fait partie, avec son nom. Ces informations sont encodées après le signe `#`. Le navigateur ne transmet pas cette partie de l’adresse à l’hébergeur de la page. Ces données ne sont pas chiffrées. Si vous collez le lien dans une messagerie, celle-ci reçoit l’adresse complète.
- **Agendas importés.** Le lien les exclut par défaut. Après **Copier le lien**, choisissez **Les inclure** uniquement si vous souhaitez aussi communiquer leurs événements.
- **Sur un appareil partagé.** Le prochain utilisateur du même profil de navigateur peut retrouver le calendrier. Dans **Thème**, **Tout remettre à zéro** rétablit la feuille de départ. Vos thèmes personnels restent dans **Mes thèmes** et les liens déjà envoyés restent valables.

## Installation locale

La [version en ligne](https://g-cyrille.github.io/annee-en-cases/) fonctionne directement dans un navigateur récent. Pour utiliser une copie locale, installez Git et Python 3, puis exécutez ces commandes dans un terminal.

```sh
git clone https://github.com/G-Cyrille/annee-en-cases.git
cd annee-en-cases
python3 -m http.server 8000 --bind 127.0.0.1 --directory docs
```

Ouvrez [http://127.0.0.1:8000/](http://127.0.0.1:8000/) et gardez le terminal ouvert. Pour arrêter le serveur, utilisez **Ctrl+C**. Sous Windows, vous pouvez remplacer `python3` par `py`.

Le dossier [`docs/`](docs/) contient le site complet, polices et bibliothèque PDF comprises. Vous pouvez aussi le publier tel quel sur un hébergement statique HTTPS. Aucune compilation n’est nécessaire.

## Limites et pistes d’évolution

- **Vacances scolaires.** Les dates intégrées couvrent les zones A, B et C de l’été 2025 à l’été 2028. Elles sont mises à jour manuellement à partir du [calendrier du ministère de l’Éducation nationale](https://data.education.gouv.fr/explore/dataset/fr-en-calendrier-scolaire/).
- **Agendas.** L’import conserve jusqu’à 3 000 événements par agenda, en priorité ceux de la période affichée. Certaines répétitions complexes se limitent à leur première occurrence. Il n’y a pas de synchronisation automatique.
- **Sauvegarde.** Le navigateur conserve un seul calendrier actif, ainsi que vos thèmes personnels. Effacer les données du site peut les supprimer. Ouvrir un lien reçu remplace le calendrier actif. Le bouton **Revenir au mien** permet de le restaurer juste après l’ouverture. Certaines messageries tronquent les liens très longs.

Parmi les évolutions envisagées figurent l’enregistrement de plusieurs calendriers sur un même appareil et l’export des dates saisies au format `.ics`.

## Demander des évolutions

[Consultez les issues existantes](https://github.com/G-Cyrille/annee-en-cases/issues) pour compléter une demande ou [ouvrez une nouvelle issue](https://github.com/G-Cyrille/annee-en-cases/issues/new). Décrivez ce que vous cherchez à faire, ce qui vous bloque et le résultat souhaité.

> Exemple de demande — « Je prépare un calendrier familial et un autre pour mon association. J’aimerais pouvoir passer de l’un à l’autre sans devoir conserver deux liens. »

Un compte GitHub est nécessaire pour publier une issue. Les échanges sont publics. Utilisez des exemples fictifs et évitez d’y joindre vos fichiers d’agenda ou un lien vers votre calendrier personnel.

Pour contribuer au code, consultez le [guide de développement](DEVELOPPEMENT.md).

## Licence et crédits

Le code et la documentation de **L’année en cases** sont sous [licence MIT](LICENSE). Vous pouvez les utiliser, les modifier et les redistribuer, y compris à des fins commerciales. Conservez la mention de copyright et le texte de la licence dans toute copie ou partie substantielle du logiciel. Le dossier du site contient une [copie de la licence](docs/LICENSE.txt).

Les ressources suivantes conservent leurs propres conditions de réutilisation.

| Ressource | Licence et attribution |
| --- | --- |
| [jsPDF 4.2.1](docs/vendor/jspdf.umd.min.js) | MIT. Les mentions des composants intégrés figurent dans le fichier. |
| Polices Radio Canada | [SIL Open Font License 1.1](docs/fonts/OFL.txt) |
| Drapeaux issus de [flag-icons 7.5.0](https://github.com/lipis/flag-icons) | [MIT, Panayiotis Lipiridis](docs/drapeaux/LICENCE-flag-icons.txt) |
| [Calendrier scolaire](https://www.data.gouv.fr/datasets/le-calendrier-scolaire) | Licence Ouverte 2.0 (Etalab). Données du ministère de l’Éducation nationale relevées le 31 décembre 2026. |
