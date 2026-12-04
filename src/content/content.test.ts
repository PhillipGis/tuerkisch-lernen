// Prüft alle Lerninhalte: Struktur, Verweise und Vokalharmonie in Suffix-Übungen.
import { describe, expect, it } from 'vitest'
import { CONTENT, DIALOGUES, FILMS, GRAMMAR, GRAMMATIK_THEMEN, UNITS, VOCAB } from '../lib/content'
import { harmonisiere } from '../lib/turkish'
import type { Exercise } from '../types'

function alleUebungen(): { ort: string; ex: Exercise }[] {
  const out: { ort: string; ex: Exercise }[] = []
  for (const [u, c] of Object.entries(CONTENT)) {
    c.lessons.forEach((l) => l.uebungen.forEach((ex, i) => out.push({ ort: `${l.id}#${i}`, ex })))
    c.test.uebungen.forEach((ex, i) => out.push({ ort: `${u}-test#${i}`, ex }))
  }
  return out
}

/** Themen, deren Lückentexte eine Endung abfragen, die der Vokalharmonie folgt */
const SUFFIX_THEMEN = ['vokalharmonie', 'hoeflichkeit', 'personalendungen', 'verneinung', 'herkunft']

describe('Lerninhalte', () => {
  it('es gibt 12 Einheiten, Einheit 1 und 2 sind verfügbar', () => {
    expect(UNITS).toHaveLength(12)
    expect(CONTENT.u01).toBeDefined()
    expect(CONTENT.u02).toBeDefined()
  })

  it('IDs sind über alle Einheiten hinweg eindeutig', () => {
    const alle = (f: (c: (typeof CONTENT)[string]) => string[]) => Object.values(CONTENT).flatMap(f)
    for (const ids of [
      alle((c) => c.vocab.map((v) => v.id)),
      alle((c) => c.grammar.map((g) => g.id)),
      alle((c) => c.dialogues.map((d) => d.id)),
      alle((c) => c.films.map((f) => f.id)),
      alle((c) => c.lessons.map((l) => l.id)),
    ]) {
      expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([])
    }
  })

  it('Grammatikthemen sind bekannt (für die Statistik)', () => {
    for (const g of GRAMMAR.values()) expect(Object.keys(GRAMMATIK_THEMEN), g.id).toContain(g.thema)
    for (const { ort, ex } of alleUebungen()) if (ex.thema) expect(Object.keys(GRAMMATIK_THEMEN), ort).toContain(ex.thema)
  })

  it('IDs sind eindeutig', () => {
    for (const c of Object.values(CONTENT)) {
      const ids = c.vocab.map((v) => v.id)
      expect(new Set(ids).size).toBe(ids.length)
    }
    const satzIds = Object.values(CONTENT).flatMap((c) => c.lessons.flatMap((l) => l.saetze.map((s) => s.id)))
    expect(new Set(satzIds).size).toBe(satzIds.length)
  })

  it('deutsche Bedeutungen sind eindeutig (wichtig für "Paare finden")', () => {
    const alle = [...VOCAB.values()].map((v) => v.de.toLowerCase())
    const doppelt = alle.filter((d, i) => alle.indexOf(d) !== i)
    expect(doppelt).toEqual([])
  })

  it('jede Vokabel hat Übersetzung und Beispielsatz', () => {
    for (const v of VOCAB.values()) {
      expect(v.tr, v.id).toBeTruthy()
      expect(v.de, v.id).toBeTruthy()
      expect(v.bsp?.tr, v.id).toBeTruthy()
      expect(v.bsp?.de, v.id).toBeTruthy()
    }
  })

  it('jede Vokabel einer Einheit wird in genau einer Lektion eingeführt', () => {
    for (const c of Object.values(CONTENT)) {
      const eingefuehrt = c.lessons.flatMap((l) => l.neu)
      expect(new Set(eingefuehrt).size).toBe(eingefuehrt.length)
      for (const v of c.vocab) expect(eingefuehrt, v.id).toContain(v.id)
      for (const id of eingefuehrt) expect(VOCAB.has(id), id).toBe(true)
    }
  })

  it('Verweise auf Grammatik und Dialoge existieren', () => {
    for (const c of Object.values(CONTENT)) {
      for (const l of c.lessons) {
        if (l.grammatik) expect(GRAMMAR.has(l.grammatik), l.grammatik).toBe(true)
        if (l.dialog) expect(DIALOGUES.has(l.dialog.id), l.dialog.id).toBe(true)
      }
    }
  })

  it('Multiple-Choice: richtiger Index gültig, keine doppelten Optionen', () => {
    for (const { ort, ex } of alleUebungen()) {
      if (ex.typ === 'mc' || ex.typ === 'hoeren') {
        expect(ex.richtig, ort).toBeGreaterThanOrEqual(0)
        expect(ex.richtig, ort).toBeLessThan(ex.optionen.length)
        expect(new Set(ex.optionen).size, ort).toBe(ex.optionen.length)
      }
    }
    for (const d of DIALOGUES.values()) {
      for (const f of d.fragen) expect(f.richtig).toBeLessThan(f.optionen.length)
      for (const z of d.zeilen.filter((x) => x.ich)) expect(z.falsch?.length ?? 0, d.id).toBeGreaterThanOrEqual(1)
    }
  })

  it('Lückentexte: Lösung ist unter den Optionen und folgt der Vokalharmonie', () => {
    for (const { ort, ex } of alleUebungen()) {
      if (ex.typ !== 'luecke') continue
      expect(ex.satz, ort).toContain('___')
      if (ex.optionen) expect(ex.optionen, ort).toContain(ex.loesung)
      if (ex.art === 'wort' || !SUFFIX_THEMEN.includes(ex.thema ?? '')) continue
      // Wort direkt vor der Lücke
      const vorher = ex.satz.split('___')[0].trim().split(/\s+/).pop()!
      // Muster aus der Lösung ableiten: e/a → A, i/ı/u/ü → I, c/ç → C, d/t → D
      const muster = ex.loesung.replace(/[ea]/g, 'A').replace(/[iıuü]/g, 'I').replace(/[cç]/g, 'C').replace(/[dt]/g, 'D')
      expect(harmonisiere(vorher, muster), `${ort}: ${ex.satz} → ${ex.loesung}`).toBe(ex.loesung)
    }
  })

  it('Filmszenen: Verweise stimmen, jede Lektion hat eine, Rollen haben Ablenker', () => {
    for (const c of Object.values(CONTENT)) {
      for (const l of c.lessons) {
        expect(l.film, `${l.id} ohne Filmszene`).toBeTruthy()
        expect(FILMS.has(l.film!), l.film).toBe(true)
      }
    }
    for (const f of FILMS.values()) {
      expect(f.film && f.jahr && f.inspiration, f.id).toBeTruthy()
      expect(f.zeilen.length, f.id).toBeGreaterThanOrEqual(3)
      for (const z of f.zeilen.filter((x) => x.ich)) {
        expect(z.falsch?.length ?? 0, `${f.id}: ${z.tr}`).toBeGreaterThanOrEqual(1)
        expect(z.falsch, f.id).not.toContain(z.tr)
      }
    }
  })

  it('Wörter-ordnen-Übungen haben mindestens 2 Wörter', () => {
    for (const { ort, ex } of alleUebungen()) {
      if (ex.typ === 'ordnen') expect(ex.tr.split(/\s+/).length, ort).toBeGreaterThanOrEqual(2)
    }
  })
})
