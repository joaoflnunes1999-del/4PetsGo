/**
 * « Ajouter à mon calendrier » for a confirmed mission (founder's request, 09/12/2026): one all-day event per
 * mission, for Apple Calendar and FamilyWall (.ics file), Google Calendar and Outlook (their "new event" links).
 * Each party gets the other party's address (revealed by the server once the mission is confirmed) and, for the
 * Owner of a boarding, the reminder of what to bring for the pet's stay. Pure: texts arrive already translated.
 */
import type { ServiceType } from '@/domain/types';

import { addDays } from './calendar';

export type MissionEvent = {
  uid: string;
  title: string;
  /** First day, YYYY-MM-DD. */
  startDate: string;
  /** Day after the last day (all-day events end exclusively), YYYY-MM-DD. */
  endDate: string;
  location?: string;
  description: string;
  url: string;
  /** Reminder text, shown the day before at 9:00. */
  alarm: string;
};

export type EventTexts = {
  /** Event title, e.g. "4PetsGo · Garde à domicile · @Ines41". */
  title: string;
  /** Lines of the description, already translated, empty ones dropped. */
  lines: (string | undefined | false)[];
  alarm: string;
};

const pad = (n: number) => String(n).padStart(2, '0');

/** Days the mission takes in a calendar: a walk is one day (its number is a count of walks). */
export function missionDays(service: ServiceType, days: number): number {
  return service === 'dogWalking' ? 1 : Math.max(1, days);
}

export function buildMissionEvent(p: {
  requestId: string;
  service: ServiceType;
  startDate: string;
  days: number;
  location?: string;
  url: string;
  texts: EventTexts;
}): MissionEvent {
  return {
    uid: `${p.requestId}@4petsgo.com`,
    title: p.texts.title,
    startDate: p.startDate,
    endDate: addDays(p.startDate, missionDays(p.service, p.days)),
    location: p.location || undefined,
    description: p.texts.lines.filter((l): l is string => !!l).join('\n'),
    url: p.url,
    alarm: p.texts.alarm,
  };
}

const compact = (iso: string) => iso.replace(/-/g, '');

/** RFC 5545 text escaping. */
const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

/** RFC 5545 line folding: lines of at most 75 octets, continued with a space. */
function fold(line: string): string {
  const bytes = new TextEncoder();
  const out: string[] = [];
  let current = '';
  for (const ch of line) {
    if (bytes.encode(current + ch).length > (out.length ? 74 : 75)) {
      out.push(current);
      current = ch;
    } else current += ch;
  }
  out.push(current);
  return out.join('\r\n ');
}

const stamp = (now: Date) =>
  `${now.getUTCFullYear()}${pad(now.getUTCMonth() + 1)}${pad(now.getUTCDate())}T${pad(now.getUTCHours())}${pad(now.getUTCMinutes())}${pad(now.getUTCSeconds())}Z`;

/** The .ics file (Apple Calendar, FamilyWall, any calendar app). */
export function icsFor(e: MissionEvent, now = new Date()): string {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//4PetsGo//Mission//FR',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${e.uid}`,
    `DTSTAMP:${stamp(now)}`,
    `DTSTART;VALUE=DATE:${compact(e.startDate)}`,
    `DTEND;VALUE=DATE:${compact(e.endDate)}`,
    `SUMMARY:${esc(e.title)}`,
    ...(e.location ? [`LOCATION:${esc(e.location)}`] : []),
    `DESCRIPTION:${esc(`${e.description}\n${e.url}`)}`,
    `URL:${e.url}`,
    'TRANSP:TRANSPARENT',
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${esc(e.alarm)}`,
    // All-day event: 15 h before midnight = 9:00 the day before.
    'TRIGGER:-PT15H',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  return lines.map(fold).join('\r\n') + '\r\n';
}

const query = (params: Record<string, string | undefined>) =>
  Object.entries(params)
    .filter(([, v]) => v !== undefined)
    .map(([k, v]) => `${k}=${encodeURIComponent(v!)}`)
    .join('&');

/** Google Calendar's "new event" page, filled in. */
export function googleCalendarUrl(e: MissionEvent): string {
  return `https://calendar.google.com/calendar/render?${query({
    action: 'TEMPLATE',
    text: e.title,
    dates: `${compact(e.startDate)}/${compact(e.endDate)}`,
    details: `${e.description}\n${e.url}`,
    location: e.location,
  })}`;
}

/** Outlook's "new event" page, filled in (Outlook.com; a work account opens the .ics instead). */
export function outlookCalendarUrl(e: MissionEvent): string {
  return `https://outlook.live.com/calendar/0/deeplink/compose?${query({
    allday: 'true',
    subject: e.title,
    startdt: e.startDate,
    enddt: e.endDate,
    body: `${e.description}\n${e.url}`,
    location: e.location,
    path: '/calendar/action/compose',
    rru: 'addevent',
  })}`;
}

export const icsFileName = (requestId: string) => `4petsgo-${requestId.replace(/[^A-Za-z0-9-]/g, '')}.ics`;
