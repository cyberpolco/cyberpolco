CREATE TABLE "client_logos" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"logo" text NOT NULL,
	"website" text,
	"kind" text DEFAULT 'client' NOT NULL,
	"visible" boolean DEFAULT true NOT NULL,
	"display_order" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
INSERT INTO "client_logos" ("id", "name", "logo", "kind", "visible", "display_order") VALUES
	('occ', 'OCC (Kasai-Oriental)', '/images/clients/occ.jpeg', 'client', true, 0),
	('bajaj', 'Bajaj (Mbujimayi)', '/images/clients/bajaj.jpeg', 'client', true, 1),
	('mufasa-safaris-tours', 'Mufasa Safaris & Tours', '/images/clients/mufasa-safaris-tours.png', 'client', true, 2),
	('nganzi-tours', 'Nganzi Tours', '/images/clients/nganzi-tours.jpeg', 'client', true, 3),
	('serenity-wellness', 'Serenity Wellness', '/images/clients/serenity-wellness.jpeg', 'client', true, 4)
ON CONFLICT ("id") DO NOTHING;
