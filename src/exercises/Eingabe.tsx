// Übungen mit Tastatureingabe: Übersetzen (DE→TR, TR→DE), Diktat, Lückentext
import { useEffect, useMemo, useState } from 'react'
import { AudioButton } from '../components/AudioButton'
import { Feedback } from '../components/Feedback'
import { OhneTonKnopf, useOhneTon } from '../components/OhneTon'
import { TurkishInput } from '../components/TurkishInput'
import { bewerte, type Bewertung } from '../lib/evaluate'
import { shuffle } from '../lib/random'
import { sprich } from '../lib/speech'
import type { Exercise } from '../types'
import type { ExProps } from './types'

export function Uebersetzen({ ex, onDone }: ExProps<Extract<Exercise, { typ: 'uebersetzen' }>>) {
  const [eingabe, setEingabe] = useState('')
  const [b, setB] = useState<Bewertung | null>(null)
  const nachTr = ex.richtung === 'de-tr'
  const pruefen = () => {
    if (!eingabe.trim()) return
    const r = bewerte(eingabe, ex.antworten, { sprache: nachTr ? 'tr' : 'de' })
    setB(r)
    if (nachTr) sprich(r.loesung, { auto: true })
  }
  return (
    <div className="uebung">
      <div className="uebung-typ">{nachTr ? '✍️ Übersetze ins Türkische' : '✍️ Übersetze ins Deutsche'}</div>
      <div className="tr-gross">
        <span lang={nachTr ? 'de' : 'tr'}>{ex.frage}</span>
        {!nachTr && <AudioButton text={ex.frage} />}
      </div>
      {ex.hinweis && <p className="leise">{ex.hinweis}</p>}
      <TurkishInput
        value={eingabe}
        onChange={setEingabe}
        onEnter={pruefen}
        disabled={!!b}
        zeichen={nachTr}
        lang={nachTr ? 'tr' : 'de'}
        placeholder={nachTr ? 'Auf Türkisch …' : 'Auf Deutsch …'}
        autoFocus
      />
      {!b && (
        <div className="aktionen">
          <button className="btn primary gross" onClick={pruefen} disabled={!eingabe.trim()}>
            Prüfen
          </button>
          <button className="btn link" onClick={() => setB({ ergebnis: 'falsch', loesung: ex.antworten[0], hinweise: [] })}>
            Weiß ich nicht
          </button>
        </div>
      )}
      {b && (
        <Feedback
          ergebnis={b.ergebnis}
          loesung={b.loesung}
          loesungTr={nachTr}
          hinweise={b.hinweise}
          vocabId={ex.vocabId}
          onWeiter={() => onDone(b.ergebnis)}
        />
      )}
    </div>
  )
}

export function Diktat({ ex, onDone }: ExProps<Extract<Exercise, { typ: 'diktat' }>>) {
  const [eingabe, setEingabe] = useState('')
  const [b, setB] = useState<Bewertung | null>(null)
  const [tipp, setTipp] = useState(false)
  const [ohneTon, ohneTonAn] = useOhneTon()
  useEffect(() => {
    sprich(ex.tr, { auto: true })
  }, [ex])
  const pruefen = () => {
    if (!eingabe.trim()) return
    const r = bewerte(eingabe, [ex.tr, ...(ex.trAlt ?? [])], { sprache: 'tr' })
    setB(r)
    if (ohneTon) sprich(ex.tr, { auto: true })
  }
  return (
    <div className="uebung">
      <div className="uebung-typ">{ohneTon ? '✍️ Schreib es auf Türkisch' : '🎧 Diktat'}</div>
      {ohneTon ? (
        <>
          <h2 className="frage">Wie heißt das auf Türkisch?</h2>
          <div className="tr-gross">{ex.de}</div>
        </>
      ) : (
        <>
          <h2 className="frage">Schreib auf, was du hörst.</h2>
          <div className="audio-zeile">
            <AudioButton text={ex.tr} gross />
            <AudioButton text={ex.tr} langsam gross />
          </div>
          {tipp ? (
            <p className="leise">Bedeutung: {ex.de}</p>
          ) : (
            !b && (
              <button className="btn link" onClick={() => setTipp(true)}>
                Tipp: Bedeutung zeigen
              </button>
            )
          )}
          {!b && <OhneTonKnopf onClick={ohneTonAn} />}
        </>
      )}
      <TurkishInput value={eingabe} onChange={setEingabe} onEnter={pruefen} disabled={!!b} placeholder={ohneTon ? 'Auf Türkisch …' : 'Ich höre …'} />
      {!b && (
        <div className="aktionen">
          <button className="btn primary gross" onClick={pruefen} disabled={!eingabe.trim()}>
            Prüfen
          </button>
          <button className="btn link" onClick={() => setB({ ergebnis: 'falsch', loesung: ex.tr, hinweise: [] })}>
            Weiß ich nicht
          </button>
        </div>
      )}
      {b && (
        <Feedback
          ergebnis={b.ergebnis}
          loesung={b.loesung}
          hinweise={[...b.hinweise, ...(ohneTon ? [] : [`Bedeutung: ${ex.de}`])]}
          vocabId={ex.vocabId}
          onWeiter={() => onDone(b.ergebnis)}
        />
      )}
    </div>
  )
}

export function Luecke({ ex, onDone }: ExProps<Extract<Exercise, { typ: 'luecke' }>>) {
  const [eingabe, setEingabe] = useState('')
  const [b, setB] = useState<Bewertung | null>(null)
  const optionen = useMemo(() => (ex.optionen ? shuffle(ex.optionen) : null), [ex])
  const [vorher, nachher] = ex.satz.split('___')
  const wortArt = ex.art === 'wort'
  const ganz = (teil: string) => (ex.voll && teil === ex.loesung ? ex.voll : (vorher + teil + (nachher ?? '')).trim())

  const pruefen = (wert: string) => {
    if (!wert.trim()) return
    // Bei Suffixen streng: falscher Vokal = falsch. Bei ganzen Wörtern tolerant.
    const r = bewerte(wert, [ex.loesung, ...(ex.loesungAlt ?? [])], { sprache: 'tr', streng: !wortArt })
    setEingabe(wert)
    setB(r)
    sprich(ganz(ex.loesung), { auto: true })
  }

  return (
    <div className="uebung">
      <div className="uebung-typ">{wortArt ? '🧩 Wort im Satz' : '🧩 Lückentext'}</div>
      <h2 className="frage">{wortArt ? 'Welches Wort fehlt?' : 'Welche Endung passt?'}</h2>
      {ex.de && <p className="leise">„{ex.de}“</p>}
      <div className={`luecke-satz ${wortArt ? 'klein' : ''}`} lang="tr">
        {vorher}
        <span className={`luecke ${b ? b.ergebnis : ''}`}>{b ? eingabe : eingabe || '＿＿'}</span>
        {nachher}
      </div>
      {optionen ? (
        <div className={`optionen ${wortArt ? '' : 'reihe'}`}>
          {optionen.map((o) => (
            <button
              key={o}
              lang="tr"
              className={`option ${b ? (o === ex.loesung ? 'richtig' : o === eingabe ? 'falsch' : 'aus') : ''}`}
              disabled={!!b}
              onClick={() => pruefen(o)}
            >
              {o}
            </button>
          ))}
        </div>
      ) : (
        <>
          <TurkishInput value={eingabe} onChange={setEingabe} onEnter={() => pruefen(eingabe)} disabled={!!b} placeholder={wortArt ? 'Wort …' : 'Endung …'} autoFocus />
          {!b && (
            <div className="aktionen">
              <button className="btn primary gross" onClick={() => pruefen(eingabe)} disabled={!eingabe.trim()}>
                Prüfen
              </button>
            </div>
          )}
        </>
      )}
      {b && (
        <Feedback ergebnis={b.ergebnis} loesung={ganz(ex.loesung)} hinweise={b.hinweise} erklaerung={ex.erklaerung} onWeiter={() => onDone(b.ergebnis)} />
      )}
    </div>
  )
}
