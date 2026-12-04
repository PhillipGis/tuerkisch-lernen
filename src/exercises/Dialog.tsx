// Hörverständnis eines Dialogs und Dialog-Rollenspiel
import { useEffect, useMemo, useRef, useState } from 'react'
import { AudioButton } from '../components/AudioButton'
import { Feedback } from '../components/Feedback'
import { DIALOGUES } from '../lib/content'
import { shuffle } from '../lib/random'
import { sprich, stopSprechen } from '../lib/speech'
import type { DialogLine, Exercise } from '../types'
import type { ExProps } from './types'

function Zeile({ z, zeigeText, zeigeDe }: { z: DialogLine; zeigeText: boolean; zeigeDe: boolean }) {
  return (
    <div className={`sprechblase ${z.ich ? 'ich' : ''}`}>
      <div className="sprecher">{z.sprecher}</div>
      {zeigeText ? (
        <div lang="tr">
          {z.tr} <AudioButton text={z.tr} />
        </div>
      ) : (
        <div className="verdeckt">
          ••• <AudioButton text={z.tr} />
        </div>
      )}
      {zeigeDe && <div className="leise">{z.de}</div>}
    </div>
  )
}

export function DialogHoeren({ ex, onDone }: ExProps<Extract<Exercise, { typ: 'dialog' }>>) {
  const d = DIALOGUES.get(ex.dialogId)
  const [laeuft, setLaeuft] = useState(false)
  const [aktiv, setAktiv] = useState(-1)
  const [zeigeText, setZeigeText] = useState(false)
  const [zeigeDe, setZeigeDe] = useState(false)
  const [frageNr, setFrageNr] = useState(-1) // -1 = Dialog anhören
  const [gewaehlt, setGewaehlt] = useState<number | null>(null)
  const [punkte, setPunkte] = useState(0)
  const abbruch = useRef(false)

  const fragenOrdnung = useMemo(() => d?.fragen.map((f) => shuffle(f.optionen.map((_, i) => i))) ?? [], [d])
  useEffect(() => () => {
    abbruch.current = true
    stopSprechen()
  }, [])

  if (!d) return <button className="btn primary gross" onClick={() => onDone('info')}>Weiter</button>

  const abspielen = async (langsam = false) => {
    abbruch.current = false
    setLaeuft(true)
    for (let i = 0; i < d.zeilen.length; i++) {
      if (abbruch.current) break
      setAktiv(i)
      await sprich(d.zeilen[i].tr, { langsam })
      await new Promise((r) => setTimeout(r, 350))
    }
    setAktiv(-1)
    setLaeuft(false)
  }

  if (frageNr >= 0) {
    const f = d.fragen[frageNr]
    const fertig = gewaehlt !== null
    const letzte = frageNr === d.fragen.length - 1
    return (
      <div className="uebung">
        <div className="uebung-typ">
          👂 Verständnis · Frage {frageNr + 1}/{d.fragen.length}
        </div>
        <h2 className="frage">{f.frage}</h2>
        <div className="optionen">
          {fragenOrdnung[frageNr].map((i) => (
            <button
              key={i}
              className={`option ${!fertig ? '' : i === f.richtig ? 'richtig' : i === gewaehlt ? 'falsch' : 'aus'}`}
              disabled={fertig}
              onClick={() => {
                setGewaehlt(i)
                if (i === f.richtig) setPunkte((p) => p + 1)
              }}
            >
              {f.optionen[i]}
            </button>
          ))}
        </div>
        {!fertig && (
          <button className="btn link" onClick={() => setFrageNr(-1)}>
            Dialog nochmal ansehen
          </button>
        )}
        {fertig && (
          <Feedback
            ergebnis={gewaehlt === f.richtig ? 'richtig' : 'falsch'}
            hinweise={gewaehlt !== f.richtig ? [`Richtig: ${f.optionen[f.richtig]}`] : []}
            weiterText={letzte ? 'Weiter' : 'Nächste Frage'}
            onWeiter={() => {
              if (letzte) {
                const quote = punkte / d.fragen.length
                onDone(quote >= 0.99 ? 'richtig' : quote >= 0.5 ? 'fast' : 'falsch')
              } else {
                setFrageNr(frageNr + 1)
                setGewaehlt(null)
              }
            }}
          />
        )}
      </div>
    )
  }

  return (
    <div className="uebung">
      <div className="uebung-typ">👂 Hörverständnis</div>
      <h2 className="frage">{d.titel}</h2>
      <p className="leise">{d.situation}</p>
      <div className="aktionen reihe">
        <button className="btn primary" onClick={() => (laeuft ? ((abbruch.current = true), stopSprechen()) : abspielen())}>
          {laeuft ? '⏹ Stopp' : '▶️ Abspielen'}
        </button>
        <button className="btn" disabled={laeuft} onClick={() => abspielen(true)}>
          🐢 Langsam
        </button>
      </div>
      <div className="schalter-reihe">
        <label>
          <input type="checkbox" checked={zeigeText} onChange={(e) => setZeigeText(e.target.checked)} /> Text zeigen
        </label>
        <label>
          <input type="checkbox" checked={zeigeDe} onChange={(e) => setZeigeDe(e.target.checked)} /> Übersetzung
        </label>
      </div>
      <div className="dialog">
        {d.zeilen.map((z, i) => (
          <div key={i} className={aktiv === i ? 'aktiv-zeile' : ''}>
            <Zeile z={{ ...z, ich: false }} zeigeText={zeigeText} zeigeDe={zeigeDe} />
          </div>
        ))}
      </div>
      <p className="leise mitte">Tipp: Erst ohne Text hören, dann mit.</p>
      <button
        className="btn primary gross"
        onClick={() => {
          abbruch.current = true
          stopSprechen()
          setFrageNr(0)
        }}
      >
        Zu den Fragen
      </button>
    </div>
  )
}

export function Rollenspiel({ ex, onDone }: ExProps<Extract<Exercise, { typ: 'rollenspiel' }>>) {
  const d = DIALOGUES.get(ex.dialogId)
  const [pos, setPos] = useState(0) // Index der nächsten Zeile
  const [fehler, setFehler] = useState(0)
  const [falschGewaehlt, setFalschGewaehlt] = useState<string[]>([])
  const [zeigeDe, setZeigeDe] = useState(false)
  const ende = useRef<HTMLDivElement>(null)

  const optionen = useMemo(() => {
    const z = d?.zeilen[pos]
    return z?.ich ? shuffle([z.tr, ...(z.falsch ?? [])]) : []
  }, [d, pos])

  // Zeilen der Gegenseite automatisch abspielen und weitergehen
  useEffect(() => {
    if (!d || pos >= d.zeilen.length) return
    const z = d.zeilen[pos]
    if (z.ich) return
    let aktiv = true
    sprich(z.tr).then(() => {
      if (aktiv) setTimeout(() => aktiv && setPos((p) => p + 1), 300)
    })
    return () => {
      aktiv = false
    }
  }, [d, pos])

  useEffect(() => {
    ende.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [pos, falschGewaehlt])

  if (!d) return <button className="btn primary gross" onClick={() => onDone('info')}>Weiter</button>
  const fertig = pos >= d.zeilen.length
  const aktuelle = d.zeilen[pos]
  const meineZeilen = d.zeilen.filter((z) => z.ich).length

  return (
    <div className="uebung">
      <div className="uebung-typ">🎭 Rollenspiel</div>
      <h2 className="frage">{d.titel}</h2>
      <p className="leise">{d.situation}</p>
      <label className="schalter-reihe">
        <input type="checkbox" checked={zeigeDe} onChange={(e) => setZeigeDe(e.target.checked)} /> Übersetzung zeigen
      </label>
      <div className="dialog">
        {d.zeilen.slice(0, pos).map((z, i) => (
          <Zeile key={i} z={z} zeigeText zeigeDe={zeigeDe} />
        ))}
        {!fertig && !aktuelle.ich && (
          <div className="sprechblase tippt">
            <div className="sprecher">{aktuelle.sprecher}</div>
            <div>…</div>
          </div>
        )}
      </div>
      {!fertig && aktuelle.ich && (
        <>
          <p className="leise">Was sagst du?{zeigeDe && <em> („{aktuelle.de}“)</em>}</p>
          <div className="optionen">
            {optionen.map((o) => (
              <button
                key={o}
                lang="tr"
                className={`option ${falschGewaehlt.includes(o) ? 'falsch' : ''}`}
                disabled={falschGewaehlt.includes(o)}
                onClick={() => {
                  if (o === aktuelle.tr) {
                    setFalschGewaehlt([])
                    sprich(o).then(() => setPos((p) => p + 1))
                  } else {
                    setFehler((f) => f + 1)
                    setFalschGewaehlt([...falschGewaehlt, o])
                  }
                }}
              >
                {o}
              </button>
            ))}
          </div>
          {falschGewaehlt.length > 0 && <p className="leise">Das passt hier nicht ganz – versuch es nochmal. 🙂</p>}
        </>
      )}
      {fertig && (
        <Feedback
          ergebnis={fehler === 0 ? 'richtig' : fehler <= meineZeilen / 2 ? 'fast' : 'falsch'}
          hinweise={[fehler === 0 ? 'Perfektes Gespräch!' : `${fehler} kleine Umwege – das Gespräch hat trotzdem geklappt.`]}
          onWeiter={() => onDone(fehler === 0 ? 'richtig' : fehler <= meineZeilen / 2 ? 'fast' : 'falsch')}
        />
      )}
      <div ref={ende} />
    </div>
  )
}
