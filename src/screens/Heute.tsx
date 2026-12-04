import { navigate } from '../components/router'
import { addDays, weekStart, WOCHENTAGE_KURZ } from '../lib/dates'
import { faelligeKarten } from '../lib/srs'
import { geraet } from '../lib/speech'
import { levelFortschritt, levelTitel } from '../lib/xp'
import { useStore, useStreak } from '../store'

function begruessung(): string {
  const h = new Date().getHours()
  if (h < 11) return 'Günaydın! ☀️'
  if (h < 18) return 'Merhaba! 👋'
  return 'İyi akşamlar! 🌙'
}

export function Heute() {
  const store = useStore()
  const streak = useStreak()
  const { heute, session, settings, progress, naechsteLektion } = store
  const faellig = faelligeKarten([...store.karten.values()], heute).length
  const lv = levelFortschritt(progress.xp)

  const start = weekStart(heute)
  const woche = Array.from({ length: 7 }, (_, i) => addDays(start, i))
  const lernSet = new Set(store.lerntage)
  const gelerntWoche = woche.filter((d) => lernSet.has(d)).length
  const zielErreicht = gelerntWoche >= settings.wochenziel

  const offen = session && !session.fertig && session.index < session.steps.length
  const heuteFertig = session?.fertig && session.datum === heute
  const heuteSek = store.tage.get(heute)?.sekunden ?? 0

  const ausblenden = (id: string) => store.setSettings({ ausgeblendet: [...(settings.ausgeblendet ?? []), id] })
  const sichtbar = (id: string) => !settings.ausgeblendet?.includes(id)
  const standalone = window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone
  const g = geraet()

  return (
    <div className="seite">
      <header className="kopf">
        <h1>{begruessung()}</h1>
        <div className="level-chip" title={levelTitel(lv.level)}>
          Lv {lv.level}
        </div>
      </header>

      <section className="karte streak-karte">
        <div className="streak-zahl">
          <span className={streak.heuteGelernt ? 'flamme an' : 'flamme'}>🔥</span>
          <div>
            <strong>{streak.aktuell}</strong> {streak.aktuell === 1 ? 'Tag' : 'Tage'} in Folge
            <div className="leise">
              🛡️ Streak-Schutz: {Math.max(0, settings.jokerProWoche - streak.jokerDieseWoche)} von {settings.jokerProWoche} freien Tagen diese Woche übrig
            </div>
          </div>
        </div>
        <div className="woche">
          {woche.map((d, i) => {
            const gelernt = lernSet.has(d)
            const geschuetzt = streak.geschuetzteTage.includes(d)
            return (
              <div key={d} className={`tag ${gelernt ? 'gelernt' : ''} ${geschuetzt ? 'geschuetzt' : ''} ${d === heute ? 'heute' : ''}`}>
                <span className="tag-punkt">{gelernt ? '✓' : geschuetzt ? '🛡️' : ''}</span>
                <span className="tag-name">{WOCHENTAGE_KURZ[i]}</span>
              </div>
            )
          })}
        </div>
        <div className="wochenziel">
          <div className="balken">
            <div style={{ width: `${Math.min(100, (gelerntWoche / settings.wochenziel) * 100)}%` }} />
          </div>
          <span>
            Wochenziel: {gelerntWoche} / {settings.wochenziel} Tage {zielErreicht && '🎯'}
          </span>
        </div>
      </section>

      <section className="karte cta">
        {offen ? (
          <>
            <h2>Weiter, wo du aufgehört hast</h2>
            <p className="leise">
              Schritt {session.index + 1} von {session.steps.length}
              {session.datum !== heute && ' · von einem früheren Tag'}
            </p>
            <button className="btn primary gross" onClick={() => navigate('/session')}>
              ▶️ Fortsetzen
            </button>
          </>
        ) : heuteFertig ? (
          <>
            <h2>Heute geschafft! ✔️</h2>
            <p className="leise">Gut gemacht – morgen geht es weiter. Wenn du Lust hast, geht noch eine Runde.</p>
            <button
              className="btn gross"
              onClick={() => {
                store.starteTaeglich()
                navigate('/session')
              }}
            >
              ➕ Noch eine Session
            </button>
          </>
        ) : (
          <>
            <h2>Dein Lernplan für heute</h2>
            <ul className="ablauf">
              <li>
                🔥 <strong>Aufwärmen</strong> · ca. 5 Min{' '}
                <span className="leise">{store.karten.size === 0 ? '(ab morgen)' : faellig > 0 ? `· ${faellig} fällig` : '· Gelerntes auffrischen'}</span>
              </li>
              <li>
                🆕 <strong>Neuer Stoff</strong> · ca. 12 Min <span className="leise">{naechsteLektion ? `· ${naechsteLektion.titel}` : '· Extra-Training'}</span>
              </li>
              <li>
                💬 <strong>Anwenden</strong> · ca. 5 Min <span className="leise">· Dialog & Sätze</span>
              </li>
              <li>
                🎬 <strong>Bonus</strong> · Filmszene
              </li>
            </ul>
            <button
              className="btn primary gross"
              onClick={() => {
                store.starteTaeglich()
                navigate('/session')
              }}
            >
              Los geht’s! 🚀
            </button>
          </>
        )}
        {heuteSek > 0 && <p className="leise mitte">Heute gelernt: {Math.round(heuteSek / 60)} Min.</p>}
      </section>

      {!naechsteLektion && store.freieUnits.some((u) => !progress.tests[u]?.bestanden) && (
        <section className="karte hinweis">
          <h3>🏁 Bereit für den Einheitentest?</h3>
          <p>Du hast alle Lektionen dieser Einheit geschafft. Mit dem Test schaltest du die nächste Einheit frei.</p>
          <button className="btn primary" onClick={() => navigate('/pfad')}>
            Zum Lernpfad
          </button>
        </section>
      )}

      <section className="karte level-karte">
        <div className="zeile">
          <strong>
            Level {lv.level} · {levelTitel(lv.level)}
          </strong>
          <span className="leise">{progress.xp} XP</span>
        </div>
        <div className="balken">
          <div style={{ width: `${(lv.imLevel / lv.bisNaechstes) * 100}%` }} />
        </div>
        <div className="leise">Noch {lv.bisNaechstes - lv.imLevel} XP bis Level {lv.level + 1}</div>
      </section>

      {!standalone && sichtbar('installieren') && (
        <section className="karte hinweis">
          <h3>📲 Als App installieren</h3>
          {g === 'ios' ? (
            <p>
              In Safari unten auf <strong>Teilen</strong> (Quadrat mit Pfeil) tippen → <strong>„Zum Home-Bildschirm“</strong>. Dann startet die App wie eine richtige App – auch offline.
            </p>
          ) : (
            <p>
              In Chrome oben rechts auf <strong>⋮</strong> tippen → <strong>„App installieren“</strong> bzw. <strong>„Zum Startbildschirm hinzufügen“</strong>. Danach funktioniert sie auch offline.
            </p>
          )}
          <button className="btn link" onClick={() => ausblenden('installieren')}>
            Ausblenden
          </button>
        </section>
      )}

      {sichtbar('erinnerung') && (
        <section className="karte hinweis">
          <h3>⏰ Tägliche Erinnerung</h3>
          <p>Eine feste Uhrzeit hilft enorm beim Dranbleiben. Richte dir in einer Minute eine Erinnerung ein.</p>
          <div className="aktionen reihe">
            <button className="btn primary" onClick={() => navigate('/einstellungen')}>
              Einrichten
            </button>
            <button className="btn link" onClick={() => ausblenden('erinnerung')}>
              Später
            </button>
          </div>
        </section>
      )}
    </div>
  )
}
