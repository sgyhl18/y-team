-- V117: Normalize legacy 'warning' status in care_gap_instances to 'DUE'
-- Background: V21 seeded instances with lowercase 'warning' status.
-- V25 mapped 'normal'→'DUE', 'overdue'→'OVERDUE', 'closed'→'CLOSED' but omitted 'warning'.
-- The backend state machine only accepts 'DUE'/'OVERDUE' for dispatch/close/exempt,
-- and the frontend normalizeStatus() treats 'warning' as 'DUE'.
-- Align DB state with the canonical status machine.
UPDATE care_gap_instances
SET status = 'DUE'
WHERE status = 'warning';
