# Mettre le Killer Sudoku en ligne

Deux morceaux, tous deux gratuits :

- **GitHub Pages** héberge le jeu (`index.html`).
- **Cloudflare Workers + D1** héberge l'API des classements et de la grille du jour (`server/worker.js` + `server/schema.sql`).

Rien à installer : tout se fait dans le navigateur. Compte une demi-heure.

---

## L'application (React Native + Expo) : en cours de remplacement de index.html

Le jeu est en train de passer d'un seul `index.html` à une app Expo (Android, iOS et web avec le même code).
Tant que l'app n'est pas au niveau, **l'ancien `index.html` reste le site en ligne** : rien ne change pour les joueurs.

- Code : `src/` (logique de jeu pure dans `src/games/`, écrans dans `src/app/`, thème dans `src/theme/`).
- Lancer en local : `npm start`, puis l'app **Expo Go** sur le téléphone (QR code), ou `npm run web` pour le navigateur.
- Tests : `npm test` (le générateur et le moteur d'indices sont comparés à ceux de `index.html` : mêmes grilles du jour, mêmes indices).
- Pour tester la version web locale avec l'API, ajoute `http://localhost:8081` à `ALLOWED_ORIGIN` (séparé par une virgule).
  Les apps Android / iOS n'envoient pas d'en-tête `Origin` : elles passent sans réglage.
- Publier la version web à la place de `index.html` : Settings → Pages → Source **GitHub Actions**, puis onglet Actions →
  « Publier le site web » → Run workflow (`.github/workflows/deploy-web.yml`).
- Build Android : `npx eas-cli@latest build -p android --profile preview` (APK à installer), `--profile production` pour le Play Store.

---

## 1. La base de données (Cloudflare D1)

1. Crée un compte gratuit sur [dash.cloudflare.com](https://dash.cloudflare.com).
2. Menu **Storage & databases → D1 SQL database → Create**. Nom : `killer-sudoku`.
3. Ouvre la base, onglet **Console** : colle tout le contenu de [server/schema.sql](server/schema.sql) puis **Execute**.
   Les tables `players`, `daily` et `scores` apparaissent.

## 2. L'API (Cloudflare Worker)

1. Menu **Compute → Workers & Pages → Create → Start with Hello World**. Nom : `killer-sudoku` → **Deploy**.
2. **Edit code** : remplace tout le code par le contenu de [server/worker.js](server/worker.js) → **Deploy**.
3. Onglet **Bindings → Add binding → D1 database** :
   - nom de la variable : `DB` (exactement) ;
   - base : `killer-sudoku`.
4. Onglet **Settings → Variables and secrets → Add** :
   - `DAILY_SECRET`, type **Secret** : une longue phrase au hasard (elle sert à tirer la grille du jour ; personne n'a besoin de la connaître, ne la change pas en cours de journée) ;
   - `ALLOWED_ORIGIN`, type **Text** : l'adresse de ton site GitHub Pages **sans chemin**, par ex. `https://ton-pseudo.github.io`.
     (À ajouter après l'étape 3 si tu ne la connais pas encore. Sans cette variable, n'importe quel site peut appeler l'API.)
   - `INVITE_CODE`, type **Secret** (conseillé) : un code que tu donnes de vive voix ou dans le groupe, par ex. `tarte-citron-2026`.
     Sans lui, impossible de créer un pseudo. Le changer n'exclut pas les joueurs déjà inscrits.
5. Vérifie : ouvre `https://killer-sudoku.<ton-sous-domaine>.workers.dev/api`.
   Tu dois voir `{"ok":true,"date":"…"}`. L'adresse exacte est affichée en haut de la page du Worker.

## 3. Le jeu (GitHub Pages)

1. Dans [index.html](index.html), cherche `let API_URL = '';` (section « EN LIGNE », vers la fin du fichier) et mets l'adresse du Worker, **sans** `/api` :
   ```js
   let API_URL = 'https://killer-sudoku.ton-sous-domaine.workers.dev';
   ```
   Mets la **même adresse** dans la balise `Content-Security-Policy` en haut du fichier, après `connect-src 'self'` :
   sinon le navigateur bloque les appels (message « CSP : ajoute … » dans la console).
2. Sur GitHub, crée un dépôt **public** (GitHub Pages est gratuit pour les dépôts publics), par ex. `killer-sudoku`, et envoie-y le dossier (au minimum `index.html`).
3. Dépôt → **Settings → Pages** → Source : **Deploy from a branch**, branche `main`, dossier `/ (root)` → **Save**.
4. Après une minute, le jeu est en ligne sur `https://ton-pseudo.github.io/killer-sudoku/`. Partage ce lien.

Le dépôt peut contenir `server/` : aucun secret n'y est écrit (le secret vit uniquement dans Cloudflare).

---

## Comment ça marche

- **Pseudo** : à la première visite, le joueur choisit un pseudo (unique). Le serveur lui donne un jeton secret, gardé dans son navigateur ; il n'y a pas de mot de passe.
- **Grille du jour** : tirée chaque jour (heure de Paris), toujours en **Medium**, la même pour tout le monde. Le serveur ne donne la grille qu'au clic sur « Grille du jour », et c'est lui qui note l'heure de départ : un seul essai, pas de pause, pas d'indice, pas de « Recommencer ». Recharger la page reprend la même grille, mais le chrono continue.
- **Classements par niveau** : chaque partie classique gagnée **sans indice** envoie son temps ; le tableau garde le meilleur temps de chaque joueur.
- **Supprimer son compte** : Réglages → « Mon compte » → « Supprimer mon compte », puis confirmation. Le serveur (`POST /api/account/delete`, pseudo redonné dans le corps) efface le joueur, ses grilles du jour et ses parties ; le pseudo redevient libre.

## Mettre à jour un Worker déjà en ligne

1. **D1 → Console** : colle de nouveau tout [server/schema.sql](server/schema.sql) → **Execute** (crée la table `games` ; les tables existantes ne bougent pas).
   L'ancienne table `scores` n'est plus utilisée : `DROP TABLE IF EXISTS scores;` pour la supprimer.
2. **Worker → Edit code** : remplace tout par le nouveau [server/worker.js](server/worker.js) → **Deploy**. Sans ce redéploiement, « Supprimer mon compte » répond « Route inconnue ».
3. Vérifie `ALLOWED_ORIGIN` (origine seule, ex. `https://ton-pseudo.github.io`) et ajoute `INVITE_CODE` si tu veux.
4. Publie le nouvel `index.html`. Contrôle : `…/api` doit afficher un champ `"invite"`.

Les joueurs déjà inscrits gardent leur pseudo ; leur clé anti-sosie est recalculée à leur prochaine visite.

## Protections

| Attaque | Protection |
|---|---|
| Envoyer un faux temps avec `curl` | Les temps sont mesurés par le serveur : partie classique ouverte par `/game/start`, un seul envoi par partie, temps du navigateur ≤ temps écoulé côté serveur ; grille du jour chronométrée depuis `/daily/start` (génération déduite, 15 s au plus). |
| Temps irréalistes | Planchers par niveau (`MIN_TIME_MS` : Easy 1 min, Medium 2 min, Hard 3 min, Expert 4 min), grille finale vérifiée (sudoku valide). |
| Usurper un joueur | Jeton aléatoire de 256 bits, seul son SHA-256 est en base ; une partie n'est retrouvée que par son numéro **et** son joueur. |
| Pseudo sosie (« AIice » pour « Alice », « а » cyrillique) | Lettres latines seulement, normalisation Unicode, clé d'unicité qui ignore casse, accents, séparateurs, I/l/1 et O/0. |
| Injection SQL | Toutes les requêtes sont préparées (`bind`), listées dans `Q`. |
| Injection HTML (XSS) / vol du jeton | Pseudos affichés avec `textContent`, caractères restreints, CSP dans `index.html` : aucune ressource extérieure, appels réseau limités à l'API. |
| Inscriptions en masse | Code d'invitation (`INVITE_CODE`), 30 pseudos par heure, 300 au total ; 10 essais de code par IP toutes les 10 min. |
| Remplir la base / épuiser le quota D1 | 30 parties classées par joueur et par heure, parties abandonnées purgées après 24 h, corps limité à 4 Ko, classements gardés 10 s en mémoire. |
| Boucle de requêtes | 60 requêtes/min par joueur, 300/min par IP (haute : tout le monde partage la même IP). En mémoire, par instance : c'est un frein, pas un compteur exact. |
| Appels depuis un autre site | `ALLOWED_ORIGIN` : les autres origines reçoivent 403 ; JSON obligatoire (un formulaire piégé ne passe pas). Jeton en en-tête, pas en cookie : pas de CSRF possible. |
| Divers | En-têtes `nosniff`, `no-store`, `frame-ancestors 'none'`, `no-referrer` ; erreurs internes jamais détaillées ; aucune route d'administration (tout se fait dans la console D1). |

## Limites connues (choix assumés pour un petit groupe)

- **La solution est dans le navigateur** : un joueur qui ouvre les outils de développement peut lire la grille résolue et l'envoyer. Il devra quand même attendre le temps qu'il annonce, et jamais moins que le plancher du niveau. Un temps collé au plancher est suspect : supprime-le (voir ci-dessous). Le serveur ne peut pas vérifier la grille lui-même : la générer coûte trop de calcul pour l'offre gratuite de Workers (10 ms par requête).
- La grille du jour est la même pour tous : un joueur qui l'a commencée peut la montrer à un autre avant que celui-ci lance son essai.
- Un joueur peut rejouer la grille du jour sous **un autre pseudo** depuis une fenêtre de navigation privée ou un autre appareil (le code d'invitation limite ça aux gens du groupe). Il peut aussi supprimer son compte puis en recréer un : son essai du jour est effacé avec lui. Le contrôle par IP est inutile : tout le monde partage le même réseau.
- Un joueur qui vide les données de son navigateur perd son jeton : il doit reprendre un nouveau pseudo (ou tu supprimes l'ancien pour qu'il le reprenne).
- Les planchers de temps et les quotas sont des constantes en haut de `worker.js` : ajuste-les si un joueur honnête est bloqué.

## Administration (console D1)

Dans **D1 → killer-sudoku → Console** :

```sql
-- Voir les joueurs
SELECT id, name, datetime(created_at / 1000, 'unixepoch') AS cree_le FROM players ORDER BY id;

-- Supprimer un joueur et tous ses temps (pseudo exact, majuscules comprises)
DELETE FROM players WHERE name = 'Pseudo';

-- Autoriser quelqu'un à rejouer la grille du jour
DELETE FROM daily WHERE date = '2026-12-15'
  AND player_id = (SELECT id FROM players WHERE name = 'Pseudo');

-- Supprimer un temps classique suspect
SELECT g.id, p.name, g.level, g.time_ms / 1000 AS secondes FROM games g JOIN players p ON p.id = g.player_id
WHERE g.status = 'won' ORDER BY g.time_ms LIMIT 20;
DELETE FROM games WHERE id = 123;

-- Résultats d'un jour
SELECT p.name, d.status, d.time_ms / 1000 AS secondes, d.mistakes
FROM daily d JOIN players p ON p.id = d.player_id
WHERE d.date = '2026-12-15' ORDER BY d.status = 'won' DESC, d.time_ms;
```

## Coût

Pour une trentaine de joueurs, tu restes très loin des limites gratuites (Workers : 100 000 requêtes par jour ; D1 : 5 Go et 5 millions de lectures par jour).
