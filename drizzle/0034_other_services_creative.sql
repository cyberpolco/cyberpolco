-- Adds the creative/digital offering to the existing "Other services" entry.
-- Append-only: existing bullets, name, tagline and description (including
-- any edits made in the CMS) are left untouched, and a bullet that's already
-- present is not added twice. No-op if the entry was deleted.
UPDATE "services"
SET "fr" = jsonb_set(
  "fr", '{bullets}',
  COALESCE("fr"->'bullets', '[]'::jsonb) || COALESCE((
    SELECT jsonb_agg(b ORDER BY ord)
    FROM jsonb_array_elements('["Production média","Photographie","Vidéographie","Community management (gestion des réseaux sociaux)","Design graphique","Conception et développement de sites web"]'::jsonb) WITH ORDINALITY AS t(b, ord)
    WHERE NOT COALESCE("fr"->'bullets', '[]'::jsonb) @> jsonb_build_array(b)
  ), '[]'::jsonb)
)
WHERE "slug" = 'other-services';
--> statement-breakpoint
UPDATE "services"
SET "en" = jsonb_set(
  "en", '{bullets}',
  COALESCE("en"->'bullets', '[]'::jsonb) || COALESCE((
    SELECT jsonb_agg(b ORDER BY ord)
    FROM jsonb_array_elements('["Media production","Photography","Videography","Community management","Graphic design","Web design and development"]'::jsonb) WITH ORDINALITY AS t(b, ord)
    WHERE NOT COALESCE("en"->'bullets', '[]'::jsonb) @> jsonb_build_array(b)
  ), '[]'::jsonb)
)
WHERE "slug" = 'other-services';
