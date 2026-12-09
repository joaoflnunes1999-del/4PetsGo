import { buildMissionEvent, googleCalendarUrl, icsFileName, icsFor, missionDays, outlookCalendarUrl } from '../missionEvent';

const event = buildMissionEvent({
  requestId: 'REQ-4K2P',
  service: 'boarding',
  startDate: '2026-12-30',
  days: 3,
  location: '5 avenue Anatole France, 75007 Paris, FR',
  url: 'https://4petsgo.com/request/REQ-4K2P',
  texts: {
    title: '4PetsGo · Garde à domicile · @Ines41',
    lines: ['Mission REQ-4K2P', 'Animaux : Pistache, Moka', false, undefined, 'À ne pas oublier : sa nourriture; ses jouets'],
    alarm: 'Demain : Garde à domicile avec @Ines41',
  },
});

describe('mission calendar event', () => {
  it('spans the mission days as an all-day event, ending the day after', () => {
    expect(event.startDate).toBe('2026-12-30');
    expect(event.endDate).toBe('2027-01-02');
    expect(event.uid).toBe('REQ-4K2P@4petsgo.com');
    expect(event.description).toBe('Mission REQ-4K2P\nAnimaux : Pistache, Moka\nÀ ne pas oublier : sa nourriture; ses jouets');
  });

  it('counts a walk as one day', () => {
    expect(missionDays('dogWalking', 3)).toBe(1);
    expect(missionDays('homeVisits', 2)).toBe(2);
  });

  it('writes a valid .ics with the address, a reminder the day before and escaped text', () => {
    const ics = icsFor(event, new Date(Date.UTC(2026, 11, 9, 8, 5, 3)));
    expect(ics).toContain('BEGIN:VCALENDAR\r\n');
    expect(ics).toContain('DTSTART;VALUE=DATE:20261230\r\n');
    expect(ics).toContain('DTEND;VALUE=DATE:20270102\r\n');
    expect(ics).toContain('DTSTAMP:20261209T080503Z');
    expect(ics).toContain('LOCATION:5 avenue Anatole France\\, 75007 Paris\\, FR');
    expect(ics).toContain('TRIGGER:-PT15H');
    expect(ics.replace(/\r\n /g, '')).toContain('sa nourriture\\; ses jouets');
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
    // Folded at 75 octets.
    for (const line of ics.split('\r\n')) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
  });

  it('builds Google and Outlook links', () => {
    const g = new URL(googleCalendarUrl(event));
    expect(g.hostname).toBe('calendar.google.com');
    expect(g.searchParams.get('dates')).toBe('20261230/20270102');
    expect(g.searchParams.get('location')).toBe('5 avenue Anatole France, 75007 Paris, FR');
    const o = new URL(outlookCalendarUrl(event));
    expect(o.searchParams.get('startdt')).toBe('2026-12-30');
    expect(o.searchParams.get('enddt')).toBe('2027-01-02');
    expect(o.searchParams.get('allday')).toBe('true');
    expect(o.searchParams.get('subject')).toBe('4PetsGo · Garde à domicile · @Ines41');
  });

  it('leaves the location out when the address is not known', () => {
    const e = buildMissionEvent({ requestId: 'R1', service: 'dogWalking', startDate: '2026-12-30', days: 2, url: 'u', texts: { title: 't', lines: [], alarm: 'a' } });
    expect(icsFor(e)).not.toContain('LOCATION');
    expect(new URL(googleCalendarUrl(e)).searchParams.has('location')).toBe(false);
    expect(icsFileName('REQ-4K2P')).toBe('4petsgo-REQ-4K2P.ics');
  });
});
