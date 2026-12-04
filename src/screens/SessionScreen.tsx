// Läuft eine tägliche Session oder einen Einheitentest durch.
import { useEffect, useRef, useState } from 'react'
import { navigate } from '../components/router'
import { ExerciseView } from '../exercises/ExerciseView'
import { CONTENT, LESSONS } from '../lib/content'
import { addDays } from '../lib/dates'
import { PHASEN_INFO, testQuote, type Phase } from '../lib/session'
import { stopSprechen } from '../lib/speech'
import { useStore, type SessionArt } from '../store'


function mmss(sek: number) {
  return `${Math.floor(sek / 60)}:${String(sek % 60).padStart(2, '0')}`
}

export function SessionScreen({ art }: { art: SessionArt }) {
  const store = useStore()
  const s = art === 'taeglich' ? store.session : store.test
  const [, setTick] = useState(0)
  const offen = useRef(0)

  // Aktive Lernzeit zählen (nur wenn die Seite sichtbar ist), alle 10 s speichern
  useEffect(() => {
    if (!s || s.fertig) return
    const t = setInterval(() => {
      if (document.visibilityState !== 'visible') return
      offen.current++
      setTick((x) => x + 1)
      if (offen.current >= 10) {
        store.zeit(art, offen.current)
        offen.current = 0
      }
    }, 1000)
    return () => {
      clearInterval(t)
      if (offen.current) store.zeit(art, offen.current)
      offen.current = 0
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s?.id, s?.fertig, art])

  // Ende erreicht → abschließen
  useEffect(() => {
    if (s && !s.fertig && s.index >= s.steps.length) {
      if (offen.current) store.zeit(art, offen.current)
      offen.current = 0
      store.beenden(art)
    }
  }, [s, art, store])

  useEffect(() => () => stopSprechen(), [])

  if (!s) {
    return (
      <div className="seite">
        <p>Keine aktive Session.</p>
        <button className="btn primary gross" onClick={() => navigate('/')}>
          Zur Startseite
        </button>
      </div>
    )
  }

  if (s.fertig || s.index >= s.steps.length) return <Zusammenfassung art={art} />

  const step = s.steps[s.index]
  const gesamtSek = s.aktivSek + offen.current
  const phasen: Phase[] = art === 'test' ? ['test'] : (['wiederholung', 'neu', 'anwenden', 'bonus'] as Phase[]).filter((p) => s.steps.some((x) => x.phase === p))
  const zielSek = phasen.reduce((sum, p) => sum + PHASEN_INFO[p].minuten * 60, 0)

  return (
    <div className="session">
      <header className="session-kopf">
        <button
          className="btn icon"
          aria-label="Pause – später weitermachen"
          onClick={() => {
            stopSprechen()
            navigate('/')
          }}
        >
          ✕
        </button>
        <div className="phasen">
          {phasen.map((p) => {
            const alle = s.steps.filter((x) => x.phase === p)
            const erledigt = s.steps.slice(0, s.index).filter((x) => x.phase === p).length
            return (
              <div key={p} className={`phase ${p === step.phase ? 'aktiv' : ''}`} style={{ flex: Math.max(1, PHASEN_INFO[p].minuten) }}>
                <div className="phase-balken">
                  <div style={{ width: `${(erledigt / Math.max(1, alle.length)) * 100}%` }} />
                </div>
                <div className="phase-name">{PHASEN_INFO[p].titel}</div>
              </div>
            )
          })}
        </div>
        <div className="timer" title="Lernzeit heute in dieser Session">
          ⏱ {mmss(Math.min(gesamtSek, 99 * 60))}
          {art === 'taeglich' && <div className="timer-balken"><div style={{ width: `${Math.min(100, (gesamtSek / zielSek) * 100)}%` }} /></div>}
        </div>
      </header>
      {step.nochmal && <div className="nochmal-hinweis">🔁 Zweite Chance</div>}
      <main className="session-inhalt">
        <ExerciseView key={step.key} ex={step.ex} onDone={(e, q, d) => store.antwort(art, step, e, q, d)} />
      </main>
    </div>
  )
}

function Zusammenfassung({ art }: { art: SessionArt }) {
  const store = useStore()
  const s = art === 'taeglich' ? store.session : store.test
  if (!s) return null
  const bewertet = s.stats.richtig + s.stats.fast + s.stats.falsch
  const quote = bewertet ? Math.round(((s.stats.richtig + s.stats.fast * 0.5) / bewertet) * 100) : 100
  const morgen = [...store.karten.values()].filter((k) => k.faellig <= addDays(store.heute, 1)).length
  const lesson = s.lessonId ? LESSONS.get(s.lessonId) : null

  if (art === 'test' && s.unitId) {
    const q = testQuote(s)
    const ab = CONTENT[s.unitId]?.test.bestehenAb ?? 0.7
    const ok = q >= ab
    return (
      <div className="seite mitte">
        <div className="gross-emoji">{ok ? '🏆' : '💪'}</div>
        <h1>{ok ? 'Test bestanden!' : 'Fast geschafft!'}</h1>
        <p className="riesig">{Math.round(q * 100)} %</p>
        <p>{ok ? 'Die nächste Einheit ist jetzt freigeschaltet. Tebrikler! 🎉' : `Zum Bestehen brauchst du ${Math.round(ab * 100)} %. Wiederhole ein paar Tage und versuch es dann nochmal – du schaffst das!`}</p>
        <p className="leise">+{s.stats.xp} XP</p>
        <button
          className="btn primary gross"
          onClick={() => {
            store.verwerfen('test')
            navigate('/pfad')
          }}
        >
          Zum Lernpfad
        </button>
      </div>
    )
  }

  const minuten = Math.max(1, Math.round(s.aktivSek / 60))
  return (
    <div className="seite mitte">
      <div className="gross-emoji">🎉</div>
      <h1>Aferin! Session geschafft.</h1>
      <div className="kacheln-stat">
        <div>
          <strong>{minuten}</strong>
          <span>Minuten</span>
        </div>
        <div>
          <strong>+{s.stats.xp}</strong>
          <span>XP</span>
        </div>
        <div>
          <strong>{quote} %</strong>
          <span>Treffer</span>
        </div>
        <div>
          <strong>{s.neueWoerter.length}</strong>
          <span>neue Wörter</span>
        </div>
      </div>
      {lesson && <p>Lektion „{lesson.titel}“ abgeschlossen ✔️</p>}
      <p className="leise">Morgen fällig: etwa {morgen} Karten zum Wiederholen.</p>
      <button className="btn primary gross" onClick={() => navigate('/')}>
        Fertig für heute
      </button>
    </div>
  )
}
