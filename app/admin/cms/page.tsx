import Link from "next/link";
import {
  Home,
  User,
  Layers,
  Briefcase,
  Mail,
  Users,
  Milestone,
  Handshake,
  HandHeart,
  Newspaper,
  PanelBottom,
  Settings,
  ExternalLink,
  ChevronRight,
  type LucideIcon,
} from "lucide-react";
import { requireRole } from "@/lib/auth/rbac";
import { getServices } from "@/lib/db/services";
import { getTeamMembers } from "@/lib/db/team";
import { getAchievements } from "@/lib/db/achievements";
import { getClientLogos } from "@/lib/db/client-logos";

// The single CMS hub, organised like a site builder: every public page with
// the sections you can edit on it (and the collections that feed it), then
// the reusable collections, then site-wide pieces. Every editor URL is
// unchanged — this page only links to them.

type SectionLink = { label: string; href: string };
type PageEntry = {
  label: string;
  path: string;
  description: string;
  icon: LucideIcon;
  editHref: string;
  sections: SectionLink[];
};

const pages: PageEntry[] = [
  {
    label: "Home",
    path: "/",
    description: "The first page visitors see.",
    icon: Home,
    editHref: "/admin/cms/pages/home",
    sections: [
      { label: "Hero, mission, vision & section titles", href: "/admin/cms/pages/home" },
      { label: "Services", href: "/admin/cms/services" },
      { label: "Clients & partners logos", href: "/admin/cms/clients" },
      { label: "Key figures", href: "/admin/cms/pages/home" },
      { label: "Latest articles", href: "/admin/articles" },
    ],
  },
  {
    label: "About",
    path: "/about",
    description: "Company story and the people behind it.",
    icon: User,
    editHref: "/admin/cms/pages/about",
    sections: [
      { label: "Story & leadership", href: "/admin/cms/pages/about" },
      { label: "Team members", href: "/admin/cms/team" },
    ],
  },
  {
    label: "Services",
    path: "/services",
    description: "Everything Cyber PolCo offers.",
    icon: Layers,
    editHref: "/admin/cms/pages/services",
    sections: [
      { label: "Intro text", href: "/admin/cms/pages/services" },
      { label: "Service list & detail pages", href: "/admin/cms/services" },
    ],
  },
  {
    label: "Achievements",
    path: "/achievements",
    description: "Milestone timeline.",
    icon: Milestone,
    editHref: "/admin/cms/achievements",
    sections: [{ label: "Milestones", href: "/admin/cms/achievements" }],
  },
  {
    label: "Donate",
    path: "/donate",
    description: "Donation page, paid by mobile money.",
    icon: HandHeart,
    editHref: "/admin/cms/pages/donate",
    sections: [
      { label: "Headline & impact cards", href: "/admin/cms/pages/donate" },
      { label: "Thank-you email", href: "/admin/templates/donation_thanks/edit" },
      { label: "Donations & supporters wall", href: "/admin/donations" },
    ],
  },
  {
    label: "Careers",
    path: "/careers",
    description: "Open positions and hiring.",
    icon: Briefcase,
    editHref: "/admin/cms/pages/careers",
    sections: [
      { label: "Intro text", href: "/admin/cms/pages/careers" },
      { label: "Job openings", href: "/admin/jobs" },
    ],
  },
  {
    label: "Contact",
    path: "/contact",
    description: "Get-in-touch form and offices.",
    icon: Mail,
    editHref: "/admin/cms/pages/contact",
    sections: [
      { label: "Intro text", href: "/admin/cms/pages/contact" },
      { label: "Office addresses", href: "/admin/cms/footer" },
      { label: "Messages received", href: "/admin/inquiries" },
    ],
  },
];

const card =
  "rounded-2xl border border-black/5 bg-white transition-shadow hover:shadow-md dark:border-white/10 dark:bg-brand-dark-2";
const iconTile = "flex h-10 w-10 flex-none items-center justify-center rounded-xl bg-brand-blue/10 text-brand-blue";
const groupHeading = "text-sm font-semibold uppercase tracking-wide text-brand-gray dark:text-white/60";

export default async function CmsHubPage() {
  await requireRole(["super_admin", "content_editor"]);

  const [services, team, achievements, logos] = await Promise.all([
    getServices(),
    getTeamMembers(),
    getAchievements(),
    getClientLogos(),
  ]);

  const collections: { label: string; href: string; icon: LucideIcon; count: string; description: string }[] = [
    {
      label: "Services",
      href: "/admin/cms/services",
      icon: Layers,
      count: `${services.length} services`,
      description: "Shown on Home and Services, each with its own page.",
    },
    {
      label: "Clients & partners",
      href: "/admin/cms/clients",
      icon: Handshake,
      count: `${logos.filter((l) => l.visible).length} of ${logos.length} shown`,
      description: "The scrolling logo strip on the homepage.",
    },
    {
      label: "Team",
      href: "/admin/cms/team",
      icon: Users,
      count: `${team.length} members`,
      description: "Shown on the About page.",
    },
    {
      label: "Achievements",
      href: "/admin/cms/achievements",
      icon: Milestone,
      count: `${achievements.length} milestones`,
      description: "The Achievements timeline.",
    },
    {
      label: "Articles",
      href: "/admin/articles",
      icon: Newspaper,
      count: "Blog",
      description: "Posts, drafts and scheduled publishing.",
    },
  ];

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-brand-dark dark:text-white">Website content</h1>
          <p className="mt-1 text-brand-gray dark:text-white/60">
            Pick a page to edit what&apos;s on it. Changes go live without a redeploy.
          </p>
        </div>
        <a
          href="/"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-2 rounded-full border border-black/10 px-4 py-2 text-sm font-semibold text-brand-dark dark:border-white/15 dark:text-white"
        >
          <ExternalLink size={16} /> View site
        </a>
      </div>

      <h2 className={`mt-8 ${groupHeading}`}>Pages</h2>
      <div className="mt-4 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {pages.map((p) => {
          const Icon = p.icon;
          return (
            <div key={p.label} className={`${card} flex flex-col p-5`}>
              <Link href={p.editHref} className="flex items-start gap-3">
                <div className={iconTile}>
                  <Icon size={20} />
                </div>
                <div className="min-w-0">
                  <h3 className="font-semibold text-brand-dark dark:text-white">{p.label}</h3>
                  <p className="text-xs text-brand-gray dark:text-white/50">{p.path}</p>
                  <p className="mt-1 text-sm text-brand-gray dark:text-white/60">{p.description}</p>
                </div>
              </Link>
              <ul className="mt-4 divide-y divide-black/5 border-t border-black/5 dark:divide-white/10 dark:border-white/10">
                {p.sections.map((s) => (
                  <li key={s.label}>
                    <Link
                      href={s.href}
                      className="flex items-center justify-between py-2 text-sm text-brand-dark hover:text-brand-blue dark:text-white/80 dark:hover:text-white"
                    >
                      {s.label}
                      <ChevronRight size={14} className="text-brand-gray" />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>

      <h2 className={`mt-10 ${groupHeading}`}>Collections</h2>
      <p className="mt-1 text-sm text-brand-gray dark:text-white/60">
        Lists of items you add, reorder, hide or remove.
      </p>
      <div className="mt-4 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {collections.map((c) => {
          const Icon = c.icon;
          return (
            <Link key={c.href} href={c.href} className={`${card} flex items-start gap-3 p-5`}>
              <div className={iconTile}>
                <Icon size={20} />
              </div>
              <div>
                <h3 className="font-semibold text-brand-dark dark:text-white">{c.label}</h3>
                <p className="text-xs font-medium text-brand-blue">{c.count}</p>
                <p className="mt-1 text-sm text-brand-gray dark:text-white/60">{c.description}</p>
              </div>
            </Link>
          );
        })}
      </div>

      <h2 className={`mt-10 ${groupHeading}`}>Site-wide</h2>
      <div className="mt-4 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        <Link href="/admin/cms/footer" className={`${card} flex items-start gap-3 p-5`}>
          <div className={iconTile}>
            <PanelBottom size={20} />
          </div>
          <div>
            <h3 className="font-semibold text-brand-dark dark:text-white">Footer &amp; offices</h3>
            <p className="mt-1 text-sm text-brand-gray dark:text-white/60">Tagline and office contact details.</p>
          </div>
        </Link>
        <Link href="/admin/cms/settings" className={`${card} flex items-start gap-3 p-5`}>
          <div className={iconTile}>
            <Settings size={20} />
          </div>
          <div>
            <h3 className="font-semibold text-brand-dark dark:text-white">Social links</h3>
            <p className="mt-1 text-sm text-brand-gray dark:text-white/60">Facebook, LinkedIn, TikTok and more.</p>
          </div>
        </Link>
      </div>
    </div>
  );
}
