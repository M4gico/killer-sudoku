# API de Sudok (Cloudflare Workers + D1)

L'API des pseudos, de la grille du jour et des classements : [worker.js](worker.js) + [schema.sql](schema.sql).
Gratuit, rien à installer : tout se fait dans le tableau de bord Cloudflare. Lancer l'app : [DEPLOY.md](../DEPLOY.md).

## 1. La base de données (Cloudflare D1)

1. Crée un compte gratuit sur [dash.cloudflare.com](https://dash.cloudflare.com).
2. Menu **Storage & databases → D1 SQL database → Create**. Nom : `killer-sudoku`.
3. Ouvre la base, onglet **Console** : colle tout le contenu de [schema.sql](schema.sql) puis **Execute**.

## 2. L'API (Cloudflare Worker)

1. Menu **Compute → Workers & Pages → Create → Start with Hello World**. Nom : `killer-sudoku` → **Deploy**.
2. **Edit code** : remplace tout le code par le contenu de [worker.js](worker.js) → **Deploy**.
3. Onglet **Bindings → Add binding → D1 database** : nom de la variable `DB` (exactement), base `killer-sudoku`.
4. Onglet **Settings → Variables and secrets → Add** :
   - `DAILY_SECRET`, type **Secret** : une longue phrase au hasard (elle sert à tirer la grille du jour ; ne la change pas en cours de journée) ;
   - `ALLOWED_ORIGIN`, type **Text** : l'adresse du site GitHub Pages **sans chemin**, par ex. `https://ton-pseudo.github.io`.
     Plusieurs origines séparées par une virgule. Inutile d'y mettre `localhost` : voir « Tester en local ».
     Sans cette variable, n'importe quel site peut appeler l'API. Les apps Android / iOS n'envoient pas d'`Origin` et passent.
   - `INVITE_CODE`, type **Secret** (conseillé) : un code donné de vive voix ou dans le groupe, par ex. `tarte-citron-2026`.
     Sans lui, impossible de créer un pseudo. Le changer n'exclut pas les joueurs déjà inscrits.
5. Vérifie : ouvre `https://killer-sudoku.<ton-sous-domaine>.workers.dev/api`. Tu dois voir `{"ok":true,"date":"…",…}`.
6. Mets cette adresse, **sans** `/api`, dans `API_URL` de [src/online/config.ts](../src/online/config.ts).

Le dépôt peut contenir `server/` : aucun secret n'y est écrit (les secrets vivent uniquement dans Cloudflare).

## Tester en local

`npm run api` (à la racine, dans un second terminal) lance [worker.js](worker.js) sur `http://localhost:8787` avec une base de
test gardée dans `server/.wrangler/`. En développement, la version web l'utilise toute seule (`src/online/config.ts`) : la
production n'est jamais touchée. Réglages : [wrangler.jsonc](wrangler.jsonc). Le premier lancement télécharge wrangler.

- `npm run api:seed` ajoute 24 faux joueurs avec leurs temps et le compte de test **LE_GOATT** ([seed.sql](seed.sql)). Relancé, il
  remet ces faux comptes à leur état de départ ; les autres comptes ne bougent pas.
- Dans l'app web en développement, **Réglages** permet de prendre le compte LE_GOATT et de choisir son résultat sur la grille du
  jour (pas jouée, réussie, perdue). Ces routes de test sont dans [dev.js](dev.js), jamais dans `worker.js`.
- Repartir d'une base vide : arrête l'API, supprime `server/.wrangler/`, relance.
- Ne publie pas avec `wrangler deploy` : cette configuration est faite pour le local seulement.

## Mettre à jour un Worker déjà en ligne

1. **D1 → Console** : colle de nouveau tout [schema.sql](schema.sql) → **Execute** (les tables existantes ne bougent pas).
   L'ancienne table `scores` n'est plus utilisée : `DROP TABLE IF EXISTS scores;` pour la supprimer.
2. **Worker → Edit code** : remplace tout par le nouveau [worker.js](worker.js) → **Deploy**.
3. Vérifie `ALLOWED_ORIGIN` et `INVITE_CODE`. Contrôle : `…/api` doit afficher les champs `"invite"` et `"token"`.

## Comment ça marche

- **Pseudo** : à la première visite, le joueur choisit un pseudo (unique). Le serveur lui donne un jeton secret, gardé sur l'appareil (stockage sécurisé du téléphone, ou navigateur pour la version web) ; il n'y a pas de mot de passe. L'app renvoie le même jeton si la réponse à l'inscription s'est perdue : le pseudo ne reste pas bloqué.
- **Grille du jour** : tirée chaque jour (heure de Paris), toujours en **Medium**, la même pour tout le monde. Le serveur ne donne la grille qu'au clic sur « Grille du jour », et c'est lui qui note l'heure de départ : un seul essai, pas de pause, pas d'indice, pas de « Recommencer ». Fermer l'app ou recharger la page reprend la même grille, mais le chrono continue. Si le réseau est coupé à la fin, le résultat part plus tard avec le temps affiché par l'app.
- **Classements par niveau** : chaque partie classique gagnée **sans indice** envoie son temps (gardé et renvoyé si le réseau est coupé, sauf grille recommencée) ; le tableau garde le meilleur temps de chaque joueur.
- **Supprimer son compte** : Réglages → « Mon compte » → « Supprimer mon compte ». Le serveur (`POST /api/account/delete`) efface le joueur, ses grilles du jour et ses parties ; le pseudo redevient libre.

## Protections

| Attaque | Protection |
|---|---|
| Envoyer un faux temps avec `curl` | Les temps sont mesurés par le serveur : partie classique ouverte par `/game/start`, un seul envoi par partie, temps de l'app ≤ temps écoulé côté serveur ; grille du jour chronométrée depuis `/daily/start` (génération déduite, 15 s au plus). Pour un résultat du jour envoyé plus de 10 s en retard, le temps vient de l'app, entre le plancher du niveau et le temps écoulé. |
| Temps irréalistes | Planchers par niveau (`MIN_TIME_MS` : Easy 1 min, Medium 2 min, Hard 3 min, Expert 4 min), grille finale vérifiée (sudoku valide). |
| Usurper un joueur | Jeton aléatoire de 256 bits, seul son SHA-256 est en base ; une partie n'est retrouvée que par son numéro **et** son joueur. |
| Pseudo sosie (« AIice » pour « Alice », « а » cyrillique) | Lettres latines seulement, normalisation Unicode, clé d'unicité qui ignore casse, accents, séparateurs, I/l/1 et O/0. |
| Injection SQL | Toutes les requêtes sont préparées (`bind`), listées dans `Q`. |
| Injection HTML (XSS) / vol du jeton | Pseudos affichés comme du texte par React (jamais interprétés comme du HTML), caractères restreints. Sur mobile, jeton dans le stockage sécurisé du téléphone. La version web n'a **pas encore** de CSP : à rétablir. |
| Inscriptions en masse | Code d'invitation (`INVITE_CODE`), 30 pseudos par heure, 300 au total ; 10 essais de code par IP toutes les 10 min. |
| Remplir la base / épuiser le quota D1 | 30 parties classées par joueur et par heure, parties abandonnées purgées après 24 h, corps limité à 4 Ko, classements gardés 10 s en mémoire. |
| Boucle de requêtes | 60 requêtes/min par joueur, 300/min par IP (haute : tout le monde partage la même IP). En mémoire, par instance : c'est un frein, pas un compteur exact. |
| Appels depuis un autre site | `ALLOWED_ORIGIN` : les autres origines reçoivent 403 ; JSON obligatoire (un formulaire piégé ne passe pas). Jeton en en-tête, pas en cookie : pas de CSRF possible. |
| Divers | En-têtes `nosniff`, `no-store`, `frame-ancestors 'none'`, `no-referrer` ; erreurs internes jamais détaillées ; aucune route d'administration (tout se fait dans la console D1). |

## Limites connues (choix assumés pour un petit groupe)

- **La solution est dans l'app** : un joueur qui fouille le code ou les outils de développement du navigateur peut lire la grille résolue et l'envoyer. Il devra quand même attendre le temps qu'il annonce, jamais moins que le plancher du niveau. Un temps collé au plancher est suspect : supprime-le (voir ci-dessous). Le serveur ne peut pas vérifier la grille lui-même : la générer coûte trop de calcul pour l'offre gratuite de Workers (10 ms par requête).
- Un joueur qui sait fabriquer une requête peut annoncer pour la grille du jour un temps plus court que le vrai, jamais sous le plancher du niveau (comme pour les parties classiques). C'est le prix des résultats envoyés après une coupure de réseau.
- La grille du jour est la même pour tous : un joueur qui l'a commencée peut la montrer à un autre avant que celui-ci lance son essai.
- Un joueur peut rejouer la grille du jour sous **un autre pseudo** (navigation privée, autre appareil, réinstallation de l'app) ; le code d'invitation limite ça aux gens du groupe. Il peut aussi supprimer son compte puis en recréer un : son essai du jour est effacé avec lui. Le contrôle par IP est inutile : tout le monde partage le même réseau.
- Un joueur qui vide les données de son navigateur, ou désinstalle l'app, perd son jeton : il doit reprendre un nouveau pseudo (ou tu supprimes l'ancien pour qu'il le reprenne).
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
