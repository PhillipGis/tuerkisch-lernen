import { describe, expect, it } from 'vitest'
import { ALLE_LEKTIONEN, VOCAB } from './content'
import { wortImSatz, wortPosition } from './exercises'
import { aufwaermen, bekannterPool, gruppieren, neueSession, zweiteChance, type Step } from './session'
import { neueKarte, wiederhole, type Card } from './srs'

const HEUTE = '2026-12-10'
const lektion1 = ALLE_LEKTIONEN[0]

function gelernt(ids: string[], tag: string): Card[] {
  return ids.map((id) => wiederhole(neueKarte('vokabel', id, 'u01', tag), 4, tag))
}

describe('Tages-Session', () => {
  it('erste Session: kein Aufwärmen, kompakte Einführung mit Wortgruppen und Bonus', () => {
    const s = neueSession({ karten: [], heute: HEUTE, lesson: lektion1, freieUnits: ['u01'] })
    const typen = s.steps.map((x) => x.ex.typ)
    expect(s.steps.some((x) => x.phase === 'wiederholung')).toBe(false)
    expect(typen).toContain('woerter')
    expect(typen).toContain('zuordnen')
    expect(typen).not.toContain('karte') // keine Einzelkarten mehr
    expect(s.steps.at(-1)!.ex.typ).toBe('film')
    // Lektion 1 hat 8 neue Wörter – das soll deutlich weniger als 20 Schritte ergeben
    expect(s.steps.length).toBeLessThanOrEqual(16)
  })

  it('jede Lektion bleibt kompakt (ohne Aufwärmen höchstens 18 Schritte)', () => {
    for (const l of ALLE_LEKTIONEN) {
      const s = neueSession({ karten: [], heute: HEUTE, lesson: l, freieUnits: ['u01'] })
      expect(s.steps.length, l.id).toBeLessThanOrEqual(18)
    }
  })

  it('Aufwärmen füllt mit Gelerntem auf, auch wenn nichts fällig ist', () => {
    // gestern gelernt, erst in zwei Tagen wieder fällig
    const karten = gelernt(lektion1.neu, '2026-12-09').map((k) => ({ ...k, faellig: '2026-12-12' }))
    expect(karten.every((k) => k.faellig > HEUTE)).toBe(true)
    const steps = aufwaermen(karten, HEUTE, [lektion1.id])
    expect(steps.length).toBeGreaterThanOrEqual(6)
    expect(steps.filter((s) => s.extra).length).toBeGreaterThan(0)
  })

  it('Aufwärmen: kein Format zweimal direkt hintereinander (bei Einzelübungen)', () => {
    const karten = gelernt(lektion1.neu, '2026-12-01').map((k) => ({ ...k, wiederholungen: 3, faellig: HEUTE }))
    for (let n = 0; n < 10; n++) {
      const steps = aufwaermen(karten, HEUTE, []).filter((s) => s.cardId)
      for (let i = 1; i < steps.length; i++) expect(steps[i].ex.typ).not.toBe(steps[i - 1].ex.typ)
    }
  })

  it('frische fällige Vokabeln werden zu "Paare finden" gebündelt', () => {
    const karten = lektion1.neu.map((id) => ({ ...neueKarte('vokabel', id, 'u01', '2026-12-09'), wiederholungen: 1, faellig: HEUTE, zuletzt: '2026-12-09' }))
    const steps = aufwaermen(karten, HEUTE, [])
    expect(steps.filter((s) => s.ex.typ === 'zuordnen').length).toBe(2) // 8 Wörter → 2 × 4
  })
})

describe('Zweite Chance', () => {
  it('kommt in einem anderen Format', () => {
    const v = VOCAB.get('merhaba')!
    const step: Step = { key: 'x', phase: 'neu', ex: { typ: 'mc', frage: '?', tr: v.tr, optionen: ['a', 'b'], richtig: 0 }, cardId: 'v:merhaba' }
    for (let n = 0; n < 10; n++) {
      const [neu] = zweiteChance(step)
      expect(neu.nochmal).toBe(true)
      expect(neu.ex.typ).not.toBe('mc')
    }
  })
  it('bei "Paare finden" nur die verwechselten Wörter', () => {
    const step: Step = { key: 'x', phase: 'neu', ex: { typ: 'zuordnen', vocabIds: ['merhaba', 'selam', 'cay'] } }
    const neu = zweiteChance(step, { merhaba: 'richtig', selam: 'falsch', cay: 'fast' })
    expect(neu).toHaveLength(1)
    expect(neu[0].cardId).toBe('v:selam')
  })
  it('keine zweite Chance für Bonus-Szenen und Wiederholungen', () => {
    expect(zweiteChance({ key: 'x', phase: 'bonus', ex: { typ: 'film', filmId: 'u01-f01' } })).toEqual([])
    expect(zweiteChance({ key: 'x', phase: 'neu', ex: { typ: 'luecke', satz: 'ev___', loesung: 'ler' }, nochmal: true })).toEqual([])
  })
})

describe('Ablenker', () => {
  it('stammen nur aus Lektionen, die man schon kennt', () => {
    const lektion1 = new Set(ALLE_LEKTIONEN.find((l) => l.id === 'u02-l01')!.neu)
    const pool = bekannterPool(VOCAB.get('asci')!)
    expect(pool.length).toBe(lektion1.size)
    for (const v of pool) expect(lektion1.has(v.id), v.id).toBe(true)
    for (let i = 0; i < 20; i++) {
      const [s] = zweiteChance({ key: 'x', phase: 'neu', ex: { typ: 'karte', vocabId: 'asci' }, cardId: 'v:asci' })
      if (s.ex.typ === 'mc') for (const o of s.ex.optionen) expect([...pool].some((v) => v.tr === o || v.de === o), o).toBe(true)
    }
  })
})

describe('Hilfen', () => {
  it('gruppieren teilt gleichmäßig in höchstens 5er-Gruppen', () => {
    expect(gruppieren([1, 2, 3, 4, 5, 6, 7, 8, 9]).map((g) => g.length)).toEqual([5, 4])
    expect(gruppieren([1, 2, 3, 4, 5, 6, 7, 8]).map((g) => g.length)).toEqual([4, 4])
    expect(gruppieren([1, 2, 3]).map((g) => g.length)).toEqual([3])
  })
  it('Wort im Satz findet nur ganze Wortanfänge', () => {
    expect(wortPosition('Bugün güzel bir gün.', 'gün')).toBe(16)
    expect(wortPosition('Merhaba, ben Ayşe.', 'merhaba')).toBe(0)
    expect(wortPosition('Bu benim arkadaşım.', 'arkadaş')).toBe(9)
    const ex = wortImSatz(VOCAB.get('gun')!, [...VOCAB.values()])
    expect(ex && ex.typ === 'luecke' && ex.satz).toBe('Bugün güzel bir ___.')
  })
})
