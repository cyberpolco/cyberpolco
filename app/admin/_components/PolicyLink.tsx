"use client";

import AdminNavLink from "./AdminNavLink";
import { SECURITY_POLICY_PATH } from "@/lib/policy/security-policy";

export default function PolicyLink({ onClick }: { onClick?: () => void }) {
  return (
    <AdminNavLink
      href={SECURITY_POLICY_PATH}
      onClick={onClick}
      className="mb-1 block text-center text-[11px] text-brand-gray underline dark:text-white/50"
    >
      Information Security Policy
    </AdminNavLink>
  );
}
