import { useEffect, useState } from 'react'
import { toISODate } from '../services/weekRange'

function millisecondsUntilNextMidnight() {
  const now = new Date()
  const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 5)
  return nextMidnight.getTime() - now.getTime()
}

// La date du jour doit rester exacte même si une vue reste montée à cheval sur
// minuit (poste laissé ouvert) : sans ce rafraîchissement, toute comparaison
// figée sur l'ancien jour dérive (bornes de navigation, filtre "aujourd'hui").
export function useTodayISO() {
  const [todayISO, setTodayISO] = useState(() => toISODate(new Date()))

  useEffect(() => {
    let timeoutId
    const scheduleRefresh = () => {
      timeoutId = setTimeout(() => {
        setTodayISO(toISODate(new Date()))
        scheduleRefresh()
      }, millisecondsUntilNextMidnight())
    }
    scheduleRefresh()
    return () => clearTimeout(timeoutId)
  }, [])

  useEffect(() => {
    // A sleeping device or a throttled background tab can miss the midnight
    // setTimeout entirely; re-sync as soon as the tab is visible again.
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        setTodayISO(toISODate(new Date()))
      }
    }
    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange)
  }, [])

  return todayISO
}
