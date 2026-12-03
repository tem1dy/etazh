CREATE UNIQUE INDEX IF NOT EXISTS additional_opportunity_dedup
ON chores(floor_id,type_id,description,substr(due_at,1,10))
WHERE source='application' AND classification='ADDITIONAL' AND status!='CANCELLED';
CREATE TRIGGER IF NOT EXISTS historical_status_immutable
BEFORE UPDATE OF original_status ON chores
WHEN OLD.original_status IS NOT NULL AND NEW.original_status IS NOT OLD.original_status
BEGIN SELECT RAISE(ABORT,'Historical source status is immutable'); END;
