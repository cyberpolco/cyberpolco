CREATE TABLE "phone_consents" (
	"phone" text PRIMARY KEY NOT NULL,
	"status" text NOT NULL,
	"locale" text NOT NULL,
	"source" text NOT NULL,
	"updated_at" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "phone_messages" (
	"id" text PRIMARY KEY NOT NULL,
	"dedupe_key" text NOT NULL,
	"phone" text NOT NULL,
	"template" text NOT NULL,
	"body" text NOT NULL,
	"urgent" boolean DEFAULT false NOT NULL,
	"status" text NOT NULL,
	"channel" text DEFAULT 'whatsapp' NOT NULL,
	"reason" text,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL,
	CONSTRAINT "phone_messages_dedupe_key_unique" UNIQUE("dedupe_key")
);
--> statement-breakpoint
ALTER TABLE "academy_applications" ADD COLUMN "whatsapp_opt_in" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "donations" ADD COLUMN "whatsapp_opt_in" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "whatsapp_mode" text DEFAULT 'off' NOT NULL;--> statement-breakpoint
CREATE INDEX "phone_messages_created_idx" ON "phone_messages" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "phone_messages_phone_idx" ON "phone_messages" USING btree ("phone");