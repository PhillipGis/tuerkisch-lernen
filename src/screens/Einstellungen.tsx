import { useEffect, useRef, useState } from 'react'
import { erinnerungIcs, herunterladen } from '../lib/ics'
import * as db from '../lib/db'
import { TonCheck } from '../components/TonCheck'
import { aufStimmenWarten, erkennungVerfuegbar, geraet, sprich, ttsVerfuegbar, tuerkischeStimmen } from '../lib/speech'
import { useStore, type Settings } from '../store'

async function teilenOderLaden(dateiname: string, inhalt: string, typ: string) {
  const datei = new File([inhalt], dateiname, { type: typ })
  const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean }
  if (nav.canShare?.({ files: [datei] })) {
    try {
      await navigator.share({ files: [datei], title: dateiname })
      return
    } catch (e) {
      if ((e as Error).name === 'AbortError') return
    }
  }
  herunterladen(dateiname, inhalt, typ)
}

export function Einstellungen() {
  const store = useStore()
  const { settings, setSettings, heute } = store
  const [stimmen, setStimmen] = useState(tuerkischeStimmen())
  const [meldung, setMeldung] = useState('')
  const dateiRef = useRef<HTMLInputElement>(null)
  const g = geraet()

  useEffect(() => aufStimmenWarten(() => setStimmen(tuerkischeStimmen())), [])

  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => setSettings({ [k]: v } as Partial<Settings>)

  const exportieren = async () => {
    const b = await db.exportieren()
    await teilenOderLaden(`tuerkisch-backup-${heute}.json`, JSON.stringify(b, null, 1), 'application/json')
    setMeldung('Backup erstellt. Speichere die Datei z. B. in „Dateien“, iCloud oder Google Drive.')
  }

  const importieren = async (f: File) => {
    try {
      const daten = JSON.parse(await f.text())
      if (!db.istBackup(daten)) throw new Error('kein Backup')
      if (!confirm('Backup laden? Dein aktueller Fortschritt wird dabei ersetzt.')) return
      await db.importieren(daten)
      await store.neuLaden()
      setMeldung('Backup geladen ✔️')
    } catch {
      setMeldung('Diese Datei ist kein gültiges Backup dieser App.')
    }
  }

  const appUrl = window.location.href.split('#')[0]

  return (
    <div className="seite">
      <header className="kopf">
        <h1>Einstellungen</h1>
      </header>
      {meldung && <div className="karte hinweis">{meldung}</div>}

      <section className="karte">
        <h3>🎯 Ziele</h3>
        <label className="feld">
          <span>Wochenziel: {settings.wochenziel} Lerntage pro Woche</span>
          <input type="range" min={3} max={7} value={settings.wochenziel} onChange={(e) => set('wochenziel', Number(e.target.value))} />
        </label>
        <label className="feld">
          <span>🛡️ Streak-Schutz: {settings.jokerProWoche} freie Tage pro Woche</span>
          <input type="range" min={0} max={2} value={settings.jokerProWoche} onChange={(e) => set('jokerProWoche', Number(e.target.value))} />
        </label>
        <p className="leise klein">Ein verpasster Tag zerstört deine Serie nicht: Bis zu {settings.jokerProWoche} Tage pro Woche werden automatisch überbrückt.</p>
      </section>

      <section className="karte">
        <h3>⏰ Tägliche Erinnerung</h3>
        <p className="leise">
          Eine Website kann dich ohne Server nicht zuverlässig benachrichtigen, wenn sie geschlossen ist. Am besten funktioniert ein
          wiederkehrender Kalendertermin – er erinnert dich jeden Tag mit einem Hinweis.
        </p>
        <label className="feld">
          <span>Uhrzeit</span>
          <input type="time" value={settings.erinnerung} onChange={(e) => set('erinnerung', e.target.value)} />
        </label>
        <button
          className="btn primary gross"
          onClick={() => {
            teilenOderLaden('tuerkisch-erinnerung.ics', erinnerungIcs(settings.erinnerung, heute, appUrl), 'text/calendar')
            setSettings({ ausgeblendet: [...(settings.ausgeblendet ?? []), 'erinnerung'] })
          }}
        >
          📅 Täglichen Termin in den Kalender
        </button>
        <details className="aufklapp-klein">
          <summary>Alternative: Erinnerung von Hand einrichten</summary>
          {g === 'ios' ? (
            <ol>
              <li>App <strong>Erinnerungen</strong> öffnen → „Neue Erinnerung“.</li>
              <li>Titel: „20 Minuten Türkisch 🇹🇷“.</li>
              <li>Auf ⓘ tippen → <strong>Datum</strong> und <strong>Uhrzeit</strong> an → <strong>Wiederholen: Täglich</strong>.</li>
              <li>Bei „URL“ kannst du den Link zur App einfügen.</li>
            </ol>
          ) : (
            <ol>
              <li>App <strong>Uhr</strong> öffnen → <strong>Wecker</strong> → „+“.</li>
              <li>Uhrzeit wählen, alle Wochentage markieren.</li>
              <li>Label: „20 Minuten Türkisch 🇹🇷“.</li>
              <li>Oder: „Hey Google, erinnere mich jeden Tag um {settings.erinnerung} an Türkisch.“</li>
            </ol>
          )}
        </details>
      </section>

      <section className="karte">
        <h3>🔊 Ton & Aussprache</h3>
        <label className="schalter">
          <input type="checkbox" checked={settings.ohneTon} onChange={(e) => set('ohneTon', e.target.checked)} />
          <span>
            <strong>Ohne Ton üben</strong>
            <br />
            <span className="leise klein">Nichts wird automatisch vorgelesen, Hörübungen zeigen den Text. Die 🔊-Knöpfe funktionieren weiterhin.</span>
          </span>
        </label>
        <TonCheck />
        {!ttsVerfuegbar() ? (
          <p>Dein Browser unterstützt keine Sprachausgabe.</p>
        ) : stimmen.length === 0 ? (
          <div className="notiz">
            Keine türkische Stimme gefunden – die Aussprache klingt dann evtl. deutsch.{' '}
            {g === 'ios' ? (
              <>
                So installierst du eine: <strong>Einstellungen → Bedienungshilfen → Gesprochene Inhalte → Stimmen → Türkisch</strong> → Stimme laden. Danach die App neu öffnen.
              </>
            ) : (
              <>
                So installierst du eine: <strong>Einstellungen → Bedienungshilfen → Text-in-Sprache → Bevorzugte Engine (Google) → ⚙️ → Sprachdaten installieren → Türkisch</strong>.
              </>
            )}
          </div>
        ) : (
          <label className="feld">
            <span>Stimme</span>
            <select value={settings.stimme ?? ''} onChange={(e) => set('stimme', e.target.value || undefined)}>
              <option value="">Automatisch</option>
              {stimmen.map((v) => (
                <option key={v.voiceURI} value={v.voiceURI}>
                  {v.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="feld">
          <span>Sprechtempo: {Math.round(settings.tempo * 100)} %</span>
          <input type="range" min={0.6} max={1.2} step={0.05} value={settings.tempo} onChange={(e) => set('tempo', Number(e.target.value))} />
        </label>
        <button className="btn" onClick={() => sprich('Merhaba! Türkçe öğreniyorum.')}>
          ▶️ Tempo testen: „Merhaba! Türkçe öğreniyorum.“
        </button>
        <label className="schalter">
          <input type="checkbox" checked={settings.autoplay} onChange={(e) => set('autoplay', e.target.checked)} />
          Wörter automatisch vorlesen
        </label>
        <label className="schalter">
          <input
            type="checkbox"
            checked={settings.spracherkennung}
            disabled={!erkennungVerfuegbar()}
            onChange={(e) => set('spracherkennung', e.target.checked)}
          />
          Spracherkennung beim Nachsprechen {erkennungVerfuegbar() ? '' : '(in diesem Browser nicht verfügbar – du bewertest dich dann selbst)'}
        </label>
      </section>

      <section className="karte">
        <h3>🎨 Darstellung</h3>
        <div className="segment">
          {(['system', 'hell', 'dunkel'] as const).map((t) => (
            <button key={t} className={settings.theme === t ? 'aktiv' : ''} onClick={() => set('theme', t)}>
              {t === 'system' ? 'Automatisch' : t === 'hell' ? '☀️ Hell' : '🌙 Dunkel'}
            </button>
          ))}
        </div>
      </section>

      <section className="karte">
        <h3>💾 Backup</h3>
        <p className="leise">
          Dein Fortschritt ist nur in diesem Browser gespeichert. Mach ab und zu ein Backup – z. B. jede Woche – damit nichts verloren geht.
        </p>
        <div className="aktionen">
          <button className="btn primary gross" onClick={exportieren}>
            ⬇️ Backup speichern
          </button>
          <button className="btn gross" onClick={() => dateiRef.current?.click()}>
            ⬆️ Backup laden
          </button>
          <input
            ref={dateiRef}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) importieren(f)
              e.target.value = ''
            }}
          />
        </div>
      </section>

      <section className="karte">
        <h3>⚠️ Zurücksetzen</h3>
        <button
          className="btn falsch"
          onClick={async () => {
            if (!confirm('Wirklich ALLES löschen? Fortschritt, Karten und Einstellungen sind dann weg.')) return
            await db.allesLoeschen()
            await store.neuLaden()
            setMeldung('Alles zurückgesetzt.')
          }}
        >
          Gesamten Fortschritt löschen
        </button>
      </section>
      <p className="leise mitte klein">Version {__APP_VERSION__}</p>
    </div>
  )
}
