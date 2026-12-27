import type { OwnNumbers, OwnNumberField } from "@/lib/messaging/own-numbers";

type Labels = Record<OwnNumberField, string> & Record<`${OwnNumberField}Hint`, string>;

/** The three "number for this use" inputs. Empty = the main phone number. */
export default function NumberFields({
  numbers,
  main,
  labels,
}: {
  numbers?: OwnNumbers;
  main?: string | null;
  labels: Labels;
}) {
  const fields: OwnNumberField[] = ["momoPhone", "smsPhone", "whatsappPhone"];
  return fields.map((field) => (
    <label key={field} className="block">
      <span className="mb-1 block text-sm font-medium text-brand-dark dark:text-white">{labels[field]}</span>
      <input
        type="tel"
        inputMode="tel"
        name={field}
        defaultValue={numbers?.[field] ?? ""}
        placeholder={main || "+243991234567"}
        className="w-full rounded-lg border border-black/10 px-4 py-2.5 outline-none focus:border-brand-blue dark:border-white/15 dark:bg-white/5 dark:text-white"
      />
      <span className="mt-1 block text-xs text-brand-gray dark:text-white/60">{labels[`${field}Hint`]}</span>
    </label>
  ));
}
