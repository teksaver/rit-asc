import { useEffect, useRef } from 'react'

// Guard against setState in an async try/catch/finally block that resolves
// after the component has already unmounted (component démonté avant la
// résolution d'une promesse Dexie).
export function useIsMounted() {
  const isMountedRef = useRef(true)

  useEffect(() => {
    isMountedRef.current = true
    return () => {
      isMountedRef.current = false
    }
  }, [])

  return isMountedRef
}
