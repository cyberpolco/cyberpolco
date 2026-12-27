import Image from "next/image";
import {
  SECURITY_POLICY_APPROVED_BY,
  SECURITY_POLICY_EFFECTIVE,
  SECURITY_POLICY_SECTIONS,
  SECURITY_POLICY_VERSION,
} from "@/lib/policy/security-policy";

export default function PolicyDocument({ children }: { children: React.ReactNode }) {
  return (
    <article className="mx-auto w-full max-w-3xl rounded-2xl border border-black/5 bg-white p-6 shadow-sm sm:p-10 dark:border-white/10 dark:bg-brand-dark-2">
      <header className="flex items-center gap-4 border-b border-black/10 pb-6 dark:border-white/10">
        <Image src="/images/logo-mark.png" alt="Cyber PolCo" width={64} height={64} className="h-14 w-14 object-contain" />
        <div>
          <h1 className="font-display text-xl font-bold text-brand-dark sm:text-2xl dark:text-white">
            Information Security Policy
          </h1>
          <p className="mt-1 text-xs text-brand-gray dark:text-white/60">
            Version {SECURITY_POLICY_VERSION} · Effective {SECURITY_POLICY_EFFECTIVE} · Approved by{" "}
            {SECURITY_POLICY_APPROVED_BY}
          </p>
        </div>
      </header>
      <ol className="mt-6 space-y-5">
        {SECURITY_POLICY_SECTIONS.map(({ title, body }, i) => (
          <li key={title}>
            <h2 className="text-sm font-bold text-brand-dark dark:text-white">
              {i + 1}. {title}
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-brand-gray dark:text-white/70">{body}</p>
          </li>
        ))}
      </ol>
      {children}
    </article>
  );
}
