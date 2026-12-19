CREATE TABLE "article_subscribers" (
	"id" text PRIMARY KEY NOT NULL,
	"email" text NOT NULL,
	"locale" text NOT NULL,
	"status" text NOT NULL,
	"token" text NOT NULL,
	"created_at" text NOT NULL,
	"confirmed_at" text,
	"unsubscribed_at" text,
	CONSTRAINT "article_subscribers_email_unique" UNIQUE("email"),
	CONSTRAINT "article_subscribers_token_unique" UNIQUE("token")
);
--> statement-breakpoint
ALTER TABLE "articles" ADD COLUMN "notify_subscribers" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "articles" ADD COLUMN "notified_at" text;--> statement-breakpoint
ALTER TABLE "articles" ADD COLUMN "notified_count" integer;