CREATE TABLE IF NOT EXISTS players (
  id          INTEGER PRIMARY KEY,
  name        TEXT    NOT NULL,
  name_key    TEXT    NOT NULL UNIQUE,
  token_hash  TEXT    NOT NULL UNIQUE,
  created_at  INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS daily (
  player_id   INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  date        TEXT    NOT NULL,
  level       TEXT    NOT NULL,
  started_at  INTEGER NOT NULL,
  finished_at INTEGER,
  time_ms     INTEGER,
  mistakes    INTEGER,
  status      TEXT    NOT NULL DEFAULT 'started',
  PRIMARY KEY (player_id, date)
);

CREATE INDEX IF NOT EXISTS daily_date ON daily(date, status, time_ms);

CREATE TABLE IF NOT EXISTS scores (
  id          INTEGER PRIMARY KEY,
  player_id   INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  level       TEXT    NOT NULL,
  time_ms     INTEGER NOT NULL,
  created_at  INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS scores_level ON scores(level, player_id, time_ms);
