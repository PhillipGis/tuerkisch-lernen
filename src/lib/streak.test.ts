import { describe, expect, it } from 'vitest'
import { berechneStreak, tageDieseWoche } from './streak'

// 2026-12-07 ist ein Montag
describe('Streak mit Streak-Schutz', () => {
  it('ohne Lerntage: 0', () => {
    expect(berechneStreak([], '2026-12-09').aktuell).toBe(0)
  })

  it('zählt aufeinanderfolgende Tage', () => {
    const s = berechneStreak(['2026-12-07', '2026-12-08', '2026-12-09'], '2026-12-09')
    expect(s.aktuell).toBe(3)
    expect(s.heuteGelernt).toBe(true)
    expect(s.geschuetzteTage).toEqual([])
  })

  it('heute noch nicht gelernt bricht die Serie nicht', () => {
    const s = berechneStreak(['2026-12-07', '2026-12-08'], '2026-12-09')
    expect(s.aktuell).toBe(2)
    expect(s.heuteGelernt).toBe(false)
  })

  it('ein verpasster Tag wird per Joker überbrückt', () => {
    const s = berechneStreak(['2026-12-07', '2026-12-09', '2026-12-10'], '2026-12-10')
    expect(s.aktuell).toBe(3)
    expect(s.geschuetzteTage).toEqual(['2026-12-08'])
    expect(s.jokerDieseWoche).toBe(1)
  })

  it('höchstens 2 Joker pro Woche – der dritte verpasste Tag beendet die Serie', () => {
    // Mo gelernt, Di/Mi/Do verpasst, Fr gelernt
    const s = berechneStreak(['2026-12-07', '2026-12-11'], '2026-12-11')
    expect(s.aktuell).toBe(1)
  })

  it('Joker gelten pro Kalenderwoche', () => {
    // So 06.12. und Mo 07.12. verpasst – liegen in verschiedenen Wochen
    const s = berechneStreak(['2026-12-03', '2026-12-04', '2026-12-05', '2026-12-08'], '2026-12-08')
    expect(s.aktuell).toBe(4)
    expect(s.geschuetzteTage).toEqual(['2026-12-06', '2026-12-07'])
  })

  it('mit 0 Jokern bricht jede Lücke die Serie', () => {
    const s = berechneStreak(['2026-12-07', '2026-12-09'], '2026-12-09', 0)
    expect(s.aktuell).toBe(1)
  })

  it('Joker vor dem allerersten Lerntag zählen nicht', () => {
    const s = berechneStreak(['2026-12-09'], '2026-12-09')
    expect(s.aktuell).toBe(1)
    expect(s.geschuetzteTage).toEqual([])
  })

  it('lange Pause beendet die Serie', () => {
    const s = berechneStreak(['2026-11-01', '2026-11-02'], '2026-12-09')
    expect(s.aktuell).toBe(0)
  })

  it('Tage der aktuellen Woche', () => {
    expect(tageDieseWoche(['2026-12-06', '2026-12-07', '2026-12-13', '2026-12-14'], '2026-12-09')).toEqual(['2026-12-07', '2026-12-13'])
  })
})
