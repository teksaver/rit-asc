import { describe, it, expect } from 'vitest'
import { renderHook } from '@testing-library/react'
import { useIsMounted } from './useIsMounted'

describe('useIsMounted', () => {
  it('reste vrai tant que le composant est monté', () => {
    const { result } = renderHook(() => useIsMounted())

    expect(result.current.current).toBe(true)
  })

  it('devient faux après le démontage du composant', () => {
    const { result, unmount } = renderHook(() => useIsMounted())

    unmount()

    expect(result.current.current).toBe(false)
  })
})
