# Polices de Sudok

Sudok Mono est une version latine de [Cascadia Mono 2407.024](https://github.com/google/fonts/tree/main/ofl/cascadiamono).
Sudok Sans utilise [Inter 4.001](https://github.com/google/fonts/tree/main/ofl/inter) à la taille optique 14
avec les chiffres de Cascadia Mono. Les deux familles utilisent les mêmes contours et la même largeur
pour chaque chiffre, y compris le zéro pointé. Elles sont distribuées sous la licence SIL OFL 1.1.
Sudok Chiffres ne contient que les dix chiffres de Sudok Mono, en neuf graisses (100 à 900), pour les essais
de la grille. Cascadia Mono s'arrête à 200 et 700 : `python scripts/make-digit-weights.py` prolonge la
variation de ses contours à partir des fichiers Regular et Bold de ce dossier.
Les fichiers de licence accompagnent les polices et les mentions sont intégrées aux TTF.

## Régénération facultative

Les fichiers prêts à l'emploi sont versionnés. Pour les régénérer, placer les sources Google Fonts
dans un dossier de travail avec ces noms.

| Fichier source | Nom local |
|---|---|
| `cascadiamono/CascadiaMono[wght].ttf` | `cascadiamono.ttf` |
| `cascadiamono/OFL.txt` | `cascadiamono.txt` |
| `inter/Inter[opsz,wght].ttf` | `inter.ttf` |
| `inter/OFL.txt` | `inter.txt` |

Depuis la racine du dépôt, avec Python et FontTools 4.65.0, exécuter
`python scripts/prepare-fonts.py chemin/du/dossier`. Le script vérifie le point central dans
les quatre graisses et produit les fichiers utilisés par `src/theme/fonts.ts`.
