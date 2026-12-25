import Image from "next/image";

// The menu's title. The learner and teacher portals show the logo and use its
// colours; other roles keep the plain text.
export default function PortalWordmark({ roleBadge, branded }: { roleBadge: string; branded: boolean }) {
  if (!branded) {
    return (
      <span className="font-display text-lg font-bold text-brand-dark dark:text-white">
        Cyber PolCo <span className="text-brand-red">{roleBadge}</span>
      </span>
    );
  }
  return (
    <span className="flex min-w-0 items-center gap-3">
      <Image src="/images/logo-mark.png" alt="" width={44} height={44} className="shrink-0 rounded-full" />
      <span className="min-w-0">
        <span className="block font-display text-lg font-bold leading-tight text-brand-dark-2 dark:text-white">
          Cyber <span className="text-brand-red">PolCo</span>
        </span>
        <span className="block truncate text-xs font-medium text-brand-gray dark:text-white/70">{roleBadge}</span>
      </span>
    </span>
  );
}
