CREATE SEQUENCE "public"."donation_receipt_number_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 26000 CACHE 1;--> statement-breakpoint
CREATE TABLE "donations" (
	"id" text PRIMARY KEY NOT NULL,
	"token" text NOT NULL,
	"status" text NOT NULL,
	"first_name" text NOT NULL,
	"last_name" text NOT NULL,
	"email" text NOT NULL,
	"phone" text NOT NULL,
	"amount_cents" integer NOT NULL,
	"message" text,
	"show_on_wall" boolean DEFAULT false NOT NULL,
	"hidden_by_staff" boolean DEFAULT false NOT NULL,
	"locale" text NOT NULL,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL,
	"completed_at" text,
	"thanked_at" text,
	CONSTRAINT "donations_token_unique" UNIQUE("token")
);
