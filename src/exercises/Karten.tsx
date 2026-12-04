// Vokabel-Einführung und Karteikarte mit Selbstbewertung
import { useEffect, useState } from 'react'
import { AudioButton } from '../components/AudioButton'
import { VOCAB } from '../lib/content'
import { sprich } from '../lib/speech'
import { useStore } from '../store'
import type { Exercise } from '../types'
import type { ExProps } from './types'

export function NeuesWort({ ex, onDone }: ExProps<Extract<Exercise, { typ: 'karte' }>>) {
  const { settings } = useStore()
  const v = VOCAB.get(ex.vocabId)
  useEffect(() => {
    if (v && settings.autoplay) sprich(v.tr)
  }, [v, settings.autoplay])
  if (!v) return <button className="btn primary gross" onClick={() => onDone('info')}>Weiter</button>
  return (
    <div className="uebung">
      <div className="uebung-typ">🆕 Neues Wort</div>
      <div className="wortkarte">
        <div className="wort-tr" lang="tr">
          {v.tr}
        </div>
        <div className="audio-zeile">
          <AudioButton text={v.tr.replace('…', '')} gross />
          <AudioButton text={v.tr.replace('…', '')} langsam gross />
        </div>
        <div className="wort-de">{v.de}</div>
        <div className="wort-typ">{v.typ}</div>
        <div className="beispiel">
          <div lang="tr">
            {v.bsp.tr} <AudioButton text={v.bsp.tr} />
          </div>
          <div className="leise">{v.bsp.de}</div>
        </div>
        {v.notiz && <div className="notiz">💡 {v.notiz}</div>}
      </div>
      <button className="btn primary gross" onClick={() => onDone('info')}>
        Verstanden
      </button>
    </div>
  )
}

export function Karteikarte({ ex, onDone }: ExProps<Extract<Exercise, { typ: 'karteikarte' }>>) {
  const v = VOCAB.get(ex.vocabId)
  const [umgedreht, setUmgedreht] = useState(false)
  useEffect(() => {
    if (v && ex.richtung === 'tr-de') sprich(v.tr)
  }, [v, ex.richtung])
  if (!v) return <button className="btn primary gross" onClick={() => onDone('info')}>Weiter</button>
  const vorne = ex.richtung === 'tr-de' ? v.tr : v.de
  const umdrehen = () => {
    setUmgedreht(true)
    sprich(v.tr)
  }
  return (
    <div className="uebung">
      <div className="uebung-typ">🃏 Karteikarte</div>
      <h2 className="frage">{ex.richtung === 'tr-de' ? 'Was bedeutet das?' : 'Wie heißt das auf Türkisch?'}</h2>
      <button className={`flipkarte ${umgedreht ? 'offen' : ''}`} onClick={umdrehen} disabled={umgedreht}>
        <div className="wort-tr" lang={ex.richtung === 'tr-de' ? 'tr' : 'de'}>
          {vorne}
        </div>
        {umgedreht ? (
          <div className="rueckseite">
            <div className="wort-de" lang={ex.richtung === 'tr-de' ? 'de' : 'tr'}>
              {ex.richtung === 'tr-de' ? v.de : v.tr}
            </div>
            <div className="leise" lang="tr">
              {v.bsp.tr}
            </div>
            <div className="leise">{v.bsp.de}</div>
          </div>
        ) : (
          <div className="leise">Antippen zum Umdrehen</div>
        )}
      </button>
      {umgedreht && (
        <>
          <p className="leise mitte">Wie gut wusstest du es?</p>
          <div className="bewertung">
            <button className="btn falsch" onClick={() => onDone('falsch', 1)}>
              Nochmal
            </button>
            <button className="btn fast" onClick={() => onDone('fast', 3)}>
              Schwer
            </button>
            <button className="btn richtig" onClick={() => onDone('richtig', 4)}>
              Gut
            </button>
            <button className="btn richtig" onClick={() => onDone('richtig', 5)}>
              Leicht
            </button>
          </div>
        </>
      )}
    </div>
  )
}
