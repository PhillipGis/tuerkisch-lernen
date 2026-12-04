import { describe, expect, it } from 'vitest'
import { harmonisiere, letzterVokal, trLower } from './turkish'

describe('Türkische Hilfsfunktionen', () => {
  it('Kleinschreibung', () => {
    expect(trLower('IŞIK')).toBe('ışık')
    expect(trLower('İZMİR')).toBe('izmir')
  })

  it('letzter Vokal', () => {
    expect(letzterVokal('kitap')).toBe('a')
    expect(letzterVokal('öğretmen')).toBe('e')
    expect(letzterVokal('süt')).toBe('ü')
  })

  it('2-fache Vokalharmonie (Plural -lAr)', () => {
    expect(harmonisiere('ev', 'lAr')).toBe('ler')
    expect(harmonisiere('kitap', 'lAr')).toBe('lar')
    expect(harmonisiere('okul', 'lAr')).toBe('lar')
    expect(harmonisiere('gün', 'lAr')).toBe('ler')
    expect(harmonisiere('kız', 'lAr')).toBe('lar')
  })

  it('4-fache Vokalharmonie (Frage mI)', () => {
    expect(harmonisiere('çay', 'mI')).toBe('mı')
    expect(harmonisiere('ekmek', 'mI')).toBe('mi')
    expect(harmonisiere('su', 'mI')).toBe('mu')
    expect(harmonisiere('süt', 'mI')).toBe('mü')
  })

  it('Konsonantenangleichung D → d/t', () => {
    expect(harmonisiere('ev', 'DA')).toBe('de')
    expect(harmonisiere('park', 'DA')).toBe('ta')
    expect(harmonisiere('okul', 'DAn')).toBe('dan')
    expect(harmonisiere("İstanbul'", 'DA')).toBe('da')
    expect(harmonisiere('kitap', 'DAn')).toBe('tan')
  })

  it('mehrsilbige Suffixe folgen dem jeweils letzten Vokal', () => {
    expect(harmonisiere('ev', 'lArI')).toBe('leri')
    expect(harmonisiere('okul', 'lArI')).toBe('ları')
  })
})
