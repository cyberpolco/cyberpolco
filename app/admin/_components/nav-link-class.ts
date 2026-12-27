const BASE = "flex items-center gap-3 [&>svg]:shrink-0 rounded-lg px-3 py-2 text-sm font-medium aria-[current=page]:font-semibold";

const PLAIN =
  "text-brand-gray hover:bg-brand-blue/10 hover:text-brand-blue aria-[current=page]:bg-brand-blue/10 aria-[current=page]:text-brand-blue dark:text-white/60 dark:hover:bg-white/10 dark:hover:text-white dark:aria-[current=page]:bg-white/10 dark:aria-[current=page]:text-white";

// The current page in solid logo blue.
const BRANDED =
  "text-brand-dark-2 hover:bg-brand-blue/10 hover:text-brand-blue aria-[current=page]:bg-brand-blue aria-[current=page]:text-white dark:text-white/70 dark:hover:bg-white/10 dark:hover:text-white";

/** Entries this person has no clearance for: clickable, to say so. */
export const lockedNavClass = `${BASE} w-full text-left text-brand-gray/60 hover:bg-black/5 dark:text-white/35 dark:hover:bg-white/5`;

/** Menu entries, in the sidebar and in the phone menu. */
export const navLinkClass = (branded: boolean) => `${BASE} ${branded ? BRANDED : PLAIN}`;
