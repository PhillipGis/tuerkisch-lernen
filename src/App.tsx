import { navigate, useRoute } from './components/router'
import { Einstellungen } from './screens/Einstellungen'
import { Heute } from './screens/Heute'
import { Lernpfad } from './screens/Lernpfad'
import { GrammatikListe, Woerter } from './screens/Nachschlagen'
import { SessionScreen } from './screens/SessionScreen'
import { Statistik } from './screens/Statistik'
import { useStore } from './store'

const TABS = [
  { pfad: '/', icon: '🏠', text: 'Heute' },
  { pfad: '/pfad', icon: '🗺️', text: 'Lernpfad' },
  { pfad: '/statistik', icon: '📊', text: 'Statistik' },
  { pfad: '/einstellungen', icon: '⚙️', text: 'Mehr' },
]

export function App() {
  const route = useRoute()
  const { geladen } = useStore()

  if (!geladen) return <div className="laden">Yükleniyor …</div>

  if (route === '/session') return <SessionScreen art="taeglich" />
  if (route === '/test') return <SessionScreen art="test" />

  let seite
  const [, teil, param] = route.split('/')
  if (teil === 'pfad') seite = <Lernpfad />
  else if (teil === 'statistik') seite = <Statistik />
  else if (teil === 'einstellungen') seite = <Einstellungen />
  else if (teil === 'woerter' && param) seite = <Woerter unitId={param} />
  else if (teil === 'grammatik' && param) seite = <GrammatikListe unitId={param} />
  else seite = <Heute />

  const aktiv = '/' + (teil === 'woerter' || teil === 'grammatik' ? 'pfad' : (teil ?? ''))

  return (
    <div className="app">
      <main>{seite}</main>
      <nav className="tabbar">
        {TABS.map((t) => (
          <button key={t.pfad} className={aktiv === t.pfad ? 'aktiv' : ''} onClick={() => navigate(t.pfad)}>
            <span className="tab-icon">{t.icon}</span>
            <span>{t.text}</span>
          </button>
        ))}
      </nav>
    </div>
  )
}
