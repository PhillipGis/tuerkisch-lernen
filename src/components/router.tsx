// Mini-Router über den URL-Hash (#/pfad). Funktioniert auf GitHub Pages ohne 404-Probleme.
import { useEffect, useState } from 'react'

function aktuell(): string {
  return window.location.hash.replace(/^#/, '') || '/'
}

export function useRoute(): string {
  const [route, setRoute] = useState(aktuell())
  useEffect(() => {
    const f = () => {
      setRoute(aktuell())
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', f)
    return () => window.removeEventListener('hashchange', f)
  }, [])
  return route
}

export function navigate(pfad: string, ersetzen = false) {
  if (ersetzen) window.location.replace('#' + pfad)
  else window.location.hash = pfad
}
