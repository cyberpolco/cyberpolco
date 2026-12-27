ALTER TABLE "phone_messages" ADD COLUMN "sms_id" text;--> statement-breakpoint
ALTER TABLE "phone_messages" ADD COLUMN "sms_status" text;--> statement-breakpoint
ALTER TABLE "phone_messages" ADD CONSTRAINT "phone_messages_sms_id_unique" UNIQUE("sms_id");