-- The French tutor offer had no "who we are", and "how to apply" in English.
-- The page splits the text into sections at these titles (lib/jobs/sections.ts).
UPDATE "jobs" SET "fr" = jsonb_set("fr", '{description}', to_jsonb(
  'QUI SOMMES-NOUS
Frenglify Academy est l''académie de formation et de renforcement des capacités de Cyber PolCo. Nous commençons par l''anglais, en ligne, pour les élèves, les étudiants, les professionnels et les entreprises, à trois niveaux : débutant, intermédiaire et avancé.

Où que vivent nos apprenants, l''anglais vient à eux. Pour y arriver, nous avons besoin de tuteurs partout en RDC.

' || regexp_replace("fr"->>'description', 'HOW TO APPLY.*$', 'COMMENT POSTULER
Postulez sur la page Carrières de cyberpolco.com au plus tard le 26 décembre 2026. Merci d''indiquer votre ville dans la zone « Message » de votre candidature.')
))
WHERE "slug" = 'online-english-tutor-partners'
  AND NOT ("fr" ? 'sections')
  AND "fr"->>'description' NOT LIKE '%QUI SOMMES-NOUS%';
