# DESIGN.md — identité visuelle du Killer Sudoku

Ce document explique **pourquoi** le jeu ressemble à ce qu'il est : les inspirations, l'ambiance
recherchée, les choix retenus et ceux écartés. Les valeurs exactes vivent dans
[src/theme/tokens.ts](src/theme/tokens.ts) ; ce fichier en donne le sens.

## 1. L'intention

Le but n'était pas de réorganiser l'interface, mais de lui donner une **signature propre**, comme
Nothing a la sienne alors que ses produits sont des objets numériques comme les autres : une police, des
arrondis, une couleur, une matière qu'on reconnaît sans voir le logo.

Le style qui en est sorti s'appelle **Netro**. C'est le style par défaut. L'ancien style reste disponible
sous le nom **Classique** (Réglages › Style), pour ceux qui le préfèrent.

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
3. **Accent** : rouge signal (façon Nothing) plutôt qu'un rose. **Palette** : l'accent seul, pas de
   deuxième couleur.
4. **Chiffres**, quatre polices testées : grotesque, matrice de points, carrée, chasse fixe.
   → **chasse fixe**.
5. **Touches**, deux rendus testés : plates et en relief. → **plates**.
6. **Case sélectionnée**, cinq rendus testés : *inversée*, *origine* (bleu du Classique), *retrait*,
   *viseur* (coins), *trame*. → **inversée**. Seule contrainte imposée : la sélection n'est **pas
   arrondie**, c'est un carré net.
7. Passage en production : Galet + ces choix = **Netro**, style par défaut ; l'ancien = **Classique**.

## 5. Le mood en quelques mots

**Instrument de précision, toucher doux.** Gris frais, noir d'encre, un point rouge.
Calme, net, technique, jamais froid. Le rouge est rare, donc il veut dire quelque chose.

## 6. Les principes

1. **Un seul accent.** Le rouge signal `#D71921` est la seule couleur. Tout le reste est un gris
   (légèrement chaud en clair, neutre en sombre). Une deuxième couleur est un refus par défaut.
2. **Le rouge signale.** Il marque : une erreur, le point du titre, le bouton « Jouer » du jour, les
   indices et le tutoriel (en teintes de rouge). Il ne décore pas.
3. **Les chiffres sont l'image.** Chiffres, chrono, sommes de cage et titres en **chasse fixe** : ils
   s'alignent comme sur un instrument de mesure.
4. **La matière est visible.** Trame de points en fond, cages en pointillés ronds : un rappel discret
   de la broderie et de la matrice de points.
5. **Doux dehors, net dedans.** Cartes, boutons et pilules très arrondis ; mais la grille, ses lignes et
   la case sélectionnée restent droites et précises.
6. **Plat.** Pas de relief, pas de dégradé, ombres à peine visibles (un liseré + un flou très léger).
7. **Inverser plutôt que colorer.** L'état fort (case sélectionnée, bouton du jour) passe au noir plein
   avec le contenu en clair, au lieu d'ajouter une couleur.

## 7. Couleurs

Toutes les couleurs sont des clés de `Palette` dans [src/theme/tokens.ts](src/theme/tokens.ts) (`t.c.<clé>` dans les
composants). Netro reprend celles du Classique et en remplace la plupart.

| Rôle | Clé | Clair | Sombre |
|---|---|---|---|
| Fond de page | `bg` | `#eeeeeb` | `#0c0c0d` |
| Cartes | `panel` | `#fafaf8` | `#161617` |
| Encre (texte, lignes) | `ink` | `#121212` | `#f1f1f1` |
| Texte secondaire | `muted` | `#74746d` | `#8e8e89` |
| **Accent rouge** | `accent` | **`#d71921`** | **`#ee2a2f`** |
| Case | `cellbg` | `#ffffff` | `#131314` |
| Case sélectionnée | `sel` | `#121212` (noir) | `#f1f1f1` (blanc) |
| Chiffre saisi | `user` | `#55554f` | `#b9b9b4` |
| Erreur | `err` / `errBg` | `#d71921` / `#fbdad8` | `#ff4a4a` / `#3d1614` |
| Indice, tutoriel | `hint` / `hintStrong` | `#fbe4e4` / `#f4b4b6` | `#361b1d` / `#6a2428` |

En sombre, le rouge est un peu plus clair (`#ee2a2f`) pour garder le même éclat sur le noir.
Le jaune moutarde des indices du Classique a été remplacé par des roses issus du rouge : il cassait
la règle de l'accent unique.

## 8. Typographie

- **Texte courant** : sur le web `Segoe UI Variable Text`, `Segoe UI`, police système ; sur mobile, la police
  système du téléphone.
- **Chiffres, chrono, sommes, titres** : sur le web `Cascadia Mono`, `Consolas`, chasse fixe système ; sur mobile,
  la chasse fixe du téléphone (`monospace` sur Android, Menlo sur iOS).
- **Petits titres de carte** (CLASSEMENT, etc.) : chasse fixe, espacement `.12em`.
- **Titre du jeu** : capitales, espacement `.14em`, suivi d'un **point rouge** de 8 px (le clin d'œil
  Nothing).
- Graisses : chiffres saisis 400, chiffres donnés 700, sommes de cage 500. La différence donné / saisi
  passe par la graisse et le gris, pas par une couleur.

Seulement des polices système, héritage de l'ancien site (un seul fichier, aucune ressource extérieure).
C'est aussi pour ça que la « matrice de points » n'a pas été retenue pour les chiffres : il aurait fallu
la dessiner à la main. L'app peut désormais embarquer une police libre (`expo-font`) : Cascadia Mono
n'existant pas sur Android, c'est une piste pour retrouver le même rendu des chiffres.

## 9. Formes et matière

| Élément | Rayon |
|---|---|
| Cartes, fenêtres, bouton du jour, toasts | 22 px |
| Plateau | 18 px |
| Touches, outils, lignes du classement | 14 px |
| Niveaux, interrupteurs, boutons ronds | pilule (999 px) |
| Cases et case sélectionnée | **0** (carré net) |

- **Trame** : un point de 1,1 px tous les 16 px sur tout le fond (noir à 12 % en clair, blanc à 10 %
  en sombre). Elle doit rester à peine visible.
- **Grille** : lignes de bloc 3 px, lignes fines 1 px, toutes en couleur d'encre.
- **Cages** : pointillés **ronds** (trait de 2,6 px, points espacés de 6,5 px), comme une couture.

## 10. Composants

- **Case sélectionnée** : carré plein noir (blanc en sombre), chiffre et somme en couleur de case,
  notes à 70 %. Une erreur reste rouge même sélectionnée.
- **Pavé numérique** : touches plates, chiffres en encre et en chasse fixe. Pas de couleur.
- **Bouton du jour** (quand la grille est à jouer) : carte noire pleine avec une pastille rouge
  « Jouer ». Pas de halo animé en Netro : le contraste suffit.
- **Indices et tutoriel** : zones et animations en rose / rouge, jamais une autre teinte.
- **Fenêtres** : mêmes cartes arrondies, titres en chasse fixe.

## 11. Mouvement

Les animations sont courtes et utiles : apparition des fenêtres (`pop`), vague sur toute la grille
à la victoire (`wave`), case qui s'allume en rouge pâle (`flash`), et dans le tutoriel des cases qui
s'allument (`ping`), un « ? » qui clignote et des textes qui glissent (`fadein`). Rien ne bouge en
continu pour décorer : en Netro, même le halo du bouton du jour est retiré.

## 12. Thèmes et styles

- **Thème** : Auto (par défaut, suit le réglage clair / sombre de l'appareil), Clair ou Sombre. Choix
  dans Réglages › Thème. Les deux thèmes doivent tenir seuls : aucun n'est une version au rabais de
  l'autre.
- **Style** : Netro (par défaut) ou Classique, choix dans Réglages › Style (`opts.style`, appliqué par
  `useResolvedTheme` dans [src/theme/useTheme.ts](src/theme/useTheme.ts)).
- Le **Classique** garde son identité d'origine : fond crème, accent bleu `#2f5bd3`, sélection bleue.
  Il n'est plus retouché pour suivre Netro.

## 13. Règles pour la suite

À faire :

- Passer par le thème (`useTheme()` → `t.c`, `t.r`, `t.f`), jamais une couleur en dur dans un composant.
- Vérifier chaque ajout dans les **quatre** combinaisons : Netro clair, Netro sombre, Classique clair,
  Classique sombre.
- Mettre en chasse fixe tout ce qui est un nombre (temps, rang, compteur).
- Garder le rouge pour ce qui demande l'attention du joueur.

À éviter :

- Une deuxième couleur d'accent, un dégradé, une ombre marquée, un relief sur les touches.
- Arrondir la grille, ses cases ou la case sélectionnée.
- Une police ou une image chargée depuis Internet (l'embarquer dans l'app si besoin).
- Rendre la trame plus visible : elle est une matière, pas un motif.

## 14. Reste à faire

- L'**icône de l'app**, l'icône d'onglet web (`favicon.png`) et l'écran de démarrage sont encore ceux du
  modèle Expo (`assets/images/`) : à remplacer par une version Netro (grille noire, point rouge).
- Aucune image d'aperçu de partage (`og:image`) pour l'instant.
