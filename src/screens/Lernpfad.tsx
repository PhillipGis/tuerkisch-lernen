import { navigate } from '../components/router'
import { CONTENT, UNITS } from '../lib/content'
import { useStore } from '../store'

export function Lernpfad() {
  const store = useStore()
  const { progress, freieUnits, naechsteLektion } = store

  return (
    <div className="seite">
      <header className="kopf">
        <h1>Lernpfad</h1>
      </header>
      <p className="leise">12 Einheiten bis A1. Jede Einheit: ein Alltagsthema + ein Grammatik-Schwerpunkt. Mit dem Einheitentest (ab 70 %) schaltest du die nächste frei.</p>
      <div className="pfad">
        {UNITS.map((u) => {
          const c = CONTENT[u.id]
          const frei = freieUnits.includes(u.id)
          const test = progress.tests[u.id]
          const lektionen = c?.lessons ?? []
          const fertig = lektionen.filter((l) => progress.abgeschlossen.includes(l.id)).length
          const alleFertig = lektionen.length > 0 && fertig === lektionen.length
          const status = test?.bestanden ? 'bestanden' : frei ? 'frei' : 'gesperrt'
          return (
            <section key={u.id} className={`einheit ${status}`}>
              <div className="einheit-kopf">
                <div className="einheit-nr">{test?.bestanden ? '★' : u.nr}</div>
                <div>
                  <h2>{u.titel}</h2>
                  <div className="leise">{u.thema}</div>
                </div>
              </div>
              <div className="einheit-grammatik">📘 {u.grammatik.join(' · ')}</div>
              <div className="leise klein">🗂️ {u.wortfelder}</div>
              {!u.verfuegbar && <div className="badge">Kommt bald</div>}
              {u.verfuegbar && !frei && <div className="badge">🔒 Erst Einheit {u.nr - 1} abschließen</div>}
              {frei && c && (
                <>
                  <div className="balken">
                    <div style={{ width: `${(fertig / lektionen.length) * 100}%` }} />
                  </div>
                  <ol className="lektionen">
                    {lektionen.map((l) => {
                      const ok = progress.abgeschlossen.includes(l.id)
                      const als = naechsteLektion?.id === l.id
                      return (
                        <li key={l.id} className={`${ok ? 'ok' : ''} ${als ? 'naechste' : ''}`}>
                          <span className="lek-status">{ok ? '✓' : als ? '▶' : '○'}</span>
                          <div>
                            <strong>{l.titel}</strong>
                            <div className="leise klein">{l.ziel}</div>
                          </div>
                        </li>
                      )
                    })}
                  </ol>
                  <div className="aktionen reihe">
                    <button className="btn" onClick={() => navigate(`/woerter/${u.id}`)}>
                      🗂️ Wörter
                    </button>
                    <button className="btn" onClick={() => navigate(`/grammatik/${u.id}`)}>
                      📘 Grammatik
                    </button>
                  </div>
                  <div className="test-zeile">
                    {test && <span className="leise">Bestes Testergebnis: {Math.round(test.beste * 100)} %</span>}
                    <button
                      className={`btn ${alleFertig && !test?.bestanden ? 'primary' : ''}`}
                      onClick={() => {
                        store.starteTest(u.id)
                        navigate('/test')
                      }}
                    >
                      {test?.bestanden ? '🔁 Test wiederholen' : alleFertig ? '🏁 Einheitentest starten' : '⏩ Test jetzt schon versuchen'}
                    </button>
                  </div>
                </>
              )}
            </section>
          )
        })}
        <section className="einheit gesperrt">
          <div className="einheit-kopf">
            <div className="einheit-nr">🎓</div>
            <div>
              <h2>A1-Abschlusstest</h2>
              <div className="leise">Hören, Lesen, Sätze bilden, Rollenspiele – kommt mit Einheit 12</div>
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}
