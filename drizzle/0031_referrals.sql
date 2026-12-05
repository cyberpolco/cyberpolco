CREATE TABLE "academy_referral_codes" (
	"student_id" text PRIMARY KEY NOT NULL,
	"code" text NOT NULL,
	"created_at" text NOT NULL,
	CONSTRAINT "academy_referral_codes_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "academy_referrals" (
	"id" text PRIMARY KEY NOT NULL,
	"referrer_student_id" text NOT NULL,
	"referred_application_id" text NOT NULL,
	"referred_student_id" text NOT NULL,
	"reward_granted" boolean NOT NULL,
	"reserved_pawapay_id" text,
	"redeemed_at" text,
	"redeemed_enrollment_id" text,
	"created_at" text NOT NULL,
	CONSTRAINT "academy_referrals_referred_application_id_unique" UNIQUE("referred_application_id")
);
--> statement-breakpoint
ALTER TABLE "academy_applications" ADD COLUMN "referral_code" text;