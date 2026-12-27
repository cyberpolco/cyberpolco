-- Accounts that finished the first version of the walkthrough see the new one.
-- The time is when the new version went live: whoever finished it later is done.
UPDATE "users" SET "onboarded_at" = NULL WHERE "onboarded_at" < '2026-12-27T13:43:20.000Z';
