CREATE TABLE learners (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  token_hash TEXT UNIQUE NOT NULL
);
CREATE TABLE awards (
  learner INTEGER NOT NULL REFERENCES learners(id),
  event TEXT NOT NULL,
  card TEXT NOT NULL,
  day TEXT NOT NULL,
  xp INTEGER NOT NULL CHECK (xp > 0),
  PRIMARY KEY (learner, event)
) WITHOUT ROWID;
-- What a learner has already been paid for a card, for the cap on each award.
CREATE INDEX awards_by_card ON awards (learner, card, day);
CREATE TABLE daily (
  day TEXT NOT NULL,
  learner INTEGER NOT NULL REFERENCES learners(id),
  xp INTEGER NOT NULL,
  PRIMARY KEY (day, learner)
) WITHOUT ROWID;

-- A repeated event does not fire the trigger. The award and its total commit together.
CREATE TRIGGER credit_award AFTER INSERT ON awards BEGIN
  INSERT INTO daily (day, learner, xp) VALUES (NEW.day, NEW.learner, NEW.xp)
  ON CONFLICT (day, learner) DO UPDATE SET xp = xp + excluded.xp;
END;
