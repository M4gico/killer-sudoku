@AGENTS.md

# Sudok

Jeu de killer sudoku en **React Native + Expo** (Expo Router, TypeScript), surtout pour mobile (Android d'abord) ; la même
base de code produit la version web. D'autres jeux basés sur le sudoku viendront (voir [TODO.md](TODO.md)).
L'app est le portage à l'identique de l'ancien site `index.html` (un seul fichier, retiré du dépôt ; il reste dans
l'historique git : `git show 3846a79:index.html`).

## Public visé

L'app vise les **18-30 ans**. Le but est de donner au sudoku un visage jeune : on doit y jouer comme à une app moderne,
pas comme à un jeu réservé aux personnes âgées. Tout choix d'interface, de texte ou de fonctionnalité se juge à cette
aune (détails dans [DESIGN.md](DESIGN.md)).

## Organisation

- `src/app/` : écrans (Expo Router). `(tabs)/` = Jouer (`index.tsx`), Classement, Profil ; `partie.tsx` = la partie, plein écran
  sans onglets. `_layout.tsx` : démarrage, bouton retour Android, fenêtres et tutoriel par-dessus les écrans.
  Pour changer d'écran, passer par `src/state/nav.ts` (`goHome`, `playLevel`, `playDaily`…).
- `src/games/` : logique de jeu pure, sans React. `sudoku/` = commun (unités, voisins, combos de sommes), `killer/` =
  générateur, solveur, indices, règles. Un nouveau jeu = un nouveau dossier qui implémente `GameDefinition` (`src/games/types.ts`).
- `src/state/store.ts` : store zustand (partie, réglages, fenêtres, partie en ligne). `effects.ts` : chrono et raccourcis clavier web.
- `src/components/` : grille (`board/Board.tsx`), écran de partie (`Panel.tsx` : barre, pavé, indice, notes ;
  `NotesDrawer.tsx` : tiroir des notes de cage sur téléphone), feuilles du bas
  (`Sheets.tsx`), fin de partie (`End.tsx`), pseudo et confirmations (`Modals.tsx`), grille du jour et classements (`Online.tsx`),
  onglets (`TabPager.tsx` : navigateur maison ; `TabBar.tsx` : barre et liste `TABS` ; `SegTabs.tsx` : capsule à pastille, aussi pour
  le classement ; `slide.ts` : réglages du glissé), briques d'UI (`ui.tsx`), icônes SVG.
  `Soon` (« Bientôt ») marque un emplacement réservé : série, jokers, moyenne, historique, partage, amis, connexion.
- `src/theme/` regroupe le style unique Netro (clair/sombre), les polices et `gameLayout` pour les tailles de l'écran de partie.
  `fonts.ts` déclare les fichiers locaux de [assets/fonts](assets/fonts/README.md). Utiliser `T mono` pour les titres
  et compteurs. Les deux familles partagent les chiffres de Cascadia Mono avec le zéro pointé.
  Le sens des choix de design est dans [DESIGN.md](DESIGN.md).
- `src/tutorial/` : tutoriel animé (moteur zustand `engine.ts`, rendu `Tutorial.tsx`, mini-parseur HTML `Rich.tsx`).
- `src/online/` : appels à l'API. `src/storage/` : clé/valeur (`kv.ts` natif, `kv.web.ts` web).
- `server/` : API Cloudflare Worker + D1, hors de l'app (exclu de tsconfig et de Jest). Mise en place, protections et administration : [server/README.md](server/README.md).

## Règles à ne pas casser

- **Générateur déterministe** : la grille du jour vient d'une graine envoyée par le serveur (mulberry32). Ne jamais changer
  l'ordre ni le nombre d'appels à `rand()` dans `src/games/killer/generator.ts` : sinon tous les joueurs n'ont plus la même
  grille. Les tests `generator.test.ts` et `hints.test.ts` comparent avec des fixtures tirées de l'ancien site
  (`src/games/killer/__fixtures__/`) ; si un test casse, c'est le code qu'il faut corriger, pas les fixtures.
  Les scripts qui les ont produites (`scripts/make-*-fixtures.mjs`) sont supprimés, eux aussi dans le commit 3846a79.
- **Stockage** : garder les mêmes clés et formats (`killer-sudoku-save-v1`, `-best-v1`, `-opts-v1`, `-daily-v1`,
  `-intro-v1`, `-player-v1`). `-scores-v1` (temps classés à renvoyer) n'existait pas sur l'ancien site. Le jeton joueur va dans `expo-secure-store` sur mobile. Sur le web on utilise
  `localStorage`, pas `expo-sqlite` (il exige des en-têtes COOP/COEP que GitHub Pages ne sait pas envoyer).
- **API** : `src/online/config.ts`. Le Worker filtre par `ALLOWED_ORIGIN` ; les apps natives n'envoient pas d'`Origin`
  et passent. Le web en développement utilise l'API locale (`npm run api`, base de test dans `server/.wrangler/`), car la
  production refuse `localhost`.
- **Web** : `web.output` reste `"single"` (le mode `"server"` provoquait une erreur d'hydratation). Le sous-chemin
  GitHub Pages vient de la variable `EXPO_BASE_URL` (`app.config.ts`). Sous Git Bash, préfixer par `MSYS_NO_PATHCONV=1`.
- **Textes** : en français, comme sur le site ; sur mobile on dit « touche » et « cet appareil », sur le web « clique » et
  « ce navigateur ».

## Pièges connus

- Sur le web, une case de la grille doit avoir `onPress` en plus de `onPressIn` (un vrai clic souris ne déclenche pas
  `onPressIn`), ainsi que `focusable={false}` pour éviter le contour de focus.
- Reanimated 4 : les propriétés d'animation CSS (`animationName`, `transitionProperty`…) doivent être dans un objet de
  style à plat, pas dans un tableau de styles avec des `null`. Courbes : `cubicBezier()` importé de `react-native-reanimated`.
- Onglets : les pages sont superposées et transparentes, le fond est dans `TabPager` (`Screen` n'en met pas dans un onglet).
  `preload` change à chaque mise à jour de l'état : ne précharger que les pages absentes, sinon boucle infinie.
- Un `GestureDetector` garde le cadre de son enfant sans les transformations : si l'enfant sort de ce cadre par un
  `translateY`, Android ignore les appuis. Mettre le détecteur à l'intérieur de la vue animée (`NotesDrawer.tsx`).
- Tests : importer `describe`/`test`/`expect` depuis `@jest/globals` (sinon `tsc` échoue).
- La génération Expert tourne sur le fil JS (quelques centaines de ms sur PC). Si c'est trop lent sur téléphone,
  la déplacer sur un runtime `react-native-worklets`.
- Build Android local sous Windows : les chemins C++ dépassent 260 caractères. `plugins/withShortCxxPath.js` les contourne
  (dossier `<disque>:\.cxx`, noms raccourcis par CMake) : ne pas le retirer. `android/` est généré : après un changement de
  plugin ou de config native, relancer `npx expo prebuild -p android`.

## Commandes

```bash
npm start            # serveur de dev (QR code pour Expo Go, touche w pour le web)
npm run web          # version navigateur sur http://localhost:8081
npm run api          # API locale (Worker + base de test) sur http://localhost:8787, pour le web en dev
npm run api:seed     # faux joueurs et compte de test LE_GOATT dans la base locale
npm run android      # émulateur Android (Android Studio)
npm test             # Jest : non-régression générateur + indices (~1100 tests)
npm run typecheck    # tsc --noEmit
npm run lint         # expo lint
```

Avant de dire qu'une tâche est finie : `npm test`, `npm run typecheck` et `npm run lint` doivent passer.
Publication web : automatique à chaque push sur `main`, `.github/workflows/deploy-web.yml` (GitHub Pages doit être en source « GitHub Actions »).
Builds mobiles : EAS (`eas.json`). Lancer sur web / Android / iOS : [DEPLOY.md](DEPLOY.md).
