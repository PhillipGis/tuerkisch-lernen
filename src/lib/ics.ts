// Erzeugt eine Kalenderdatei mit täglich wiederholtem Lern-Termin.
// Funktioniert ohne Server auf iPhone (Apple Kalender) und Android (Google Kalender).
import type { DateStr } from './dates'

export function erinnerungIcs(uhrzeit: string, heute: DateStr, appUrl: string): string {
  const [h, m] = uhrzeit.split(':').map((x) => x.padStart(2, '0'))
  const tag = heute.replace(/-/g, '')
  const start = `${tag}T${h}${m}00`
  const endeMin = Number(m) + 20
  const ende = `${tag}T${String(Number(h) + Math.floor(endeMin / 60)).padStart(2, '0')}${String(endeMin % 60).padStart(2, '0')}00`
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z')
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//tuerkisch-lernen//DE',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:tuerkisch-lernen-${tag}@lern-app`,
    `DTSTAMP:${stamp}`,
    `DTSTART:${start}`,
    `DTEND:${ende}`,
    'RRULE:FREQ=DAILY',
    'SUMMARY:🇹🇷 20 Minuten Türkisch',
    `DESCRIPTION:Kleine Schritte, jeden Tag. Hadi! ${appUrl}`,
    `URL:${appUrl}`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    'DESCRIPTION:Zeit für Türkisch!',
    'TRIGGER:PT0M',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n')
}

export function herunterladen(dateiname: string, inhalt: string, typ: string) {
  const blob = new Blob([inhalt], { type: typ })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = dateiname
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}
