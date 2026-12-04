// Hilfsfunktionen für türkische Schreibung und Vokalharmonie.

export const SONDERZEICHEN = ['ç', 'ğ', 'ı', 'İ', 'ö', 'ş', 'ü'] as const

/** Türkische Kleinschreibung: I → ı, İ → i (JavaScript macht das sonst falsch). */
export function trLower(s: string): string {
  return s.replace(/İ/g, 'i').replace(/I/g, 'ı').toLowerCase().normalize('NFC')
}

export const VOKALE = 'aeıioöuü'
const HELL = 'eiöü' // vordere Vokale (e-Vokale)
const HARTE_KONSONANTEN = 'fstkçşhp' // Merkwort: "fıstıkçı şahap"

const ZIRKUMFLEX: Record<string, string> = { â: 'a', î: 'i', û: 'u' }

export function letzterVokal(wort: string): string | null {
  const w = trLower(wort).replace(/[âîû]/g, (z) => ZIRKUMFLEX[z])
  for (let i = w.length - 1; i >= 0; i--) {
    if (VOKALE.includes(w[i])) return w[i]
  }
  return null
}

/** Zweifache Harmonie: e oder a */
export function zweifach(vokal: string): 'e' | 'a' {
  return HELL.includes(vokal) ? 'e' : 'a'
}

/** Vierfache Harmonie: i, ı, u oder ü */
export function vierfach(vokal: string): 'i' | 'ı' | 'u' | 'ü' {
  switch (vokal) {
    case 'e':
    case 'i':
      return 'i'
    case 'a':
    case 'ı':
      return 'ı'
    case 'o':
    case 'u':
      return 'u'
    default:
      return 'ü'
  }
}

/**
 * Bildet ein Suffix nach den Regeln der Vokalharmonie.
 * Muster: A = e/a, I = i/ı/u/ü, D = d/t (nach hartem Konsonant t), C = c/ç.
 * Beispiel: harmonisiere('kitap', 'lAr') → 'lar', harmonisiere('süt', 'mI') → 'mü',
 *           harmonisiere('park', 'DA') → 'ta'
 * Hinweis: Lehnwörter mit Ausnahmen (z. B. saat → saatler) deckt das nicht ab.
 */
export function harmonisiere(stamm: string, muster: string): string {
  const bisher = trLower(stamm).replace(/['’]/g, '')
  let ergebnis = ''
  for (const z of muster) {
    const v = letzterVokal(bisher + ergebnis) ?? 'e'
    const letzter = (bisher + ergebnis).slice(-1)
    let c = z
    if (z === 'A') c = zweifach(v)
    else if (z === 'I') c = vierfach(v)
    else if (z === 'D') c = HARTE_KONSONANTEN.includes(letzter) ? 't' : 'd'
    else if (z === 'C') c = HARTE_KONSONANTEN.includes(letzter) ? 'ç' : 'c'
    ergebnis += c
  }
  return ergebnis
}
