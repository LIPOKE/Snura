/** Generovanie iCalendar (RFC 5545) pre odber podujatí. */

export type IcalEvent = {
  uid: string;
  title: string;
  starts: string; // ISO
  ends: string | null;
  location?: string | null;
  description?: string | null;
  url?: string | null;
  updated?: string | null;
};

export function icalEscape(text: string): string {
  return text.replace(/\\/g, "\\\\").replace(/;/g, "\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

/** UTC v tvare 20270115T180000Z. */
export function icalDate(iso: string): string {
  return new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

/** Zalomenie riadkov na 75 oktetov (UTF-8), pokračovanie začína medzerou. */
export function foldLine(line: string): string {
  const enc = new TextEncoder();
  if (enc.encode(line).length <= 75) return line;
  const parts: string[] = [];
  let cur = "";
  let curLen = 0;
  for (const ch of line) {
    const len = enc.encode(ch).length;
    const limit = parts.length === 0 ? 75 : 74; // pokračovací riadok má úvodnú medzeru
    if (curLen + len > limit) {
      parts.push(cur);
      cur = "";
      curLen = 0;
    }
    cur += ch;
    curLen += len;
  }
  parts.push(cur);
  return parts.join("\r\n ");
}

export function buildCalendar(name: string, events: IcalEvent[], now = new Date()): string {
  const stamp = icalDate(now.toISOString());
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Snura//Kalendar//SK",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${icalEscape(name)}`,
    "X-WR-TIMEZONE:Europe/Bratislava",
    "REFRESH-INTERVAL;VALUE=DURATION:PT1H",
  ];
  for (const e of events) {
    const ends = e.ends ?? new Date(new Date(e.starts).getTime() + 2 * 3_600_000).toISOString();
    lines.push(
      "BEGIN:VEVENT",
      `UID:${e.uid}`,
      `DTSTAMP:${stamp}`,
      `DTSTART:${icalDate(e.starts)}`,
      `DTEND:${icalDate(ends)}`,
      `SUMMARY:${icalEscape(e.title)}`,
    );
    if (e.updated) lines.push(`LAST-MODIFIED:${icalDate(e.updated)}`);
    if (e.location) lines.push(`LOCATION:${icalEscape(e.location)}`);
    if (e.description) lines.push(`DESCRIPTION:${icalEscape(e.description)}`);
    if (e.url) lines.push(`URL:${e.url}`);
    lines.push("END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return lines.map(foldLine).join("\r\n") + "\r\n";
}
