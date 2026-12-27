-- Student IDs made from names like "Émilie" got the accented letter. New ones
-- use plain A-Z (studentIdInitial in lib/content/academy-options.ts); this
-- corrects the existing ones everywhere they're stored. If the plain ID is
-- already someone else's, the next free number (a multiple of 3) is used.
DO $$
DECLARE
  old_id text;
  new_id text;
  seq int;
BEGIN
  FOR old_id IN
    SELECT "student_id" FROM "academy_enrollments" WHERE "student_id" ~ '[^A-Za-z0-9]'
    UNION
    SELECT "student_id" FROM "academy_applications" WHERE "student_id" ~ '[^A-Za-z0-9]'
    ORDER BY 1
  LOOP
    new_id := translate(normalize(old_id, NFC),
      'ÀÁÂÃÄÅÆÇÈÉÊËÌÍÎÏÐÑÒÓÔÕÖØŒÙÚÛÜÝŸŠŽŁ',
      'AAAAAAACEEEEIIIIDNOOOOOOOUUUUYYSZL');
    -- Anything else that isn't a letter or digit is left for a person to fix.
    CONTINUE WHEN new_id !~ '^CPC[0-9]{2}[A-Z][0-9]{2}[A-Z][0-9]{3}$';

    seq := right(new_id, 3)::int;
    WHILE EXISTS (SELECT 1 FROM "academy_enrollments" WHERE "student_id" = new_id)
       OR EXISTS (SELECT 1 FROM "academy_applications" WHERE "student_id" = new_id)
       OR EXISTS (SELECT 1 FROM "academy_learner_profiles" WHERE "student_id" = new_id)
       OR EXISTS (SELECT 1 FROM "academy_referral_codes" WHERE "student_id" = new_id)
    LOOP
      seq := (seq / 3 + 1) * 3;
      IF seq > 999 THEN RAISE EXCEPTION 'No Student ID left for %', old_id; END IF;
      new_id := left(new_id, 9) || lpad(seq::text, 3, '0');
    END LOOP;

    UPDATE "academy_enrollments" SET "student_id" = new_id WHERE "student_id" = old_id;
    UPDATE "academy_applications" SET "student_id" = new_id WHERE "student_id" = old_id;
    UPDATE "academy_learner_profiles" SET "student_id" = new_id WHERE "student_id" = old_id;
    UPDATE "academy_referral_codes" SET "student_id" = new_id WHERE "student_id" = old_id;
    UPDATE "academy_referrals" SET "referrer_student_id" = new_id WHERE "referrer_student_id" = old_id;
    UPDATE "academy_referrals" SET "referred_student_id" = new_id WHERE "referred_student_id" = old_id;
    UPDATE "academy_certificates" SET "student_id" = new_id WHERE "student_id" = old_id;
  END LOOP;
END $$;
