import { describe, expect, it } from 'vitest'
import { bewerte, bewerteGesprochen, levenshtein, normalisiere, varianten } from './evaluate'

const tr = { sprache: 'tr' as const }
const de = { sprache: 'de' as const }

describe('Normalisierung', () => {
  it('türkische Groß-/Kleinschreibung: I → ı, İ → i', () => {
    expect(normalisiere('İYİ')).toBe('iyi')
    expect(normalisiere('IŞIK')).toBe('ışık')
    expect(normalisiere('İstanbul')).toBe('istanbul')
  })
  it('entfernt Satzzeichen, Apostrophe und doppelte Leerzeichen', () => {
    expect(normalisiere('  Merhaba,   nasılsın? ')).toBe('merhaba nasılsın')
    expect(normalisiere("İstanbul'da")).toBe('istanbulda')
    expect(normalisiere('İstanbul’da')).toBe('istanbulda')
  })
})

describe('Antwortauswertung', () => {
  it('exakt richtig, auch mit anderer Großschreibung und Satzzeichen', () => {
    expect(bewerte('merhaba', ['Merhaba!'], tr).ergebnis).toBe('richtig')
    expect(bewerte('IYI GECELER', ['iyi geceler'], tr).ergebnis).not.toBe('falsch')
    expect(bewerte('İyi geceler', ['iyi geceler'], tr).ergebnis).toBe('richtig')
  })

  it('akzeptiert Alternativlösungen', () => {
    expect(bewerte('teşekkürler', ['teşekkür ederim', 'teşekkürler'], tr).ergebnis).toBe('richtig')
  })

  it('"s" statt "ş" ist fast richtig – mit Hinweis', () => {
    const r = bewerte('tesekkurler', ['teşekkürler'], tr)
    expect(r.ergebnis).toBe('fast')
    expect(r.hinweise[0]).toContain('ş')
    expect(r.hinweise[0]).toContain('ü')
  })

  it('fehlende Sonderzeichen bei ı, ç, ğ, ö sind fast richtig', () => {
    expect(bewerte('gunaydin', ['günaydın'], tr).ergebnis).toBe('fast')
    expect(bewerte('cay', ['çay'], tr).ergebnis).toBe('fast')
    expect(bewerte('ogretmen', ['öğretmen'], tr).ergebnis).toBe('fast')
  })

  it('ein Tippfehler in längeren Wörtern ist fast richtig', () => {
    const r = bewerte('merhabe', ['merhaba'], tr)
    expect(r.ergebnis).toBe('fast')
    expect(r.hinweise[0]).toContain('Tippfehler')
  })

  it('kurze Wörter bekommen keine Tippfehler-Toleranz', () => {
    expect(bewerte('sa', ['su'], tr).ergebnis).toBe('falsch')
    expect(bewerte('ben', ['sen'], tr).ergebnis).toBe('falsch')
  })

  it('komplett falsche Antwort ist falsch und zeigt die Lösung', () => {
    const r = bewerte('hoşça kal', ['günaydın'], tr)
    expect(r.ergebnis).toBe('falsch')
    expect(r.loesung).toBe('günaydın')
  })

  it('leere Eingabe ist falsch', () => {
    expect(bewerte('   ', ['merhaba'], tr).ergebnis).toBe('falsch')
  })

  it('Deutsch: Klammerzusätze sind optional, "/" trennt Varianten', () => {
    expect(bewerte('danke', ['danke (ich danke)'], de).ergebnis).toBe('richtig')
    expect(bewerte('sehr', ['sehr / viel'], de).ergebnis).toBe('richtig')
    expect(bewerte('viel', ['sehr / viel'], de).ergebnis).toBe('richtig')
    expect(bewerte('Mir geht es gut', ['mir geht es gut'], de).ergebnis).toBe('richtig')
  })

  it('Deutsch: Umlaute ohne Punkte sind fast richtig', () => {
    expect(bewerte('Tschuss', ['tschüss'], de).ergebnis).toBe('fast')
  })
})

describe('Suffix-Übungen (streng)', () => {
  const streng = { sprache: 'tr' as const, streng: true }
  it('falscher Vokal nach Vokalharmonie ist falsch', () => {
    expect(bewerte('lar', ['ler'], streng).ergebnis).toBe('falsch')
    expect(bewerte('mi', ['mı'], streng).ergebnis).toBe('falsch')
    expect(bewerte('mu', ['mü'], streng).ergebnis).toBe('falsch')
  })
  it('richtiger Vokal ist richtig', () => {
    expect(bewerte('ler', ['ler'], streng).ergebnis).toBe('richtig')
    expect(bewerte('MÜ', ['mü'], streng).ergebnis).toBe('richtig')
  })
  it('fehlende Häkchen bei Konsonanten (ş, ç, ğ) sind nur fast richtig', () => {
    expect(bewerte('cı', ['çı'], streng).ergebnis).toBe('fast')
  })
  it('keine Tippfehler-Toleranz', () => {
    expect(bewerte('evda', ['evde'], streng).ergebnis).toBe('falsch')
  })
})

describe('Hilfsfunktionen', () => {
  it('Levenshtein-Abstand', () => {
    expect(levenshtein('kitap', 'kitap')).toBe(0)
    expect(levenshtein('kitap', 'kitab')).toBe(1)
    expect(levenshtein('', 'abc')).toBe(3)
    expect(levenshtein('ev', 'evler')).toBe(3)
  })
  it('Varianten aus Klammern und Schrägstrichen', () => {
    expect(varianten(['tschüss (sagt, wer geht)'])).toContain('tschüss')
    expect(varianten(['guten Tag / schönen Tag'])).toEqual(expect.arrayContaining(['guten Tag', 'schönen Tag']))
  })
  it('Spracherkennung ist tolerant', () => {
    expect(bewerteGesprochen(['Merhaba nasılsın'], 'Merhaba, nasılsın?')).toBe('richtig')
    expect(bewerteGesprochen(['merhaba nasilsin'], 'Merhaba, nasılsın?')).toBe('richtig')
    expect(bewerteGesprochen(['tamam'], 'Merhaba, nasılsın?')).toBe('falsch')
    expect(bewerteGesprochen([], 'Merhaba')).toBe('falsch')
  })
})
