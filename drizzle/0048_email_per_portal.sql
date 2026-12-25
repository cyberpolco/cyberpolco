ALTER TABLE "users" DROP CONSTRAINT "users_email_unique";--> statement-breakpoint
CREATE UNIQUE INDEX "users_staff_email" ON "users" USING btree ("email") WHERE "users"."role" <> 'viewer';--> statement-breakpoint
CREATE UNIQUE INDEX "users_viewer_email" ON "users" USING btree ("email") WHERE "users"."role" = 'viewer';