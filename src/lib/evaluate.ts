// Tolerante Auswertung von Antworten.
import { trLower } from './turkish'

export type Ergebnis = 'richtig' | 'fast' | 'falsch'

export interface Bewertung {
  ergebnis: Ergebnis
  /** Die Musterlösung, die der Eingabe am nächsten kommt */
  loesung: string
  hinweise: string[]
}

export interface EvalOptionen {
  sprache: 'tr' | 'de'
  /**
   * Suffix-Übung: Vokale zählen streng (evda statt evde, Almanim statt Almanım = falsch),
   * fehlende Häkchen bei ç/ğ/ş sind nur "fast richtig". Keine Tippfehler-Toleranz.
   */
  streng?: boolean
}

const SATZZEICHEN = /[.,!?;:"“”„«»¿¡()…–—-]/g
const APOSTROPHE = /['’‘`´]/g

/** Kleinschreibung, Satzzeichen und Apostrophe weg, Leerzeichen vereinheitlichen. */
export function normalisiere(s: string, sprache: 'tr' | 'de' = 'tr'): string {
  const klein = sprache === 'tr' ? trLower(s) : s.toLowerCase().normalize('NFC')
  return klein.replace(APOSTROPHE, '').replace(SATZZEICHEN, ' ').replace(/\s+/g, ' ').trim()
}

const FALTUNG_TR: Record<string, string> = { ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i', û: 'u' }
const FALTUNG_TR_STRENG: Record<string, string> = { ç: 'c', ğ: 'g', ş: 's', â: 'a', î: 'i', û: 'u' }
const FALTUNG_DE: Record<string, string> = { ä: 'a', ö: 'o', ü: 'u', ß: 'ss' }

function falte(s: string, tabelle: Record<string, string>): string {
  let r = ''
  for (const z of s) r += tabelle[z] ?? z
  return r
}

export function levenshtein(a: string, b: string): number {
  if (a === b) return 0
  const m = a.length
  const n = b.length
  if (!m) return n
  if (!n) return m
  let prev = Array.from({ length: n + 1 }, (_, i) => i)
  for (let i = 1; i <= m; i++) {
    const cur = [i]
    for (let j = 1; j <= n; j++) {
      const kosten = a[i - 1] === b[j - 1] ? 0 : 1
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + kosten)
    }
    prev = cur
  }
  return prev[n]
}

/** Aus "Hallo (informell)" bzw. "danke / vielen Dank" alle akzeptierten Varianten machen. */
export function varianten(loesungen: string[]): string[] {
  const out = new Set<string>()
  for (const l of loesungen) {
    for (const teil of l.split(' / ')) {
      out.add(teil.trim())
      const ohneKlammer = teil.replace(/\([^)]*\)/g, '').trim()
      if (ohneKlammer) out.add(ohneKlammer)
      // "(ich) danke" → auch "ich danke" erlauben
      const mitKlammerInhalt = teil.replace(/[()]/g, '').trim()
      if (mitKlammerInhalt) out.add(mitKlammerInhalt)
    }
  }
  return [...out].filter(Boolean)
}

/** Welche Sonderzeichen hat die Eingabe falsch? → "ş (statt s)" */
function sonderzeichenHinweis(eingabe: string, loesung: string): string | null {
  const fehlend = new Set<string>()
  const e = [...eingabe]
  const l = [...loesung]
  if (e.length !== l.length) return null
  for (let i = 0; i < l.length; i++) {
    if (e[i] !== l[i]) fehlend.add(`${l[i]} (statt ${e[i]})`)
  }
  if (!fehlend.size) return null
  return `Achte auf die Sonderzeichen: ${[...fehlend].join(', ')}`
}

function erlaubteTippfehler(laenge: number): number {
  if (laenge < 5) return 0
  if (laenge < 14) return 1
  return 2
}

export function bewerte(eingabe: string, loesungen: string[], opt: EvalOptionen): Bewertung {
  const alle = varianten(loesungen)
  const erste = loesungen[0] ?? ''
  const n = normalisiere(eingabe, opt.sprache)
  if (!n) return { ergebnis: 'falsch', loesung: erste, hinweise: [] }

  // 1. exakt (nach Normalisierung)
  for (const l of alle) {
    if (normalisiere(l, opt.sprache) === n) return { ergebnis: 'richtig', loesung: l, hinweise: [] }
  }

  // 2. nur Sonderzeichen falsch
  const tabelle = opt.sprache === 'de' ? FALTUNG_DE : opt.streng ? FALTUNG_TR_STRENG : FALTUNG_TR
  for (const l of alle) {
    const nl = normalisiere(l, opt.sprache)
    if (falte(nl, tabelle) === falte(n, tabelle)) {
      const h = sonderzeichenHinweis(n, nl)
      return {
        ergebnis: 'fast',
        loesung: l,
        hinweise: [h ?? 'Fast! Achte auf die Sonderzeichen.'],
      }
    }
  }

  // 3. kleiner Tippfehler (nicht bei Suffix-Übungen)
  if (!opt.streng) {
    const fn = falte(n, opt.sprache === 'de' ? FALTUNG_DE : FALTUNG_TR)
    let beste: { l: string; d: number } | null = null
    for (const l of alle) {
      const fl = falte(normalisiere(l, opt.sprache), opt.sprache === 'de' ? FALTUNG_DE : FALTUNG_TR)
      const d = levenshtein(fn, fl)
      if (d <= erlaubteTippfehler(fl.replace(/\s/g, '').length) && (!beste || d < beste.d)) beste = { l, d }
    }
    if (beste) {
      return { ergebnis: 'fast', loesung: beste.l, hinweise: [`Kleiner Tippfehler – richtig ist: ${beste.l}`] }
    }
  }

  // Falsch: nächstgelegene Lösung zeigen
  let naechste = erste
  let min = Infinity
  for (const l of alle) {
    const d = levenshtein(n, normalisiere(l, opt.sprache))
    if (d < min) {
      min = d
      naechste = l
    }
  }
  return { ergebnis: 'falsch', loesung: naechste, hinweise: [] }
}

/**
 * Für Spracherkennung: deutlich toleranter, weil die Erkennung selbst Fehler macht.
 * Gibt richtig zurück, wenn eine der erkannten Varianten nah genug an der Lösung ist.
 */
export function bewerteGesprochen(erkannt: string[], loesung: string): Ergebnis {
  const ziel = falte(normalisiere(loesung), FALTUNG_TR)
  let bester = Infinity
  for (const e of erkannt) {
    const d = levenshtein(falte(normalisiere(e), FALTUNG_TR), ziel)
    bester = Math.min(bester, d / Math.max(ziel.length, 1))
  }
  if (bester <= 0.15) return 'richtig'
  if (bester <= 0.35) return 'fast'
  return 'falsch'
}
