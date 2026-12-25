const BASE = "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium aria-[current=page]:font-semibold";

const PLAIN =
  "text-brand-gray hover:bg-brand-blue/10 hover:text-brand-blue aria-[current=page]:bg-brand-blue/10 aria-[current=page]:text-brand-blue dark:text-white/60 dark:hover:bg-white/10 dark:hover:text-white dark:aria-[current=page]:bg-white/10 dark:aria-[current=page]:text-white";

// On the logo's black background, in light and dark mode alike.
const BRANDED =
  "text-white/70 hover:bg-white/10 hover:text-white aria-[current=page]:bg-brand-blue aria-[current=page]:text-white";

/** Menu entries, in the sidebar and in the phone menu. */
export const navLinkClass = (branded: boolean) => `${BASE} ${branded ? BRANDED : PLAIN}`;
