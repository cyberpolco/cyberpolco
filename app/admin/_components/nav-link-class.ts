const BASE = "flex items-center gap-3 [&>svg]:shrink-0 rounded-lg px-3 py-2 text-sm font-medium aria-[current=page]:font-semibold";

/** Menu entries, in the sidebar and in the phone menu. The current page is in solid logo blue. */
export const navLinkClass = `${BASE} text-brand-dark-2 hover:bg-brand-blue/10 hover:text-brand-blue aria-[current=page]:bg-brand-blue aria-[current=page]:text-white dark:text-white/70 dark:hover:bg-white/10 dark:hover:text-white`;

/** Entries this person has no clearance for: clickable, to say so. */
export const lockedNavClass = `${BASE} w-full text-left text-brand-gray/60 hover:bg-black/5 dark:text-white/35 dark:hover:bg-white/5`;
