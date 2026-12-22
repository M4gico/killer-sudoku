-- Faux joueurs de la base LOCALE : « npm run api:seed ». Relançable : remet les faux comptes à leur état de départ.
-- Leurs numéros sont négatifs : les comptes créés depuis l'app (numéros positifs) ne sont jamais touchés.
DELETE FROM games WHERE player_id < 0;
DELETE FROM daily WHERE player_id < 0;
DELETE FROM players WHERE id < 0;

-- LE_GOATT : le compte de test du joueur (jeton dans dev.js), un seul temps en Medium et un seul en Hard.
INSERT INTO players (id, name, name_key, token_hash, created_at) VALUES
  (-100, 'LE_GOATT', 'legoatt', '60e05bd1b195af2f94112fa7197a5c88289058840ce7c6df9693756bc6250f55', strftime('%s', 'now') * 1000 - 864000000);
INSERT INTO games (player_id, level, started_at, finished_at, time_ms, status) VALUES
  (-100, 'medium', strftime('%s', 'now') * 1000 - 260000000, strftime('%s', 'now') * 1000 - 259600000, 347000, 'won'),
  (-100, 'hard',   strftime('%s', 'now') * 1000 - 170000000, strftime('%s', 'now') * 1000 - 168600000, 1324000, 'won');

-- Clé (name_key) : même règle que nameKey() dans worker.js (minuscules, sans séparateur ni accent, 1 et i -> l, 0 -> o).
INSERT INTO players (id, name, name_key, token_hash, created_at)
SELECT column1, column2, column3, 'faux-' || column3, strftime('%s', 'now') * 1000 + column1 * 86400000 FROM (VALUES
  (-1, 'Camille', 'camllle'), (-2, 'Hugo_92', 'hugo92'), (-3, 'Zoé', 'zoe'), (-4, 'Nathan', 'nathan'),
  (-5, 'La Reine', 'larelne'), (-6, 'Mehdi', 'mehdl'), (-7, 'Tartiflette', 'tartlflette'), (-8, 'Inès.B', 'lnesb'),
  (-9, 'PapyMath', 'papymath'), (-10, 'Louna', 'louna'), (-11, 'Kévin', 'kevln'), (-12, 'sudokube', 'sudokube'),
  (-13, 'Margaux', 'margaux'), (-14, 'Théo', 'theo'), (-15, 'Croissant', 'crolssant'), (-16, 'Yasmine', 'yasmlne'),
  (-17, 'Bastien', 'bastlen'), (-18, 'neuf-cases', 'neufcases'), (-19, 'Élodie', 'elodle'), (-20, 'Max', 'max'),
  (-21, 'Pixel', 'plxel'), (-22, 'Sarah K', 'sarahk'), (-23, 'Gaspard', 'gaspard'), (-24, 'Mamie Jo', 'mamlejo'));

-- Parties classées : 1 à 3 par joueur et par niveau, un joueur sur quatre absent de chaque niveau. Les temps dépendent
-- du numéro (les premiers sont les plus rapides) et restent au-dessus des planchers MIN_TIME_MS.
WITH lv(level, k, base) AS (VALUES ('easy', 0, 240000), ('medium', 1, 480000), ('hard', 2, 900000), ('expert', 3, 1500000)),
  nb(n) AS (VALUES (0), (1), (2)),
  t AS (
    SELECT p.id, lv.level, p.created_at + (nb.n + 1) * 7200000 AS started,
      CAST(lv.base * (0.55 - p.id * 0.055) * (85 + (-p.id * 37 + lv.k * 53 + nb.n * 17) % 40) / 100 AS INTEGER) + (-p.id * 137 + lv.k * 211) % 1000 AS ms
    FROM players p, lv, nb
    WHERE p.id BETWEEN -24 AND -1 AND (-p.id + lv.k) % 4 <> 0 AND nb.n <= (-p.id + lv.k) % 3)
INSERT INTO games (player_id, level, started_at, finished_at, time_ms, status)
SELECT id, level, started, started + ms, ms, 'won' FROM t;

-- Grilles du jour, de la semaine passée au mois à venir : le classement du jour reste rempli les jours suivants
-- (le Worker n'affiche jamais une date future). LE_GOATT n'y est pas : voir les options de debug de l'app.
WITH RECURSIVE day(n) AS (SELECT -7 UNION ALL SELECT n + 1 FROM day WHERE n < 30),
  t AS (
    SELECT p.id, day.n, (-p.id * 5 + day.n + 7) % 8 = 0 AS lost, (strftime('%s', 'now') + day.n * 86400) * 1000 AS at,
      CAST(480000 * (0.55 - p.id * 0.055) * (80 + (-p.id * 29 + (day.n + 7) * 31) % 50) / 100 AS INTEGER) + (-p.id * 173) % 1000 AS ms
    FROM players p, day
    WHERE p.id BETWEEN -24 AND -1 AND (-p.id * 7 + day.n + 7) % 3 <> 0)
INSERT INTO daily (player_id, date, level, started_at, finished_at, time_ms, mistakes, status)
SELECT id, date('now', n || ' days'), 'medium', at - ms, at, ms, CASE WHEN lost THEN 3 ELSE -id % 3 END, CASE WHEN lost THEN 'lost' ELSE 'won' END FROM t;
