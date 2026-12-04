import { describe, expect, it } from 'vitest'
import { faelligeKarten, MIN_EASE, neueKarte, qualitaetAus, START_EASE, stufe, wiederhole, MAX_INTERVALL } from './srs'

const HEUTE = '2026-12-01'

describe('Spaced Repetition (SM-2)', () => {
  it('erstellt neue Karten sofort fällig', () => {
    const k = neueKarte('vokabel', 'merhaba', 'u01', HEUTE)
    expect(k.id).toBe('v:merhaba')
    expect(k.faellig).toBe(HEUTE)
    expect(k.ease).toBe(START_EASE)
    expect(stufe(k)).toBe('neu')
  })

  it('Intervalle wachsen: 1 → 3 → ~8 Tage bei "Gut"', () => {
    let k = neueKarte('vokabel', 'x', 'u01', HEUTE)
    k = wiederhole(k, 4, HEUTE)
    expect(k.intervall).toBe(1)
    expect(k.faellig).toBe('2026-12-02')
    k = wiederhole(k, 4, k.faellig)
    expect(k.intervall).toBe(3)
    expect(k.faellig).toBe('2026-12-05')
    k = wiederhole(k, 4, k.faellig)
    expect(k.intervall).toBe(Math.round(3 * k.ease))
    expect(k.wiederholungen).toBe(3)
  })

  it('bei "Gut" (4) bleibt der Ease-Faktor gleich', () => {
    const k = wiederhole(neueKarte('vokabel', 'x', 'u01', HEUTE), 4, HEUTE)
    expect(k.ease).toBeCloseTo(START_EASE, 5)
  })

  it('"Leicht" erhöht den Ease-Faktor, "Schwer" senkt ihn', () => {
    const basis = neueKarte('vokabel', 'x', 'u01', HEUTE)
    expect(wiederhole(basis, 5, HEUTE).ease).toBeGreaterThan(START_EASE)
    expect(wiederhole(basis, 3, HEUTE).ease).toBeLessThan(START_EASE)
  })

  it('falsche Antwort setzt die Karte zurück und zählt Fehler', () => {
    let k = neueKarte('vokabel', 'x', 'u01', HEUTE)
    k = wiederhole(k, 4, HEUTE)
    k = wiederhole(k, 4, '2026-12-02')
    k = wiederhole(k, 4, '2026-12-05')
    const vorher = k.ease
    k = wiederhole(k, 1, '2026-12-13')
    expect(k.wiederholungen).toBe(0)
    expect(k.intervall).toBe(1)
    expect(k.faellig).toBe('2026-12-14')
    expect(k.fehler).toBe(1)
    expect(k.ease).toBeLessThan(vorher)
  })

  it('Ease fällt nie unter das Minimum', () => {
    let k = neueKarte('vokabel', 'x', 'u01', HEUTE)
    for (let i = 0; i < 20; i++) k = wiederhole(k, 0, HEUTE)
    expect(k.ease).toBe(MIN_EASE)
  })

  it('Intervall ist nach oben begrenzt', () => {
    let k = neueKarte('vokabel', 'x', 'u01', HEUTE)
    let tag = HEUTE
    for (let i = 0; i < 30; i++) {
      k = wiederhole(k, 5, tag)
      tag = k.faellig
    }
    expect(k.intervall).toBeLessThanOrEqual(MAX_INTERVALL)
    expect(stufe(k)).toBe('sicher')
  })

  it('fällige Karten: überfällige zuerst, Maximum wird eingehalten', () => {
    const a = { ...neueKarte('vokabel', 'a', 'u01', HEUTE), faellig: '2026-11-28' }
    const b = { ...neueKarte('vokabel', 'b', 'u01', HEUTE), faellig: '2026-11-30' }
    const c = { ...neueKarte('vokabel', 'c', 'u01', HEUTE), faellig: '2026-12-05' }
    const r = faelligeKarten([b, c, a], HEUTE)
    expect(r.map((k) => k.ref)).toEqual(['a', 'b'])
    expect(faelligeKarten([b, c, a], HEUTE, 1)).toHaveLength(1)
  })

  it('übersetzt Ergebnisse in SM-2-Qualität', () => {
    expect(qualitaetAus('richtig')).toBe(4)
    expect(qualitaetAus('fast')).toBe(3)
    expect(qualitaetAus('falsch')).toBe(1)
  })

  it('"fast richtig" (3) verlängert das Intervall weniger als "richtig" (4)', () => {
    let k = neueKarte('vokabel', 'x', 'u01', HEUTE)
    k = wiederhole(k, 4, HEUTE)
    k = wiederhole(k, 4, k.faellig)
    const gut = wiederhole(k, 4, k.faellig)
    const schwer = wiederhole(k, 3, k.faellig)
    expect(schwer.intervall).toBeLessThan(gut.intervall)
  })
})
