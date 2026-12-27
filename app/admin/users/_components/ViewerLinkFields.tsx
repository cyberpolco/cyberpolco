"use client";

import { useState } from "react";
import { ROLES, ROLE_LABELS, VIEWER_TYPE_LABELS, type Role } from "@/lib/auth/roles";
import type { ViewerType } from "@/lib/db/users";
import type { StarlinkClientOption } from "@/lib/db/starlink";
import type { AcademyEnrollment } from "@/lib/db/academy";
import LinkedRecordSearch from "@/app/admin/_components/LinkedRecordSearch";

export default function ViewerLinkFields({
  defaultRole,
  defaultViewerType,
  defaultLinkedId,
  starlinkClients,
  academyEnrollments,
  onLinkedEmailChange,
  onLinkedNameChange,
}: {
  defaultRole: Role;
  defaultViewerType?: ViewerType | null;
  defaultLinkedId?: string | null;
  starlinkClients: StarlinkClientOption[];
  academyEnrollments: AcademyEnrollment[];
  onLinkedEmailChange?: (email: string) => void;
  onLinkedNameChange?: (name: string) => void;
}) {
  const [role, setRole] = useState<Role>(defaultRole);
  const [viewerType, setViewerType] = useState<ViewerType>(defaultViewerType ?? "starlink_client");

  return (
    <>
      <div>
        <label htmlFor="user-role" className="mb-1 block text-sm font-medium text-brand-dark dark:text-white">
          Role
        </label>
        {/* Student and Client are one role with two types: both are sent. */}
        <input type="hidden" name="role" value={role} />
        {role === "viewer" && <input type="hidden" name="viewerType" value={viewerType} />}
        <select
          id="user-role"
          value={role === "viewer" ? viewerType : role}
          onChange={(e) => {
            const { value } = e.target;
            if (value in VIEWER_TYPE_LABELS) {
              setRole("viewer");
              setViewerType(value as ViewerType);
            } else setRole(value as Role);
          }}
          className="w-full rounded-lg border border-black/10 dark:border-white/15 px-4 py-2.5 outline-none focus:border-brand-blue dark:bg-white/5 dark:text-white"
        >
          {ROLES.filter((r) => r !== "viewer").map((r) => (
            <option key={r} value={r}>
              {ROLE_LABELS[r]}
            </option>
          ))}
          {Object.entries(VIEWER_TYPE_LABELS).map(([type, label]) => (
            <option key={type} value={type}>
              {label}
            </option>
          ))}
        </select>
      </div>

      {role === "viewer" && (
        <>
          <div>
            <label className="mb-1 block text-sm font-medium text-brand-dark dark:text-white">Linked record</label>
            {viewerType === "starlink_client" ? (
              <LinkedRecordSearch
                key="starlink_client"
                name="linkedId"
                defaultValue={defaultLinkedId}
                required
                emptyLabel="Select a Starlink client"
                searchPlaceholder="Search clients..."
                items={starlinkClients.map((c) => ({
                  id: c.id,
                  primary: c.clientId,
                  secondary: c.name,
                  email: c.email,
                }))}
                onSelect={(item) => {
                  onLinkedEmailChange?.(item.email);
                  onLinkedNameChange?.(item.secondary);
                }}
              />
            ) : (
              <LinkedRecordSearch
                key="academy_student"
                name="linkedId"
                defaultValue={defaultLinkedId}
                required
                emptyLabel="Select a student"
                searchPlaceholder="Search students..."
                items={academyEnrollments.map((e) => ({
                  id: e.id,
                  primary: e.studentId,
                  secondary: e.studentName,
                  email: e.email,
                }))}
                onSelect={(item) => {
                  onLinkedEmailChange?.(item.email);
                  onLinkedNameChange?.(item.secondary);
                }}
              />
            )}
          </div>
          {viewerType === "academy_student" && (
            <p className="text-xs text-brand-gray dark:text-white/60">
              Students sign in with a login ID in the form cpcac00126@cyberpolco.com, assigned automatically — the
              Email field above is ignored for them. A new student is emailed their login ID, temporary password and
              proof of registration (PDF) at their personal email.
            </p>
          )}
        </>
      )}
    </>
  );
}
