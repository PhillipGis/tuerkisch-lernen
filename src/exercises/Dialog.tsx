// Hörverständnis eines Dialogs, Dialog-Rollenspiel und Bonus-Filmszene
import { useEffect, useMemo, useRef, useState } from 'react'
import { AudioButton } from '../components/AudioButton'
import { Feedback } from '../components/Feedback'
import { useOhneTon } from '../components/OhneTon'
import { DIALOGUES, FILMS } from '../lib/content'
import { shuffle } from '../lib/random'
import { ohneTonModus, sprich, stopSprechen } from '../lib/speech'
import type { DialogLine, Exercise } from '../types'
import type { ExProps } from './types'

function Zeile({ z, zeigeText, zeigeDe, ichSeite = true }: { z: DialogLine; zeigeText: boolean; zeigeDe: boolean; ichSeite?: boolean }) {
  return (
    <div className={`sprechblase ${z.ich && ichSeite ? 'ich' : ''}`}>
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

/** Spielt Zeilen nacheinander ab; gibt Start/Stopp und die aktive Zeile zurück. */
function useAbspielen(zeilen: DialogLine[]) {
  const [aktiv, setAktiv] = useState(-1)
  const [laeuft, setLaeuft] = useState(false)
  const abbruch = useRef(false)
  useEffect(
    () => () => {
      abbruch.current = true
      stopSprechen()
    },
    [],
  )
  const start = async (langsam = false) => {
    abbruch.current = false
    setLaeuft(true)
    for (let i = 0; i < zeilen.length; i++) {
      if (abbruch.current) break
      setAktiv(i)
      await sprich(zeilen[i].tr, { langsam })
      await new Promise((r) => setTimeout(r, 350))
    }
    setAktiv(-1)
    setLaeuft(false)
  }
  const stopp = () => {
    abbruch.current = true
    stopSprechen()
    setLaeuft(false)
    setAktiv(-1)
  }
  return { aktiv, laeuft, start, stopp }
}

export function DialogHoeren({ ex, onDone }: ExProps<Extract<Exercise, { typ: 'dialog' }>>) {
  const d = DIALOGUES.get(ex.dialogId)
  const [ohneTon] = useOhneTon()
  const [zeigeText, setZeigeText] = useState(ohneTon)
  const [zeigeDe, setZeigeDe] = useState(false)
  const [frageNr, setFrageNr] = useState(-1) // -1 = Dialog anhören
  const [gewaehlt, setGewaehlt] = useState<number | null>(null)
  const [punkte, setPunkte] = useState(0)
  const spieler = useAbspielen(d?.zeilen ?? [])
  const fragenOrdnung = useMemo(() => d?.fragen.map((f) => shuffle(f.optionen.map((_, i) => i))) ?? [], [d])

  if (!d) return <button className="btn primary gross" onClick={() => onDone('info')}>Weiter</button>

  if (frageNr >= 0) {
    const f = d.fragen[frageNr]
    const fertig = gewaehlt !== null
    const letzte = frageNr === d.fragen.length - 1
    return (
      <div className="uebung">
        <div className="uebung-typ">
          💬 Verständnis · Frage {frageNr + 1}/{d.fragen.length}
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
      <div className="uebung-typ">{ohneTon ? '💬 Dialog lesen' : '👂 Hörverständnis'}</div>
      <h2 className="frage">{d.titel}</h2>
      <p className="leise">{d.situation}</p>
      <div className="aktionen reihe">
        <button className="btn primary" onClick={() => (spieler.laeuft ? spieler.stopp() : spieler.start())}>
          {spieler.laeuft ? '⏹ Stopp' : '▶️ Abspielen'}
        </button>
        <button className="btn" disabled={spieler.laeuft} onClick={() => spieler.start(true)}>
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
      {!zeigeText && <p className="leise klein">Tipp: Erst ohne Text hören, dann mit. Kein Ton? Einfach „Text zeigen“ antippen.</p>}
      <div className="dialog">
        {d.zeilen.map((z, i) => (
          <div key={i} className={spieler.aktiv === i ? 'aktiv-zeile' : ''}>
            <Zeile z={z} ichSeite={false} zeigeText={zeigeText} zeigeDe={zeigeDe} />
          </div>
        ))}
      </div>
      <button
        className="btn primary gross"
        onClick={() => {
          spieler.stopp()
          setFrageNr(0)
        }}
      >
        Zu den Fragen
      </button>
    </div>
  )
}

/**
 * Gesprächsablauf: Zeilen der anderen erscheinen nacheinander (mit Ton, wenn an),
 * bei meinen Zeilen wähle ich die passende Antwort.
 */
function RollenspielAblauf({ zeilen, onFertig }: { zeilen: DialogLine[]; onFertig: (fehler: number) => void }) {
  const [pos, setPos] = useState(0)
  const [fehler, setFehler] = useState(0)
  const [falschGewaehlt, setFalschGewaehlt] = useState<string[]>([])
  const [zeigeDe, setZeigeDe] = useState(false)
  const [warte, setWarte] = useState(false)
  const ende = useRef<HTMLDivElement>(null)
  const optionen = useMemo(() => {
    const z = zeilen[pos]
    return z?.ich ? shuffle([z.tr, ...(z.falsch ?? [])]) : []
  }, [zeilen, pos])

  // Zeilen der Gegenseite automatisch zeigen (und vorlesen) und weitergehen
  useEffect(() => {
    if (pos >= zeilen.length) {
      onFertig(fehler)
      return
    }
    const z = zeilen[pos]
    if (z.ich) return
    let aktiv = true
    const warte = ohneTonModus() ? 900 + z.tr.length * 25 : 300
    sprich(z.tr, { auto: true }).then(() => {
      if (aktiv) setTimeout(() => aktiv && setPos((p) => p + 1), warte)
    })
    return () => {
      aktiv = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zeilen, pos])

  useEffect(() => {
    ende.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [pos, falschGewaehlt])

  const aktuelle = zeilen[pos]
  return (
    <>
      <label className="schalter-reihe">
        <input type="checkbox" checked={zeigeDe} onChange={(e) => setZeigeDe(e.target.checked)} /> Übersetzung zeigen
      </label>
      <div className="dialog">
        {zeilen.slice(0, pos).map((z, i) => (
          <Zeile key={i} z={z} zeigeText zeigeDe={zeigeDe} />
        ))}
        {aktuelle && !aktuelle.ich && (
          <div className="sprechblase tippt">
            <div className="sprecher">{aktuelle.sprecher}</div>
            <div>…</div>
          </div>
        )}
      </div>
      {aktuelle?.ich && (
        <>
          <p className="leise">
            Was sagst du?{zeigeDe && <em> („{aktuelle.de}“)</em>}
          </p>
          <div className="optionen">
            {optionen.map((o) => (
              <button
                key={o}
                lang="tr"
                className={`option ${falschGewaehlt.includes(o) ? 'falsch' : ''}`}
                disabled={falschGewaehlt.includes(o) || warte}
                onClick={() => {
                  if (o === aktuelle.tr) {
                    setFalschGewaehlt([])
                    setWarte(true)
                    sprich(o, { auto: true }).then(() => {
                      setWarte(false)
                      setPos((p) => p + 1)
                    })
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
      <div ref={ende} />
    </>
  )
}

function bewertungAus(fehler: number, meineZeilen: number) {
  return fehler === 0 ? 'richtig' : fehler <= Math.max(1, meineZeilen / 2) ? 'fast' : 'falsch'
}

export function Rollenspiel({ ex, onDone }: ExProps<Extract<Exercise, { typ: 'rollenspiel' }>>) {
  const d = DIALOGUES.get(ex.dialogId)
  const [fehler, setFehler] = useState<number | null>(null)
  if (!d) return <button className="btn primary gross" onClick={() => onDone('info')}>Weiter</button>
  const meine = d.zeilen.filter((z) => z.ich).length
  const ergebnis = fehler === null ? null : bewertungAus(fehler, meine)
  return (
    <div className="uebung">
      <div className="uebung-typ">🎭 Rollenspiel</div>
      <h2 className="frage">{d.titel}</h2>
      <p className="leise">{d.situation}</p>
      <RollenspielAblauf zeilen={d.zeilen} onFertig={setFehler} />
      {ergebnis && (
        <Feedback
          ergebnis={ergebnis}
          hinweise={[fehler === 0 ? 'Perfektes Gespräch!' : `${fehler} kleine Umwege – das Gespräch hat trotzdem geklappt.`]}
          onWeiter={() => onDone(ergebnis)}
        />
      )}
    </div>
  )
}

export function Filmszene({ ex, onDone }: ExProps<Extract<Exercise, { typ: 'film' }>>) {
  const f = FILMS.get(ex.filmId)
  const [modus, setModus] = useState<'ansehen' | 'spielen' | 'fertig'>('ansehen')
  const [fehler, setFehler] = useState(0)
  const [zeigeDe, setZeigeDe] = useState(true)
  const spieler = useAbspielen(f?.zeilen ?? [])
  if (!f) return <button className="btn primary gross" onClick={() => onDone('info')}>Weiter</button>
  const hatRolle = f.zeilen.some((z) => z.ich)
  const meine = f.zeilen.filter((z) => z.ich).length

  return (
    <div className="uebung film">
      <div className="uebung-typ">🎬 Bonus-Szene</div>
      <div className="film-kopf">
        <div className="film-klappe">🎬</div>
        <div>
          <h2 className="frage">{f.titel}</h2>
          <div className="leise klein">
            inspiriert von <strong>„{f.film}“</strong> ({f.jahr})
          </div>
        </div>
      </div>

      {modus === 'ansehen' && (
        <>
          <p className="film-inspiration">{f.inspiration}</p>
          {f.zitat && (
            <div className="film-zitat">
              <div className="leise klein">Berühmtes Zitat · Original: „{f.zitat.original}“</div>
              <div className="film-zitat-tr" lang="tr">
                „{f.zitat.tr}“ <AudioButton text={f.zitat.tr} />
              </div>
              <div className="leise">„{f.zitat.de}“</div>
              <div className="leise klein">Türkisch: unsere Übersetzung, nicht die offizielle Synchronfassung.</div>
            </div>
          )}
          <div className="aktionen reihe">
            <button className="btn" onClick={() => (spieler.laeuft ? spieler.stopp() : spieler.start())}>
              {spieler.laeuft ? '⏹ Stopp' : '▶️ Szene abspielen'}
            </button>
            <label className="schalter-reihe">
              <input type="checkbox" checked={zeigeDe} onChange={(e) => setZeigeDe(e.target.checked)} /> Deutsch
            </label>
          </div>
          <div className="dialog">
            {f.zeilen.map((z, i) => (
              <div key={i} className={spieler.aktiv === i ? 'aktiv-zeile' : ''}>
                <Zeile z={z} zeigeText zeigeDe={zeigeDe} ichSeite={false} />
              </div>
            ))}
          </div>
          {f.umgangssprache && f.umgangssprache.length > 0 && (
            <div className="umgangssprache">
              <div className="umgangssprache-titel">🗯️ So redet man wirklich</div>
              {f.umgangssprache.map((u, i) => (
                <div key={i} className="us-eintrag">
                  <div>
                    <strong lang="tr">{u.tr}</strong> <AudioButton text={u.tr} /> – {u.de}
                  </div>
                  <div className="leise klein">{u.erklaerung}</div>
                </div>
              ))}
            </div>
          )}
          <button
            className="btn primary gross"
            onClick={() => {
              spieler.stopp()
              if (hatRolle) setModus('spielen')
              else onDone('richtig')
            }}
          >
            {hatRolle ? '🎭 Jetzt spielst du mit!' : 'Weiter'}
          </button>
        </>
      )}

      {modus === 'spielen' && (
        <>
          <p className="leise">Du spielst die markierte Rolle. Wähle jeweils deinen Satz.</p>
          <RollenspielAblauf
            zeilen={f.zeilen}
            onFertig={(n) => {
              setFehler(n)
              setModus('fertig')
            }}
          />
        </>
      )}

      {modus === 'fertig' && (
        <Feedback
          ergebnis={bewertungAus(fehler, meine)}
          hinweise={['🎬 Klappe! Die Szene ist im Kasten.']}
          weiterText="Session abschließen"
          onWeiter={() => onDone(bewertungAus(fehler, meine))}
        />
      )}
    </div>
  )
}
