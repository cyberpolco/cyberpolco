"use client";

import { useState } from "react";
import Image from "next/image";
import { upsertClientLogoAction } from "@/lib/actions/client-logos";
import SubmitButton from "@/app/admin/_components/SubmitButton";
import BlobFileField from "@/app/admin/_components/BlobFileField";
import type { ClientLogo } from "@/lib/db/client-logos";

const inputClass =
  "w-full rounded-lg border border-black/10 dark:border-white/15 px-4 py-2.5 dark:bg-white/5 dark:text-white";
const labelClass = "mb-1 block text-sm font-medium text-brand-dark dark:text-white";
const hintClass = "mt-1 text-xs text-brand-gray dark:text-white/60";

export default function ClientLogoForm({ logo }: { logo?: ClientLogo }) {
  const [image, setImage] = useState(logo?.logo || "");
  const [name, setName] = useState(logo?.name || "");

  return (
    <form action={upsertClientLogoAction} className="grid gap-8 lg:grid-cols-[1fr_320px]">
      <input type="hidden" name="originalId" value={logo?.id || ""} />

      <div className="space-y-6 rounded-2xl border border-black/5 bg-white p-6 dark:border-white/10 dark:bg-brand-dark-2">
        <div>
          <label className={labelClass}>Logo image</label>
          <BlobFileField
            kind="client-logo"
            name="logo"
            accept="image/jpeg,image/png,image/webp"
            value={image}
            onChange={setImage}
            className="w-full rounded-lg border border-black/10 px-4 py-2.5 text-sm dark:border-white/15 dark:bg-white/5 dark:text-white"
          />
          <p className={hintClass}>
            PNG, JPG or WebP, up to 5 MB. A wide logo on a white or transparent background looks best.
            {logo && " Leave blank to keep the current logo."}
          </p>
        </div>

        <div>
          <label className={labelClass}>Organisation name</label>
          <input name="name" value={name} onChange={(e) => setName(e.target.value)} required className={inputClass} />
          <p className={hintClass}>Shown under the logo and used as its alt text.</p>
        </div>

        <div className="grid gap-6 sm:grid-cols-2">
          <div>
            <label className={labelClass}>Type</label>
            <select name="kind" defaultValue={logo?.kind || "client"} className={inputClass}>
              <option value="client">Client</option>
              <option value="partner">Partner</option>
            </select>
          </div>
          <div>
            <label className={labelClass}>Website (optional)</label>
            <input
              name="website"
              type="text"
              inputMode="url"
              placeholder="example.com"
              defaultValue={logo?.website || ""}
              className={inputClass}
            />
            <p className={hintClass}>If set, the logo links to it.</p>
          </div>
        </div>

        {logo && (
          <div className="sm:w-1/2">
            <label className={labelClass}>Position</label>
            <input type="number" name="displayOrder" defaultValue={logo.displayOrder} className={inputClass} />
            <p className={hintClass}>Lower numbers appear first. You can also use the arrows on the list.</p>
          </div>
        )}

        <label className="flex items-center gap-3 text-sm text-brand-dark dark:text-white">
          <input
            type="checkbox"
            name="visible"
            defaultChecked={logo ? logo.visible : true}
            className="h-4 w-4 accent-brand-red"
          />
          Show on the website
        </label>

        <SubmitButton>{logo ? "Save changes" : "Add logo"}</SubmitButton>
      </div>

      {/* Live preview, styled like the homepage strip */}
      <aside>
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-brand-gray dark:text-white/60">
          Preview
        </p>
        <div className="flex flex-col items-center gap-3 rounded-2xl bg-brand-dark p-6">
          <div className="flex h-28 w-full items-center justify-center rounded-2xl bg-white p-3 shadow-sm">
            {image ? (
              <Image src={image} alt="" width={200} height={96} className="h-24 w-auto object-contain" />
            ) : (
              <span className="text-xs text-brand-gray">No logo yet</span>
            )}
          </div>
          <p className="text-center text-sm font-medium text-white/80">{name || "Organisation name"}</p>
        </div>
      </aside>
    </form>
  );
}
