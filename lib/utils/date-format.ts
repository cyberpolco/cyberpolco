/**
 * The whole site runs on Kinshasa time: dates shown, times typed in forms, and
 * when a day starts. Servers run on UTC and visitors are anywhere, so never use
 * getHours(), getDate() and the like, nor a formatter without `timeZone`.
 */
export const SITE_TIME_ZONE = "Africa/Kinshasa";
// UTC+1 all year: no summer time.
const OFFSET = "+01:00";
const OFFSET_MS = 60 * 60_000;

/** YYYY-MM-DDTHH:mm in Kinshasa. */
function siteDateTime(value: string | Date): string {
  return new Date(new Date(value).getTime() + OFFSET_MS).toISOString().slice(0, 16);
}

/** The day it is in Kinshasa, YYYY-MM-DD. */
export function siteDay(value: string | Date = new Date()): string {
  return siteDateTime(value).slice(0, 10);
}

/** When this day (YYYY-MM-DD) starts in Kinshasa. */
export function startOfSiteDay(day: string): string {
  return new Date(`${day}T00:00:00${OFFSET}`).toISOString();
}

/** Admin-panel date format: DD-MM-YYYY. */
export function formatDate(value: string | Date): string {
  return siteDay(value).split("-").reverse().join("-");
}

/** Admin-panel date+time format: DD-MM-YYYY HH:mm. */
export function formatDateTime(value: string | Date): string {
  return `${formatDate(value)} ${siteDateTime(value).slice(11)}`;
}

/** For <input type="datetime-local">, which has no time zone: it's Kinshasa time. Say so next to it. */
export function toDatetimeLocalValue(iso: string | null): string {
  return iso ? siteDateTime(iso) : "";
}

export function fromDatetimeLocalValue(value: string): string | null {
  return value ? new Date(`${value}${OFFSET}`).toISOString() : null;
}
