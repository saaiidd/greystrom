// Dates shown on the site, one format everywhere (the devlog post's "9 November 2026").
type D = Date | string;
const toDate = (d: D) => (typeof d === "string" ? new Date(`${d}T00:00:00Z`) : d);

/** "11 November 2026" (UTC, so a build anywhere shows the same day). */
export const longDate = (d: D) => toDate(d).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/** "2026-11-11" for <time datetime> and JSON-LD. */
export const isoDate = (d: D) => toDate(d).toISOString().slice(0, 10);
