// Paare finden: Türkisch ↔ Deutsch. Eine Übung für mehrere Wörter auf einmal.
import { useMemo, useState } from 'react'
import { Feedback } from '../components/Feedback'
import { VOCAB } from '../lib/content'
import type { Ergebnis } from '../lib/evaluate'
import { shuffle } from '../lib/random'
import { sprich } from '../lib/speech'
import type { Exercise } from '../types'
import type { ExProps } from './types'

export function Zuordnen({ ex, onDone }: ExProps<Extract<Exercise, { typ: 'zuordnen' }>>) {
  const woerter = useMemo(() => ex.vocabIds.map((id) => VOCAB.get(id)).filter((v): v is NonNullable<typeof v> => !!v), [ex])
  const links = useMemo(() => shuffle(woerter), [woerter])
  const rechts = useMemo(() => shuffle(woerter), [woerter])
  const [auswahl, setAuswahl] = useState<string | null>(null)
  const [gefunden, setGefunden] = useState<string[]>([])
  const [fehler, setFehler] = useState<Record<string, number>>({})
  const [blitz, setBlitz] = useState<string | null>(null)
  const fertig = gefunden.length === woerter.length

  const waehleRechts = (id: string) => {
    if (!auswahl) return
    if (id === auswahl) {
      setGefunden([...gefunden, id])
      setAuswahl(null)
    } else {
      setFehler({ ...fehler, [auswahl]: (fehler[auswahl] ?? 0) + 1 })
      setBlitz(id)
      setTimeout(() => setBlitz(null), 500)
    }
  }

  const details: Record<string, Ergebnis> = {}
  for (const v of woerter) details[v.id] = !fehler[v.id] ? 'richtig' : fehler[v.id] === 1 ? 'fast' : 'falsch'
  const summe = Object.values(fehler).reduce((a, b) => a + b, 0)
  const gesamt: Ergebnis = summe === 0 ? 'richtig' : summe <= 2 ? 'fast' : 'falsch'

  return (
    <div className="uebung">
      <div className="uebung-typ">🔗 Paare finden</div>
      <h2 className="frage">Tippe links ein türkisches Wort an, dann rechts die Bedeutung.</h2>
      <div className="paare">
        <div className="paare-spalte">
          {links.map((v) => (
            <button
              key={v.id}
              lang="tr"
              className={`option ${gefunden.includes(v.id) ? 'richtig' : auswahl === v.id ? 'gewaehlt' : ''}`}
              disabled={gefunden.includes(v.id)}
              onClick={() => {
                setAuswahl(v.id)
                sprich(v.tr, { auto: true })
              }}
            >
              {v.tr}
            </button>
          ))}
        </div>
        <div className="paare-spalte">
          {rechts.map((v) => (
            <button
              key={v.id}
              className={`option ${gefunden.includes(v.id) ? 'richtig' : blitz === v.id ? 'falsch' : ''}`}
              disabled={gefunden.includes(v.id) || !auswahl}
              onClick={() => waehleRechts(v.id)}
            >
              {v.de}
            </button>
          ))}
        </div>
      </div>
      {fertig && (
        <Feedback
          ergebnis={gesamt}
          hinweise={summe ? [`${summe} ${summe === 1 ? 'Verwechslung' : 'Verwechslungen'} – die Wörter kommen bald nochmal.`] : ['Alle Paare auf Anhieb gefunden!']}
          onWeiter={() => onDone(gesamt, undefined, details)}
        />
      )}
    </div>
  )
}
