// The menu's title, in the logo's colours.
export default function PortalWordmark({ roleBadge }: { roleBadge: string }) {
  return (
    <span className="block min-w-0">
      <span className="block font-display text-lg font-bold leading-tight text-brand-dark-2 dark:text-white">
        Cyber <span className="text-brand-red">PolCo</span>
      </span>
      <span className="block truncate text-xs font-medium text-brand-gray dark:text-white/70">{roleBadge}</span>
    </span>
  );
}
