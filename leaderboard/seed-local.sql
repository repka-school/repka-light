-- Only the reserved fixture learners are refreshed on subsequent local launches.
INSERT OR IGNORE INTO learners (id, token_hash) VALUES (-1, 'fixture-a'), (-2, 'fixture-b'), (-3, 'fixture-c');
UPDATE learners SET avatar = 'bunny', frame = 'forest' WHERE id = -1;
UPDATE learners SET avatar = 'kitten', frame = 'sea' WHERE id = -2;
UPDATE learners SET avatar = 'owlet', frame = 'stars' WHERE id = -3;
DELETE FROM daily WHERE learner IN (-1, -2, -3);
INSERT INTO daily VALUES (date('now'), -1, 15), (date('now'), -2, 8), (date('now'), -3, 3);
INSERT INTO daily VALUES (date('now', '-1 day'), -1, 35), (date('now', '-1 day'), -2, 35),
  (date('now', '-1 day'), -3, 10),
  (date('now', '-6 days'), -3, 80), (date('now', '-7 days'), -3, 90),
  (date('now', 'start of month', '-1 month'), -2, 140);
