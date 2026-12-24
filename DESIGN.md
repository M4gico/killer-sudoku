# DESIGN.md — identité visuelle de Sudok

Ce document explique **pourquoi** le jeu ressemble à ce qu'il est : les inspirations, l'ambiance
recherchée, les choix retenus et ceux écartés. Les valeurs exactes vivent dans
[src/theme/tokens.ts](src/theme/tokens.ts) ; ce fichier en donne le sens.

## 1. L'intention

Sudok s'adresse aux **18-30 ans**. Le sudoku garde l'image d'un jeu de personnes âgées, celui de la page des
jeux du journal : l'app veut lui donner un **visage jeune**, pour qu'on y joue comme à n'importe quelle app
moderne. Chaque choix visuel, chaque texte et chaque fonctionnalité se juge aussi à cette aune.

Le but n'était pas de réorganiser l'interface, mais de lui donner une **signature propre**, comme
Nothing a la sienne alors que ses produits sont des objets numériques comme les autres : une police, des
arrondis, une couleur, une matière qu'on reconnaît sans voir le logo.

**Netro** est l'unique style de Sudok. Il se décline en clair et en sombre.

## 2. Les références de départ

| Référence | Ce qu'on en a gardé |
|---|---|
| **Nothing** (inspiration principale) | Monochrome, un seul rouge, chiffres en matrice / chasse fixe, objets « techniques » mais doux |
| Maillots **Gentle Mates** | Une identité forte avec très peu d'éléments, assumée jusque dans le détail |
| **Vêtements brodés** | L'idée de matière, de point visible : d'où la trame de points et les cages en pointillés |
| **Hollow Knight** | L'élégance dans la sobriété, le contraste fort clair / sombre |
| **Pétales de sakura** | La douceur des formes : coins arrondis, rien d'agressif malgré le noir et le rouge |

### Le moodboard

Six images ont fixé la direction finale :

- **Écouteur Nothing Ear (clip)** : objet blanc, transparence, un point rouge comme seul accent.
- **Horloges orange / rouges** : le rouge comme couleur de signal, sur des surfaces neutres.
- **Carte « Stack Sans » en matrice de points** : les chiffres comme motif graphique à part entière.
- **Touches de clavier (keycaps)** : des boutons qu'on a envie d'appuyer, francs, réguliers.
- **Clavier rouge** : une pièce unique très saturée au milieu du gris.
- **Collage « NUMBER SET »** : les chiffres traités en typographie d'affiche, grands et fixes.

## 3. Le questionnaire de style

Les réponses qui ont servi de cahier des charges :

- **Direction** : *Papier et encre* + *Instrument* (un objet de précision posé sur une matière douce).
- **Personnalité** : *Élégant* et *Simple*.
- **Signature** : *Texture ou matière*.
- **Nombre de couleurs** : 2 sur une échelle de 5, c'est-à-dire très peu.

## 4. Le cheminement (ce qui a été essayé)

1. **Trois pistes** : *Fil* (lignes cousues), *Points* (trame de points), *Encre* (papier et encre).
   → **Points** retenu, avec la demande de **plus d'arrondi**.
2. **Deux déclinaisons de Points** : *Galet* (gris froid, formes pleines) et *Pétale* (rose, plus doux).
   → **Galet** retenu, avec un rouge/rose **plus foncé et plus saturé**.
3. **Accent** : rouge signal (façon Nothing) plutôt qu'un rose. **Palette** : monochrome, avec le
   rouge en accentuation.
4. **Chiffres**, quatre polices testées : grotesque, matrice de points, carrée, chasse fixe.
   → **chasse fixe**.
5. **Touches**, deux rendus testés : plates et en relief. → **plates**.
6. **Case sélectionnée**, cinq rendus testés : *inversée*, *origine* (bleu), *retrait*,
   *viseur* (coins), *trame*. → **inversée**. Seule contrainte imposée : la sélection n'est **pas
   arrondie**, c'est un carré net.
7. Ces choix et la palette Galet ont donné naissance à **Netro**.

## 5. Le mood en quelques mots

**Instrument de précision, toucher doux.** Gris frais, noir d'encre, un point rouge.
Calme, net, technique, jamais froid. Le rouge est rare, donc il veut dire quelque chose.

## 6. Les principes

1. **Monochrome, accentué de rouge.** La base est faite de gris (légèrement chauds en clair, neutres en
   sombre), avec le rouge signal `#D71921` en accentuation. D'autres couleurs sont possibles.
2. **Le rouge signale.** Il marque : une erreur, le point du titre, le bouton « Jouer »
   du jour, les indices et le tutoriel (en teintes de rouge). Il ne décore pas.
3. **Les chiffres sont l'image.** Chiffres, chrono, sommes de cage et titres en **chasse fixe** : ils
   s'alignent comme sur un instrument de mesure.
4. **La matière est visible.** Trame de points en fond, cages en pointillés ronds : un rappel discret
   de la broderie et de la matrice de points.
5. **Doux dehors, net dedans.** Cartes, boutons et pilules très arrondis ; mais la grille, ses lignes et
   la case sélectionnée restent droites et précises.
6. **Plat.** Pas de relief, pas de dégradé, ombres à peine visibles (un liseré + un flou très léger).
7. **Inverser plutôt que colorer.** L'état fort (case sélectionnée, carte du jour, bouton principal) passe au noir plein
   avec le contenu en clair, au lieu d'ajouter une couleur.

## 7. Couleurs

Toutes les couleurs sont des clés de `Palette` dans [src/theme/tokens.ts](src/theme/tokens.ts) (`t.c.<clé>` dans les
composants).

| Rôle | Clé | Clair | Sombre |
|---|---|---|---|
| Fond de page | `bg` | `#eeeeeb` | `#0c0c0d` |
| Cartes | `panel` | `#fafaf8` | `#161617` |
| Encre (texte, lignes) | `ink` | `#121212` | `#f1f1f1` |
| Texte secondaire | `muted` | `#74746d` | `#8e8e89` |
| **Accent rouge** | `accent` | **`#d71921`** | **`#ee2a2f`** |
| Case | `cellbg` | `#ffffff` | `#131314` |
| Case sélectionnée | `sel` | `#121212` (noir) | `#f1f1f1` (blanc) |
| Chiffre saisi | `user` | `#121212` | `#ffffff` |
| Chiffre de départ, notes de case | `given` | `#55554f` | `#b9b9b4` |
| Erreur | `err` / `errBg` | `#d71921` / `#fbdad8` | `#ff4a4a` / `#3d1614` |
| Indice, tutoriel | `hint` / `hintStrong` | `#fbe4e4` / `#f4b4b6` | `#361b1d` / `#6a2428` |
| Fenêtre d'information | `info` | `#1f55e0` | `#3568f5` |
| Fenêtre d'avertissement | `warn` | `#f5b700` | `#ffc61a` |

En sombre, le rouge est un peu plus clair (`#ee2a2f`) pour garder le même éclat sur le noir.
Les indices utilisent des roses issus du rouge.

## 8. Typographie

- **Sudok Mono** reprend Cascadia Mono pour les chiffres, le chrono, les sommes et les titres.
- **Sudok Sans** associe les lettres d'Inter aux dix chiffres de Cascadia Mono. Le zéro conserve
  son point central, même dans une phrase ou un champ de saisie.
- **Petits titres de carte** (CLASSEMENT, etc.) : chasse fixe, espacement `.12em`.
- **Titre du jeu** : capitales, espacement `.14em`, suivi d'un **point rouge** de 8 px (le clin d'œil
  Nothing).
- Les notes utilisent la graisse 400, les chiffres donnés 400, les chiffres saisis 500,
  les sommes et les touches 600, le chrono 700. Les chiffres font 70 % de la case et y sont centrés.

Android, iOS et le web chargent les [mêmes fichiers locaux](assets/fonts/README.md) au démarrage
avec `expo-font`. Les caractères hors du jeu latin embarqué, notamment les emoji, utilisent les
polices de secours de l'appareil.

## 9. Formes et matière

| Élément | Rayon |
|---|---|
| Cartes, fenêtres, feuilles (haut), carte du jour, toasts | 22 px |
| Plateau | **0** avec une marge latérale minimale de 8 points, alignée sur le pavé |
| Touches, outils, lignes du classement | 14 px |
| Niveaux, interrupteurs, boutons ronds | pilule (999 px) |
| Cases et case sélectionnée | **0** (carré net) |

- **Trame** : un point de 1,1 px tous les 16 px sur tout le fond (noir à 12 % en clair, blanc à 10 %
  en sombre). Elle doit rester à peine visible.
- **Grille** : lignes de bloc et lignes fines en couleur d'encre. Les épaisseurs sont en pixels d'écran
  (`strokesFor`) : elles ne grossissent pas avec le plateau.
- **Cages** : pointillés **ronds**, comme une couture ; ils passent en clair sur la case sélectionnée.

## 10. Composants

- **Case sélectionnée** : carré noir (blanc en sombre) avec 15 % de transparence, chiffre et somme en couleur de case,
  notes à 70 %. Une erreur reste rouge même sélectionnée.
- **Surbrillance** — le rouge du thème teinte les autres occurrences du chiffre à 30 % et la ligne
  et la colonne à 6 %. La sélection ne colore ni le reste du bloc ni le reste de la cage.
- **Pavé numérique** : touches plates, chiffres en encre et en chasse fixe. Pas de couleur.
- **Grille du jour — Matrice**. À droite, les points rouges dessinent le jour du mois sur deux chiffres.
  À gauche, la carte inversée présente le niveau et la pastille rouge « Jouer » ou « Reprendre ».
  Une fois la partie finie, la carte reprend le fond des autres cartes et affiche « Terminée »,
  sans préciser le résultat ni le temps réalisé.
- **Compte à rebours** (`NextDaily`). Le petit chronomètre sous le titre indique le temps restant avant
  la prochaine grille, y compris après la partie.
- Le bouton principal utilise l'encre pleine (dans une fenêtre, la couleur du niveau). Un seul par écran.
- **Indices et tutoriel** : zones et animations en rose / rouge.
- **Notes de cage** (`NotesDrawer`) : un tiroir toujours visible tout en bas de la partie, au contour rouge léger (`hintStrong`),
  qui montre la note de la cage choisie. On le touche ou on le tire pour écrire : il monte par-dessus l'interface, qui ne bouge pas, et s'arrête au niveau
  des outils (Annuler, Effacer…). Il a son propre pavé, chiffres et opérations, aligné sur celui du jeu ; le clavier du
  téléphone ne s'ouvre pas. Pas de voile : toucher ailleurs le ferme **et** fait l'action visée
  (choisir une case, poser un chiffre). On peut aussi le glisser vers le bas.
- **Espaces de la partie** : la barre du haut est collée sous la barre système, puis 22 px entre toutes les sections.
  La place en trop agrandit les notes ; sur un petit écran, cet espace se réduit avant la grille.
- **Feuilles du bas** : niveaux, menu de partie, indice, réglages, compte. Elles montent depuis
  le bas, à portée du pouce. L'indice ne cache pas la grille.
  Pas de croix : on touche à côté ou on glisse la feuille vers le bas.
- **Fenêtres centrées** : réservées au pseudo et aux confirmations. Style **Couture** : un rang de points ronds à
  l'intérieur du bord, comme un écusson brodé, et pas d'emoji. La couture et le bouton principal prennent la couleur
  du niveau : **info** bleu (accueil, pseudo, grille du jour), **avertissement** jaune (quitter la grille du jour),
  **danger** rouge (recommencer, abandonner, supprimer le compte). Le titre et le bouton disent toujours l'action :
  la couleur ne porte jamais seule le sens.
- **Emplacement réservé** : une fonction prévue mais absente s'affiche en gris avec « Bientôt » (`Soon`),
  jamais avec un faux chiffre.

### Écrans et navigation

- **Rien ne défile** : chaque écran a des zones fixes et des espaces qui s'étirent. Le défilement n'est qu'un
  secours pour les très petits écrans. Le classement montre le top 10, et toujours ta ligne
  épinglée dessous (rang, temps, pourcentage), même si tu es dans le top 10.
- **Trois onglets** : Jouer, Classement, Profil. La partie est en plein écran, sans onglets.
  La barre est une **capsule** posée sur le fond, alignée sur les cartes. Une pastille d'encre pleine recouvre l'icône et
  le libellé de l'onglet affiché, comme dans le choix du classement (même composant, `SegTabs`).
- **Retour Android** : ferme la feuille ouverte, sinon quitte la partie (gardée) vers l'accueil.
- **Grand écran** : les mêmes écrans dans une colonne de 480 px ; à partir de 920 px, l'indice et les notes de
  cage s'affichent à droite de la grille.

## 11. Mouvement

La sélection répond dès le toucher. Elle apparaît directement, sans fondu.
En build debug, Réglages › Apparence de la grille permet d'essayer d'autres valeurs ; celles retenues sont
dans [src/theme/selection.ts](src/theme/selection.ts).
Les onglets se changent par un appui, jamais en glissant le doigt. Le mouvement est une **gelée**, seulement à
l'horizontale : la hauteur de la pastille ne change pas. Son bord avant part d'abord, son bord arrière suit avec un peu de
retard (étirement 30 %), et elle dépasse à peine sa place (rebond 2 %) ; elle y est en 0,3 s environ. Le texte s'éclaircit
exactement là où elle passe. Les pages restent discrètes, c'est la pastille qui porte le mouvement : elles se décalent d'un
bloc de 20 % de la largeur, sans rebond, et celle qui part s'efface avant que l'autre n'apparaisse. De Jouer à Profil le
trajet est direct, sans montrer Classement. Réglages dans [src/components/slide.ts](src/components/slide.ts), à essayer dans
les maquettes [de la barre](maquettes/barre-onglets.html) et [des pages](maquettes/sections.html).

Une cage juste déclenche **Couture**. Ses pointillés prennent le rouge signal puis retrouvent leur
couleur en 480 ms, avec l’intensité de 60 % retenue dans [la maquette des cages](maquettes/cages.html).
Une ligne, une colonne ou un bloc terminé déclenche **Onde**. Une trame de 7 × 7 points rouges par
case se propage depuis la dernière saisie en 780 ms. Les zones terminées ensemble partagent une
seule onde, qui peut accompagner Couture. Les points sont atténués au centre pour laisser lire le chiffre.
La victoire garde sa vague sur toute la grille. Une erreur éclaire la case en rouge pâle.
Le mode de réduction des animations désactive ces effets, les fondus de sélection et le glissement des onglets.

Les fenêtres apparaissent avec un léger zoom. Dans le tutoriel, les cases s'allument, un « ? »
clignote et les textes glissent. Rien ne bouge en continu pour décorer.

## 12. Apparence

- **Thème** : Clair (par défaut), Sombre ou Auto (suit le réglage clair / sombre de l'appareil). Choix
  dans Réglages › Thème. Les deux thèmes doivent tenir seuls : aucun n'est une version au rabais de
  l'autre.

## 13. Règles pour la suite

À faire :

- Passer par le thème (`useTheme()` → `t.c`, `t.r`, `t.f`), jamais une couleur en dur dans un composant.
- Vérifier chaque ajout en clair et en sombre.
- Mettre en chasse fixe tout ce qui est un nombre (temps, rang, compteur).
- Garder le rouge pour ce qui demande l'attention du joueur.
- Se demander si un joueur de 18 à 30 ans y reconnaîtrait une app d'aujourd'hui.

À éviter :

- Un dégradé, une ombre marquée, un relief sur les touches.
- Arrondir la grille, ses cases ou la case sélectionnée.
- Une police ou une image chargée depuis Internet (l'embarquer dans l'app si besoin).
- Rendre la trame plus visible : elle est une matière, pas un motif.

## 14. Reste à faire

- L'**icône de l'app**, l'icône d'onglet web (`favicon.png`) et l'écran de démarrage sont encore ceux du
  modèle Expo (`assets/images/`) : à remplacer par une version Netro (grille noire, point rouge).
- Aucune image d'aperçu de partage (`og:image`) pour l'instant.
