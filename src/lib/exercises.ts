// Erzeugt Übungen automatisch aus Vokabeln und Sätzen.
import type { Exercise, Satz, Vocab } from '../types'
import { pick, sample } from './random'

/** Text ohne Platzhalter "…" fürs Abtippen */
export function ohneAuslassung(s: string): string {
  return s.replace(/\s*…\s*/g, ' ').trim()
}

function ablenker<T>(pool: T[], n: number, schluessel: (x: T) => string, ausschluss: string[]): string[] {
  const aus = new Set(ausschluss.map((a) => a.toLowerCase()))
  const kandidaten = [...new Set(pool.map(schluessel))].filter((k) => !aus.has(k.toLowerCase()))
  return sample(kandidaten, n)
}

/**
 * Übung für eine Vokabel. Je öfter sie schon gewusst wurde (stufe),
 * desto schwieriger: erkennen → hören → selbst schreiben.
 */
export function vokabelUebung(v: Vocab, stufe: number, pool: Vocab[]): Exercise {
  const andere = pool.filter((p) => p.id !== v.id)
  const mcTrDe = (): Exercise => ({
    typ: 'mc',
    frage: 'Was bedeutet das?',
    tr: v.tr,
    optionen: [v.de, ...ablenker(andere, 3, (p) => p.de, [v.de])],
    richtig: 0,
  })
  const mcDeTr = (): Exercise => ({
    typ: 'mc',
    frage: `Wie sagt man „${v.de}“?`,
    optionen: [v.tr, ...ablenker(andere, 3, (p) => p.tr, [v.tr])],
    richtig: 0,
    optionenTr: true,
  })
  const hoeren = (): Exercise => ({
    typ: 'hoeren',
    tr: ohneAuslassung(v.tr),
    frage: 'Was bedeutet das Wort, das du hörst?',
    optionen: [v.de, ...ablenker(andere, 3, (p) => p.de, [v.de])],
    richtig: 0,
  })
  const schreiben = (): Exercise => ({
    typ: 'uebersetzen',
    richtung: 'de-tr',
    frage: v.de,
    antworten: [ohneAuslassung(v.tr), ...(v.trAlt ?? [])],
  })
  const diktat = (): Exercise => ({ typ: 'diktat', tr: ohneAuslassung(v.tr), trAlt: v.trAlt, de: v.de })
  const karte = (): Exercise => ({ typ: 'karteikarte', vocabId: v.id, richtung: pick(['tr-de', 'de-tr'] as const) })

  if (stufe <= 0) return pick([mcTrDe, hoeren])()
  if (stufe === 1) return pick([mcDeTr, hoeren, mcTrDe])()
  if (stufe === 2) return pick([mcDeTr, schreiben, karte])()
  return pick([schreiben, diktat, karte, schreiben])()
}

/** Übung für einen ganzen Satz. */
export function satzUebung(s: Satz, stufe: number, pool: Satz[]): Exercise {
  const andere = pool.filter((p) => p.id !== s.id)
  const extraWoerter = sample(
    andere.flatMap((p) => woerter(p.tr)),
    2,
  ).filter((w) => !woerter(s.tr).some((x) => x.toLowerCase() === w.toLowerCase()))
  const ordnen = (): Exercise => ({ typ: 'ordnen', de: s.de, tr: s.tr, trAlt: s.trAlt, extra: extraWoerter.slice(0, 1) })
  const deTr = (): Exercise => ({ typ: 'uebersetzen', richtung: 'de-tr', frage: s.de, antworten: [s.tr, ...(s.trAlt ?? [])] })
  const trDe = (): Exercise => ({ typ: 'uebersetzen', richtung: 'tr-de', frage: s.tr, antworten: [s.de, ...(s.deAlt ?? [])] })
  const diktat = (): Exercise => ({ typ: 'diktat', tr: s.tr, trAlt: s.trAlt, de: s.de })
  const nachsprechen = (): Exercise => ({ typ: 'nachsprechen', tr: s.tr, de: s.de })

  if (stufe <= 0) return pick([ordnen, trDe])()
  if (stufe === 1) return pick([ordnen, trDe, nachsprechen])()
  return pick([deTr, diktat, deTr, nachsprechen])()
}

/** Satz in Wörter zerlegen (Satzzeichen bleiben am Wort) */
export function woerter(satz: string): string[] {
  return satz.split(/\s+/).filter(Boolean)
}
