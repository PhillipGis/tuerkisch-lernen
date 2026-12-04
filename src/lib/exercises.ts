// Erzeugt Übungen automatisch aus Vokabeln und Sätzen – in wechselnden Formaten.
import type { Exercise, ExerciseTyp, Satz, Vocab } from '../types'
import { pick, sample, shuffle } from './random'
import { trLower } from './turkish'

/** Text ohne Platzhalter "…" fürs Abtippen */
export function ohneAuslassung(s: string): string {
  return s.replace(/\s*…\s*/g, ' ').replace(/[?!]$/, '').trim()
}

function ablenker<T>(pool: T[], n: number, schluessel: (x: T) => string, ausschluss: string[]): string[] {
  const aus = new Set(ausschluss.map((a) => a.toLowerCase()))
  const kandidaten = [...new Set(pool.map(schluessel))].filter((k) => !aus.has(k.toLowerCase()))
  return sample(kandidaten, n)
}

/**
 * "Wort im Satz": Der Beispielsatz mit einer Lücke an der Stelle der Vokabel.
 * Gibt null zurück, wenn die Vokabel im Beispielsatz nicht wörtlich vorkommt.
 */
export function wortImSatz(v: Vocab, pool: Vocab[]): Exercise | null {
  const wort = ohneAuslassung(v.tr)
  const satz = v.bsp.tr
  const pos = wortPosition(satz, wort)
  if (!wort || pos < 0) return null
  const luecke = satz.slice(0, pos) + '___' + satz.slice(pos + wort.length)
  const loesung = trLower(wort)
  // Ablenker: andere Wörter, die nicht im Satz vorkommen
  const andere = pool
    .filter((p) => p.id !== v.id)
    .map((p) => trLower(ohneAuslassung(p.tr)))
    .filter((w) => w && w !== loesung && !trLower(satz).includes(w))
  const optionen = [loesung, ...sample([...new Set(andere)], 3)]
  if (optionen.length < 3) return null
  return { typ: 'luecke', art: 'wort', satz: luecke, loesung, optionen, de: v.bsp.de, voll: satz, vocabId: v.id }
}

const BUCHSTABE = /[a-zA-ZçğıöşüÇĞİÖŞÜâîûÂÎÛ]/

/** Position des Wortes im Satz – nur am Wortanfang (nicht "gün" in "Bugün"). Endungen dürfen folgen. */
export function wortPosition(satz: string, wort: string): number {
  const s = trLower(satz)
  const w = trLower(wort)
  let pos = s.indexOf(w)
  while (pos >= 0) {
    if (pos === 0 || !BUCHSTABE.test(s[pos - 1])) return pos
    pos = s.indexOf(w, pos + 1)
  }
  return -1
}

type Format = () => Exercise | null

/**
 * Übung für eine Vokabel. Je öfter sie schon gewusst wurde (stufe), desto schwieriger:
 * erkennen → hören → im Satz einsetzen → selbst schreiben.
 * `vermeiden`: dieses Format möglichst nicht nehmen (für Abwechslung).
 */
export function vokabelUebung(v: Vocab, stufe: number, pool: Vocab[], vermeiden?: ExerciseTyp | ExerciseTyp[]): Exercise {
  const andere = pool.filter((p) => p.id !== v.id)
  const mcTrDe: Format = () => ({
    typ: 'mc',
    frage: 'Was bedeutet das?',
    tr: v.tr,
    optionen: [v.de, ...ablenker(andere, 3, (p) => p.de, [v.de])],
    richtig: 0,
    vocabId: v.id,
  })
  const mcDeTr: Format = () => ({
    typ: 'mc',
    frage: `Wie sagt man „${v.de}“?`,
    optionen: [v.tr, ...ablenker(andere, 3, (p) => p.tr, [v.tr])],
    richtig: 0,
    optionenTr: true,
    vocabId: v.id,
  })
  const hoeren: Format = () => ({
    typ: 'hoeren',
    tr: ohneAuslassung(v.tr),
    frage: 'Was bedeutet das Wort?',
    optionen: [v.de, ...ablenker(andere, 3, (p) => p.de, [v.de])],
    richtig: 0,
    vocabId: v.id,
  })
  const schreiben: Format = () => ({
    typ: 'uebersetzen',
    richtung: 'de-tr',
    frage: v.de,
    antworten: [ohneAuslassung(v.tr), ...(v.trAlt ?? [])],
    vocabId: v.id,
  })
  const diktat: Format = () => ({ typ: 'diktat', tr: ohneAuslassung(v.tr), trAlt: v.trAlt, de: v.de, vocabId: v.id })
  const karte: Format = () => ({ typ: 'karteikarte', vocabId: v.id, richtung: pick(['tr-de', 'de-tr'] as const) })
  const imSatz: Format = () => wortImSatz(v, pool)

  const formate: Format[] =
    stufe <= 0
      ? [mcTrDe, hoeren, imSatz]
      : stufe === 1
        ? [mcDeTr, hoeren, imSatz, mcTrDe]
        : stufe === 2
          ? [schreiben, imSatz, karte, mcDeTr]
          : [schreiben, diktat, karte, imSatz]

  const verboten = new Set([vermeiden ?? []].flat())
  for (const f of shuffle(formate)) {
    const ex = f()
    if (ex && !verboten.has(ex.typ)) return ex
  }
  return mcTrDe()!
}

/** Übung für einen ganzen Satz. */
export function satzUebung(s: Satz, stufe: number, pool: Satz[], vermeiden?: ExerciseTyp): Exercise {
  const andere = pool.filter((p) => p.id !== s.id)
  const eigene = woerter(s.tr).map((w) => trLower(w))
  const extraWoerter = sample(
    andere.flatMap((p) => woerter(p.tr)),
    3,
  ).filter((w) => !eigene.includes(trLower(w)))
  const ordnen = (): Exercise => ({ typ: 'ordnen', de: s.de, tr: s.tr, trAlt: s.trAlt, extra: extraWoerter.slice(0, 1) })
  const deTr = (): Exercise => ({ typ: 'uebersetzen', richtung: 'de-tr', frage: s.de, antworten: [s.tr, ...(s.trAlt ?? [])] })
  const trDe = (): Exercise => ({ typ: 'uebersetzen', richtung: 'tr-de', frage: s.tr, antworten: [s.de, ...(s.deAlt ?? [])] })
  const diktat = (): Exercise => ({ typ: 'diktat', tr: s.tr, trAlt: s.trAlt, de: s.de })
  const nachsprechen = (): Exercise => ({ typ: 'nachsprechen', tr: s.tr, de: s.de })

  const formate = stufe <= 0 ? [ordnen, trDe] : stufe === 1 ? [ordnen, trDe, nachsprechen] : [deTr, diktat, deTr, nachsprechen]
  for (const f of shuffle(formate)) {
    const ex = f()
    if (ex.typ !== vermeiden) return ex
  }
  return ordnen()
}

/** Satz in Wörter zerlegen (Satzzeichen bleiben am Wort) */
export function woerter(satz: string): string[] {
  return satz.split(/\s+/).filter(Boolean)
}
