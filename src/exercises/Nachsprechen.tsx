// Nachsprechen: mit Spracherkennung (wenn verfügbar) oder Selbstbewertung
import { useEffect, useRef, useState } from 'react'
import { AudioButton } from '../components/AudioButton'
import { Feedback } from '../components/Feedback'
import { bewerteGesprochen, type Ergebnis } from '../lib/evaluate'
import { erkennungVerfuegbar, hoereZu, sprich, type Erkennung } from '../lib/speech'
import { useStore } from '../store'
import type { Exercise } from '../types'
import type { ExProps } from './types'

export function Nachsprechen({ ex, onDone }: ExProps<Extract<Exercise, { typ: 'nachsprechen' }>>) {
  const { settings } = useStore()
  const [status, setStatus] = useState<'bereit' | 'hoert' | 'fertig' | 'selbst'>('bereit')
  const [erkannt, setErkannt] = useState<string>('')
  const [ergebnis, setErgebnis] = useState<Ergebnis | null>(null)
  const [fehler, setFehler] = useState('')
  const erkennung = useRef<Erkennung | null>(null)
  const mitMikro = settings.spracherkennung && erkennungVerfuegbar()

  useEffect(() => {
    if (settings.autoplay) sprich(ex.tr, { auto: true })
    return () => erkennung.current?.stopp()
  }, [ex, settings.autoplay])

  const aufnehmen = async () => {
    setFehler('')
    setStatus('hoert')
    const e = hoereZu()
    erkennung.current = e
    try {
      const r = await e.ergebnis
      if (!r.length) {
        setFehler('Ich habe nichts gehört. Versuch es nochmal – oder bewerte dich selbst.')
        setStatus('bereit')
        return
      }
      setErkannt(r[0])
      setErgebnis(bewerteGesprochen(r, ex.tr))
      setStatus('fertig')
    } catch (err) {
      const msg = (err as Error).message
      setFehler(
        msg === 'not-allowed' || msg === 'service-not-allowed'
          ? 'Kein Zugriff aufs Mikrofon. Du kannst dich stattdessen selbst bewerten.'
          : 'Die Spracherkennung hat gerade nicht geklappt. Bewerte dich einfach selbst.',
      )
      setStatus('bereit')
    }
  }

  return (
    <div className="uebung">
      <div className="uebung-typ">🗣️ Nachsprechen</div>
      <h2 className="frage">Hör zu und sprich laut nach.</h2>
      <div className="tr-gross" lang="tr">
        {ex.tr}
      </div>
      <p className="leise mitte">{ex.de}</p>
      <div className="audio-zeile">
        <AudioButton text={ex.tr} gross />
        <AudioButton text={ex.tr} langsam gross />
      </div>

      {status === 'bereit' && (
        <div className="aktionen">
          {mitMikro && (
            <button className="btn primary gross" onClick={aufnehmen}>
              🎤 Sprechen
            </button>
          )}
          <button className={`btn ${mitMikro ? 'link' : 'primary gross'}`} onClick={() => setStatus('selbst')}>
            {mitMikro ? 'Ohne Mikrofon – selbst bewerten' : 'Ich habe es laut gesagt'}
          </button>
          {fehler && <p className="leise">{fehler}</p>}
        </div>
      )}
      {status === 'hoert' && (
        <div className="aktionen">
          <div className="hoert">🎤 Ich höre zu …</div>
          <button className="btn" onClick={() => erkennung.current?.stopp()}>
            Fertig
          </button>
        </div>
      )}
      {status === 'selbst' && (
        <>
          <p className="leise mitte">Hör dir das Original nochmal an. Wie klang es?</p>
          <div className="bewertung">
            <button className="btn falsch" onClick={() => onDone('falsch', 2)}>
              Nochmal üben
            </button>
            <button className="btn fast" onClick={() => onDone('fast', 3)}>
              Fast
            </button>
            <button className="btn richtig" onClick={() => onDone('richtig', 4)}>
              Klang gleich
            </button>
          </div>
        </>
      )}
      {status === 'fertig' && ergebnis && (
        <Feedback
          ergebnis={ergebnis}
          loesung={ex.tr}
          hinweise={[`Erkannt: „${erkannt}“`, ...(ergebnis === 'falsch' ? ['Spracherkennung ist nicht perfekt – hör genau hin und versuch es beim nächsten Mal wieder.'] : [])]}
          onWeiter={() => onDone(ergebnis === 'falsch' ? 'fast' : ergebnis, ergebnis === 'falsch' ? 2 : undefined)}
        />
      )}
    </div>
  )
}
