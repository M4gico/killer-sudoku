# Mettre le Killer Sudoku en ligne

Deux morceaux, tous deux gratuits :

- **GitHub Pages** héberge le jeu (`index.html`).
- **Cloudflare Workers + D1** héberge l'API des classements et de la grille du jour (`server/worker.js` + `server/schema.sql`).

Rien à installer : tout se fait dans le navigateur. Compte une demi-heure.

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
5. Vérifie : ouvre `https://killer-sudoku.<ton-sous-domaine>.workers.dev/api`.
   Tu dois voir `{"ok":true,"date":"…"}`. L'adresse exacte est affichée en haut de la page du Worker.

## 3. Le jeu (GitHub Pages)

1. Dans [index.html](index.html), cherche `let API_URL = '';` (section « EN LIGNE », vers la fin du fichier) et mets l'adresse du Worker, **sans** `/api` :
   ```js
   let API_URL = 'https://killer-sudoku.ton-sous-domaine.workers.dev';
   ```
2. Sur GitHub, crée un dépôt **public** (GitHub Pages est gratuit pour les dépôts publics), par ex. `killer-sudoku`, et envoie-y le dossier (au minimum `index.html`).
3. Dépôt → **Settings → Pages** → Source : **Deploy from a branch**, branche `main`, dossier `/ (root)` → **Save**.
4. Après une minute, le jeu est en ligne sur `https://ton-pseudo.github.io/killer-sudoku/`. Partage ce lien.

Le dépôt peut contenir `server/` : aucun secret n'y est écrit (le secret vit uniquement dans Cloudflare).

---

## Comment ça marche

- **Pseudo** : à la première visite, le joueur choisit un pseudo (unique). Le serveur lui donne un jeton secret, gardé dans son navigateur ; il n'y a pas de mot de passe.
- **Grille du jour** : tirée chaque jour (heure de Paris) en **Hard** ou **Expert**, la même pour tout le monde. Le serveur ne donne la grille qu'au clic sur « Grille du jour », et c'est lui qui note l'heure de départ : un seul essai, pas de pause, pas d'indice, pas de « Recommencer ». Recharger la page reprend la même grille, mais le chrono continue.
- **Classements par niveau** : chaque partie classique gagnée **sans indice** envoie son temps ; le tableau garde le meilleur temps de chaque joueur.

## Limites connues (choix assumés pour un petit groupe)

- Un joueur peut rejouer la grille du jour sous **un autre pseudo** depuis une fenêtre de navigation privée ou un autre appareil. Tu le verras dans le classement (pseudo inconnu) et tu peux le supprimer (voir ci-dessous).
- La solution est calculée dans le navigateur : un joueur qui sait ouvrir les outils de développement peut tricher. Le serveur vérifie seulement que la grille envoyée est un sudoku valide et que le temps est plausible (au moins 5 s).
- Un joueur qui vide les données de son navigateur perd son jeton : il doit reprendre un nouveau pseudo (ou tu supprimes l'ancien pour qu'il le reprenne).

## Administration (console D1)

Dans **D1 → killer-sudoku → Console** :

```sql
-- Voir les joueurs
SELECT id, name, datetime(created_at / 1000, 'unixepoch') AS cree_le FROM players ORDER BY id;

-- Supprimer un joueur et tous ses temps (pseudo en minuscules)
DELETE FROM players WHERE name_key = 'pseudo';

-- Autoriser quelqu'un à rejouer la grille du jour
DELETE FROM daily WHERE date = '2026-12-15'
  AND player_id = (SELECT id FROM players WHERE name_key = 'pseudo');

-- Résultats d'un jour
SELECT p.name, d.status, d.time_ms / 1000 AS secondes, d.mistakes
FROM daily d JOIN players p ON p.id = d.player_id
WHERE d.date = '2026-12-15' ORDER BY d.status = 'won' DESC, d.time_ms;
```

## Coût

Pour une trentaine de joueurs, tu restes très loin des limites gratuites (Workers : 100 000 requêtes par jour ; D1 : 5 Go et 5 millions de lectures par jour).
