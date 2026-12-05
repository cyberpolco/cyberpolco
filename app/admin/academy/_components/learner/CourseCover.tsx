// A colourful cover band for a course card, so courses are easy to tell
// apart at a glance without needing uploaded artwork. The hue is derived
// from the course id, so it stays the same everywhere.
const GRADIENTS = [
  "from-brand-blue to-[#8b5cf6]",
  "from-brand-red to-brand-yellow",
  "from-[#0ea5e9] to-brand-blue",
  "from-[#10b981] to-[#0ea5e9]",
  "from-brand-yellow to-brand-red",
  "from-brand-dark-2 to-brand-blue",
];

function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

export default function CourseCover({
  seed,
  title,
  className = "h-20",
  children,
}: {
  seed: string;
  title: string;
  className?: string;
  children?: React.ReactNode;
}) {
  const initials = title
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
  return (
    <div className={`relative overflow-hidden bg-gradient-to-br ${GRADIENTS[hash(seed) % GRADIENTS.length]} ${className}`}>
      <span
        aria-hidden="true"
        className="absolute -bottom-3 right-3 select-none font-display text-6xl font-black text-white/20"
      >
        {initials}
      </span>
      {children}
    </div>
  );
}
