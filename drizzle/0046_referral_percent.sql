ALTER TABLE "academy_referrals" ADD COLUMN "pay_percent" integer DEFAULT 60 NOT NULL;--> statement-breakpoint
ALTER TABLE "pawapay_transactions" ADD COLUMN "price_before_discount" text;
--> statement-breakpoint
-- Payments that already used a discount: it was 40% off for all of them.
UPDATE "pawapay_transactions" SET "price_before_discount" = round("amount"::numeric / 0.6, 2)::text WHERE "pawapay_id" IN (SELECT "reserved_pawapay_id" FROM "academy_referrals");
