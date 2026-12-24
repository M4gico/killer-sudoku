# Lancer et publier Sudok

Une seule base de code pour le web, Android et iOS. Toutes les commandes se lancent à la racine du projet
(dans WebStorm : terminal avec **Alt+F12**).

```powershell
npm install    # installe les dépendances (une fois, et après chaque changement de package.json)
```

L'API en ligne (pseudo, grille du jour, classements) tourne sur Cloudflare : sa mise en place est dans
[server/README.md](server/README.md).

---

## Pendant le développement

```powershell
npm start      # démarre le serveur de dev (Metro) et affiche un QR code
```

Puis, dans ce même terminal : `w` ouvre le navigateur, `a` l'émulateur Android, `r` recharge l'app.
Chaque fichier enregistré se met à jour aussitôt (Fast Refresh).

| Où | Comment |
|---|---|
| **Web** | `npm run web` : ouvre le jeu sur `http://localhost:8081`. |
| **Téléphone Android** | App **Expo Go** (Play Store), même Wi-Fi que le PC, scanner le QR code de `npm start`. |
| **iPhone** | App **Expo Go** (App Store), même Wi-Fi, scanner le QR code avec l'appareil photo. |
| **Émulateur Android** | Android Studio installé et un émulateur démarré, puis `npm run android`. |

Si le téléphone ne se connecte pas (pare-feu, Wi-Fi d'entreprise) : `npx expo start --tunnel`.

En développement, la version web utilise une API locale avec sa propre base de test. À lancer dans un second terminal :

```powershell
npm run api         # crée la base de test si besoin et lance l'API locale sur http://localhost:8787
npm run api:seed    # remplit la base : 24 faux joueurs, leurs temps et le compte de test LE_GOATT
```

`npm run api` reste ouvert pendant les essais ; `npm run api:seed` se lance une fois, dans un autre terminal, après le premier
`npm run api`. Le relancer remet les faux comptes à leur état de départ, sans toucher aux autres. Ensuite, dans le jeu :
**Réglages** → « Compte de test » pour jouer en LE_GOATT, et « Grille du jour » pour choisir son résultat du jour.

Repartir d'une base vide (arrêter d'abord l'API avec **Ctrl+C**, puis relancer les deux commandes ci-dessus) :

```powershell
Remove-Item -Recurse -Force server/.wrangler
```

Détails : [server/README.md](server/README.md), « Tester en local ».

Les apps Android et iOS utilisent toujours l'API en ligne, même en développement.

Avant de publier :

```powershell
npm test            # tests de non-régression (grilles et indices identiques à l'ancien site)
npm run typecheck   # erreurs TypeScript
npm run lint        # règles de style du code
```

---

## Web (GitHub Pages)

```powershell
npx expo export --platform web   # fabrique le site dans dist/
npx expo serve                   # sert dist/ en local pour vérifier le résultat
```

Mise en ligne, faite par GitHub Actions ([.github/workflows/deploy-web.yml](.github/workflows/deploy-web.yml)) :

1. Une fois : dépôt → **Settings → Pages** → Source : **GitHub Actions**.
2. Ensuite, chaque push sur `main` lance les tests, exporte le site et le publie sur
   `https://<pseudo>.github.io/killer-sudoku/`. Si un test échoue, le site en ligne ne change pas.
   Pour relancer à la main : onglet **Actions** → « Publier le site web » → **Run workflow**.

---

## Android

Les builds se font dans le cloud d'Expo (compte gratuit sur expo.dev) : pas besoin d'Android Studio.

```powershell
npx eas-cli@latest login                                     # connexion au compte Expo (une fois)
npx eas-cli@latest build -p android --profile preview        # APK à installer directement sur un téléphone
npx eas-cli@latest build -p android --profile production     # AAB à envoyer sur le Play Store
npx eas-cli@latest submit -p android                         # envoie le dernier AAB sur le Play Store
```

Le build prend 10 à 20 minutes, puis donne un lien et un QR code pour télécharger l'APK. Pour la mettre
à jour, refaire un build et installer le nouvel APK par-dessus : parties et pseudo sont gardés.

Compiler sur le PC à la place (Android Studio requis, téléphone en USB avec le débogage USB activé) :

```powershell
npx expo run:android --variant release --device 
```
ou pour développer en plein live

```powershell
npx expo run:android --device 
```

Le Play Store demande un compte Google Play Console (25 $ une fois).

---

## iOS

Il faut un compte **Apple Developer** (99 $ par an) pour installer l'app hors d'Expo Go. Pas besoin de Mac :
EAS compile dans le cloud.

```powershell
npx eas-cli@latest device:create                         # enregistre ton iPhone (une fois, via un lien à ouvrir dessus)
npx eas-cli@latest build -p ios --profile preview        # app installable sur les iPhone enregistrés
npx eas-cli@latest build -p ios --profile production     # version pour l'App Store
npx eas-cli@latest submit -p ios                         # envoie le dernier build sur App Store Connect (TestFlight)
```

Le simulateur iOS (`npm run ios`) ne marche que sur un Mac.

---

## À savoir

- Profils de build : [eas.json](eas.json). Nom, identifiant (`com.m4gico.killersudoku`), icônes : [app.json](app.json).
- L'icône et l'écran de démarrage sont encore ceux du modèle Expo (`assets/images/`) : à remplacer avant
  une publication sur les stores.
- La version web n'a pas encore de CSP (l'ancien `index.html` en avait une) : à rétablir.
