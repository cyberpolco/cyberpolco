import Link from "next/link";
import { requireRole } from "@/lib/auth/rbac";
import { getBlockBoth } from "@/lib/content/blocks";
import { updateDonatePageAction } from "@/lib/actions/content";
import SubmitButton from "@/app/admin/_components/SubmitButton";
import { TextInput, TextArea, ContentSection, LocaleColumn } from "@/app/admin/cms/_components/Fields";
import BackLink from "@/app/admin/_components/BackLink";
import PendingContentBanner from "@/app/admin/cms/_components/PendingContentBanner";

const IMPACT_ITEMS = [1, 2, 3] as const;

export default async function DonatePageContentPage({
  searchParams,
}: {
  searchParams: Promise<{ pending?: string }>;
}) {
  await requireRole(["super_admin", "content_editor"]);
  const { pending } = await searchParams;
  const [hero, impact] = await Promise.all([getBlockBoth("donate.hero"), getBlockBoth("donate.impact")]);

  return (
    <div>
      <BackLink href="/admin/cms" label="Back to CMS" />
      <PendingContentBanner targetId="donate" pending={pending} />

      <h1 className="mt-4 text-2xl font-bold text-brand-dark dark:text-white">Donate page</h1>
      <p className="mt-1 text-brand-gray dark:text-white/60">
        The headline and the three &quot;what your support makes possible&quot; cards. The thank-you email is edited
        under <Link href="/admin/templates" className="font-semibold text-brand-blue">Templates</Link>; gifts and the
        supporters wall under <Link href="/admin/donations" className="font-semibold text-brand-blue">Donations</Link>.
      </p>

      <form action={updateDonatePageAction} className="mt-8 space-y-6">
        <ContentSection title="Hero">
          <LocaleColumn label="Français">
            <TextInput name="hero_eyebrow_fr" label="Sur-titre" defaultValue={hero.fr.eyebrow} />
            <TextInput name="hero_title_fr" label="Titre" defaultValue={hero.fr.title} />
            <TextArea name="hero_subtitle_fr" label="Sous-titre" defaultValue={hero.fr.subtitle} />
          </LocaleColumn>
          <LocaleColumn label="English">
            <TextInput name="hero_eyebrow_en" label="Eyebrow" defaultValue={hero.en.eyebrow} />
            <TextInput name="hero_title_en" label="Title" defaultValue={hero.en.title} />
            <TextArea name="hero_subtitle_en" label="Subtitle" defaultValue={hero.en.subtitle} />
          </LocaleColumn>
        </ContentSection>

        <ContentSection title="Impact cards">
          <LocaleColumn label="Français">
            <TextInput name="impact_title_fr" label="Titre de la section" defaultValue={impact.fr.title} />
            {IMPACT_ITEMS.map((n) => (
              <div key={n} className="space-y-2 rounded-xl border border-black/5 p-3 dark:border-white/10">
                <TextInput name={`impact_item${n}Title_fr`} label={`Carte ${n} — titre`} defaultValue={impact.fr[`item${n}Title`]} />
                <TextArea name={`impact_item${n}Body_fr`} label={`Carte ${n} — texte`} defaultValue={impact.fr[`item${n}Body`]} rows={2} />
              </div>
            ))}
          </LocaleColumn>
          <LocaleColumn label="English">
            <TextInput name="impact_title_en" label="Section title" defaultValue={impact.en.title} />
            {IMPACT_ITEMS.map((n) => (
              <div key={n} className="space-y-2 rounded-xl border border-black/5 p-3 dark:border-white/10">
                <TextInput name={`impact_item${n}Title_en`} label={`Card ${n} — title`} defaultValue={impact.en[`item${n}Title`]} />
                <TextArea name={`impact_item${n}Body_en`} label={`Card ${n} — text`} defaultValue={impact.en[`item${n}Body`]} rows={2} />
              </div>
            ))}
          </LocaleColumn>
        </ContentSection>

        <SubmitButton>Save</SubmitButton>
      </form>
    </div>
  );
}
