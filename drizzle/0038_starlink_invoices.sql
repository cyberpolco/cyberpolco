CREATE SEQUENCE "public"."starlink_invoice_number_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 26000 CACHE 1;--> statement-breakpoint
CREATE TABLE "starlink_invoices" (
	"id" text PRIMARY KEY NOT NULL,
	"invoice_number" text NOT NULL,
	"kind" text NOT NULL,
	"proforma" boolean DEFAULT false NOT NULL,
	"client_id" text NOT NULL,
	"site_id" text,
	"locale" text NOT NULL,
	"issue_date" text NOT NULL,
	"due_date" text NOT NULL,
	"period_start" text,
	"period_end" text,
	"lines" jsonb NOT NULL,
	"total_cents" integer NOT NULL,
	"currency" text DEFAULT 'USD' NOT NULL,
	"status" text NOT NULL,
	"paid_at" text,
	"payment_note" text,
	"pawapay_transaction_id" text,
	"note" text,
	"file_url" text,
	"file_name" text,
	"sent_at" text,
	"sent_to" text,
	"created_at" text NOT NULL,
	"created_by" text,
	CONSTRAINT "starlink_invoices_invoice_number_unique" UNIQUE("invoice_number"),
	CONSTRAINT "starlink_invoices_pawapay_transaction_id_unique" UNIQUE("pawapay_transaction_id")
);
--> statement-breakpoint
ALTER TABLE "starlink_clients" ADD COLUMN "address" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "starlink_clients" ADD COLUMN "locale" text DEFAULT 'fr' NOT NULL;