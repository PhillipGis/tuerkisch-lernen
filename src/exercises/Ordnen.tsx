// Wörter in die richtige Reihenfolge bringen (antippen statt tippen)
import { useMemo, useState } from 'react'
import { Feedback } from '../components/Feedback'
import { normalisiere } from '../lib/evaluate'
import { woerter } from '../lib/exercises'
import { shuffle } from '../lib/random'
import { sprich } from '../lib/speech'
import type { Exercise } from '../types'
import type { ExProps } from './types'

interface Kachel {
  id: number
  wort: string
}

export function Ordnen({ ex, onDone }: ExProps<Extract<Exercise, { typ: 'ordnen' }>>) {
  const kacheln = useMemo<Kachel[]>(() => {
    const alle = [...woerter(ex.tr), ...(ex.extra ?? [])]
    let gemischt = shuffle(alle.map((wort, id) => ({ id, wort })))
    // nicht zufällig schon in der richtigen Reihenfolge anzeigen
    for (let i = 0; i < 5 && gemischt.map((k) => k.wort).join(' ') === alle.join(' '); i++) gemischt = shuffle(gemischt)
    return gemischt
  }, [ex])
  const [gewaehlt, setGewaehlt] = useState<number[]>([])
  const [ergebnis, setErgebnis] = useState<'richtig' | 'falsch' | null>(null)

  const satz = gewaehlt.map((id) => kacheln.find((k) => k.id === id)!.wort).join(' ')
  const pruefen = () => {
    const ok = [ex.tr, ...(ex.trAlt ?? [])].some((l) => normalisiere(l) === normalisiere(satz))
    setErgebnis(ok ? 'richtig' : 'falsch')
    sprich(ex.tr, { auto: true })
  }

  return (
    <div className="uebung">
      <div className="uebung-typ">🔀 Satz bauen</div>
      <h2 className="frage">„{ex.de}“</h2>
      <div className={`ordnen-ziel ${ergebnis ?? ''}`} lang="tr">
        {gewaehlt.length === 0 && <span className="leise">Tippe die Wörter in der richtigen Reihenfolge an.</span>}
        {gewaehlt.map((id) => (
          <button key={id} className="kachel" disabled={!!ergebnis} onClick={() => setGewaehlt(gewaehlt.filter((g) => g !== id))}>
            {kacheln.find((k) => k.id === id)!.wort}
          </button>
        ))}
      </div>
      <div className="ordnen-vorrat" lang="tr">
        {kacheln.map((k) => (
          <button
            key={k.id}
            className={`kachel ${gewaehlt.includes(k.id) ? 'benutzt' : ''}`}
            disabled={gewaehlt.includes(k.id) || !!ergebnis}
            onClick={() => {
              setGewaehlt([...gewaehlt, k.id])
              sprich(k.wort, { auto: true })
            }}
          >
            {k.wort}
          </button>
        ))}
      </div>
      {!ergebnis && (
        <div className="aktionen">
          <button className="btn primary gross" onClick={pruefen} disabled={!gewaehlt.length}>
            Prüfen
          </button>
        </div>
      )}
      {ergebnis && (
        <Feedback
          ergebnis={ergebnis}
          loesung={ex.tr}
          hinweise={ergebnis === 'falsch' ? ['Denk dran: Das Verb steht meistens am Ende.'] : []}
          onWeiter={() => onDone(ergebnis)}
        />
      )}
    </div>
  )
}
