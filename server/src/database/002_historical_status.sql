ALTER TABLE chores ADD COLUMN original_status TEXT CHECK(original_status IN ('COMPLETED','OVERDUE'));
UPDATE chores SET original_status=status WHERE source='historical';
