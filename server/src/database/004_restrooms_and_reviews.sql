-- Rebuild the constrained type column while preserving every zone and reference.
-- The migration runner disables foreign keys before this transaction, then checks them.
CREATE TABLE zones_next (
 id TEXT PRIMARY KEY, floor_id INTEGER NOT NULL REFERENCES floors(id),
 type TEXT NOT NULL CHECK(type IN ('kitchen','shower','restroom')),
 name TEXT NOT NULL, capacity INTEGER NOT NULL DEFAULT 1 CHECK(capacity BETWEEN 1 AND 10),
 state TEXT NOT NULL DEFAULT 'UNKNOWN' CHECK(state IN ('AVAILABLE','OCCUPIED','MAINTENANCE','UNKNOWN')),
 observation_reason TEXT, observed_at TEXT, observed_by TEXT REFERENCES users(id),
 source TEXT NOT NULL DEFAULT 'historical'
);
INSERT INTO zones_next SELECT * FROM zones;
DROP TABLE zones;
ALTER TABLE zones_next RENAME TO zones;
INSERT INTO zones(id,floor_id,type,name,capacity,state,source)
SELECT 'restroom_'||id,id,'restroom','Туалет · '||number||' этаж',1,'UNKNOWN','application' FROM floors;
INSERT OR IGNORE INTO settings VALUES('restroom_minutes','5');
INSERT OR IGNORE INTO settings VALUES('occupancy_report_minutes','30');
ALTER TABLE chores ADD COLUMN approved_role TEXT;
UPDATE chores SET approved_role='COMMANDANT' WHERE approved_by IS NOT NULL;
CREATE TABLE duty_reviews (
 id TEXT PRIMARY KEY, duty_id TEXT NOT NULL REFERENCES chores(id), student_id TEXT NOT NULL REFERENCES students(id),
 floor_id INTEGER NOT NULL REFERENCES floors(id), reviewer_id TEXT NOT NULL REFERENCES users(id), reviewer_role TEXT NOT NULL,
 decision TEXT NOT NULL CHECK(decision IN ('APPROVED','REJECTED','REVOKED')), reason TEXT,
 point_transaction_id TEXT REFERENCES point_transactions(id), created_at TEXT NOT NULL
);
CREATE INDEX duty_reviews_floor ON duty_reviews(floor_id,created_at);
INSERT INTO duty_reviews
SELECT 'legacy-'||c.id,c.id,c.student_id,c.floor_id,c.approved_by,COALESCE(c.approved_role,'COMMANDANT'),'APPROVED',NULL,
 (SELECT p.id FROM point_transactions p WHERE p.unique_key='completion-'||c.id),c.approved_at
FROM chores c WHERE c.approved_by IS NOT NULL;
CREATE TABLE assistance_requests (
 id TEXT PRIMARY KEY, student_id TEXT NOT NULL REFERENCES students(id), floor_id INTEGER NOT NULL REFERENCES floors(id),
 state TEXT NOT NULL DEFAULT 'OPEN' CHECK(state IN ('OPEN','RESOLVED')),
 created_at TEXT NOT NULL, resolved_at TEXT, resolved_by TEXT REFERENCES users(id)
);
CREATE UNIQUE INDEX one_open_assistance ON assistance_requests(student_id) WHERE state='OPEN';
