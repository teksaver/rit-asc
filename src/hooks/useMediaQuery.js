import { useEffect, useState } from 'react'

// jsdom (environnement de test) n'implémente pas matchMedia : on retombe sur
// `false` (résultat "pas desktop"), ce qui évite un crash et garde les tests
// sur un seul rendu (le tiroir mobile), jamais les deux copies simultanément.
function getMatches(query) {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia(query).matches
    : false
}

// Le Dépôt de la Vue Semaine (Story 5.2) ne doit jamais être monté deux fois
// à la fois (panneau desktop + tiroir mobile) : deux <TaskCard> du même id
// produiraient des id de <select> dupliqués (HTML invalide, casse le lien
// <label>). Ce hook tranche laquelle des deux destinations est active.
export function useMediaQuery(query) {
  const [matches, setMatches] = useState(() => getMatches(query))

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const mediaQueryList = window.matchMedia(query)
    const handleChange = (event) => setMatches(event.matches)
    mediaQueryList.addEventListener('change', handleChange)
    setMatches(mediaQueryList.matches)
    return () => mediaQueryList.removeEventListener('change', handleChange)
  }, [query])

  return matches
}
