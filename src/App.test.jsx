import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import App from './App'
import { db } from './db'
import * as cycleJump from './services/cycleJump'

function setVisibilityState(state) {
  Object.defineProperty(document, 'visibilityState', { value: state, configurable: true })
  document.dispatchEvent(new Event('visibilitychange'))
}

describe('App', () => {
  beforeEach(() => {
    // Force a real hash transition so a fresh '' entry is always pushed
    // immediately before each test, regardless of history state left by
    // previous tests in this file.
    window.location.hash = '#/__test-reset__'
    window.location.hash = ''
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it("shows the Aujourd'hui view by default", () => {
    render(<App />)
    expect(screen.getByRole('heading', { name: "Aujourd'hui", level: 1 })).toBeInTheDocument()
  })

  it("ramène l'onglet focalisé dans le champ visible de la barre d'onglets (Story 5.6)", () => {
    // La barre d'onglets défile horizontalement à partir de ~390px ; le
    // navigateur n'y amène pas toujours l'onglet focalisé de lui-même, ce qui
    // laisserait un utilisateur au clavier sur une cible hors écran. jsdom ne
    // calcule aucune mise en page : on vérifie l'appel, la position réelle
    // relevant de la vérification en navigateur (cf. Dev Agent Record 5.6).
    // Installation directe et non `vi.spyOn` : jsdom ne définit pas du tout
    // `scrollIntoView` (« The property is not defined on the object »), il n'y
    // a donc rien à espionner. C'est aussi ce qui justifie l'appel optionnel
    // côté App.jsx.
    const scrollIntoView = vi.fn()
    HTMLElement.prototype.scrollIntoView = scrollIntoView
    try {
      render(<App />)
      screen.getByRole('button', { name: 'Configuration' }).focus()

      expect(scrollIntoView).toHaveBeenCalledWith({ inline: 'nearest', block: 'nearest' })
    } finally {
      delete HTMLElement.prototype.scrollIntoView
    }
  })

  it('navigates to Dépôt and updates the hash', async () => {
    render(<App />)

    screen.getByRole('button', { name: 'Dépôt' }).click()

    expect(await screen.findByRole('heading', { name: 'Dépôt', level: 1 })).toBeInTheDocument()
    expect(window.location.hash).toBe('#/depot')
  })

  it('navigates to Configuration and updates the hash', async () => {
    render(<App />)

    screen.getByRole('button', { name: 'Configuration' }).click()

    expect(await screen.findByRole('heading', { name: 'Configuration', level: 1 })).toBeInTheDocument()
    expect(window.location.hash).toBe('#/configuration')
  })

  it("restores the Aujourd'hui view when the browser goes back", async () => {
    render(<App />)

    screen.getByRole('button', { name: 'Configuration' }).click()
    await screen.findByRole('heading', { name: 'Configuration', level: 1 })

    window.history.back()

    expect(await screen.findByRole('heading', { name: "Aujourd'hui", level: 1 })).toBeInTheDocument()
  })

  it('affiche 4 onglets de navigation, sans « Planification » (Story 5.4)', async () => {
    render(<App />)

    const nav = screen.getByRole('navigation', { name: 'Navigation principale' })
    expect(within(nav).getAllByRole('button')).toHaveLength(4)
    expect(within(nav).queryByRole('button', { name: 'Planification' })).not.toBeInTheDocument()
  })

  it("affiche une page introuvable pour l'ancienne route #/planification, retirée par la Story 5.4", async () => {
    window.location.hash = '#/planification'

    render(<App />)

    expect(await screen.findByRole('heading', { name: 'Page introuvable', level: 1 })).toBeInTheDocument()
  })

  it('navigates to Semaine and updates the hash', async () => {
    render(<App />)

    screen.getByRole('button', { name: 'Semaine' }).click()

    expect(await screen.findByRole('heading', { name: 'Semaine', level: 1 })).toBeInTheDocument()
    expect(window.location.hash).toBe('#/semaine')
  })

  it('shows a not-found view for an unrecognized hash instead of silently defaulting', () => {
    window.location.hash = '#/route-inconnue'

    render(<App />)

    expect(screen.getByRole('heading', { name: 'Page introuvable', level: 1 })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: "Aujourd'hui", level: 1 })).not.toBeInTheDocument()
  })

  it('shows a recovery screen with a reset action when the database fails to open', async () => {
    vi.spyOn(db, 'open').mockRejectedValueOnce(new Error('simulated upgrade failure'))

    render(<App />)

    expect(
      await screen.findByRole('heading', { name: /vos données n'ont pas pu être ouvertes/i, level: 1 }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: /réinitialiser les données/i }),
    ).toBeInTheDocument()
    // The normal navigation must NOT render on top of the fatal-error screen.
    expect(screen.queryByRole('navigation', { name: 'Navigation principale' })).not.toBeInTheDocument()
  })

  // NB sur ces deux tests : `mockImplementationOnce` (et non une variante
  // persistante) parce que Dexie rappelle db.open() en interne pour l'auto-open
  // des useLiveQuery — seul le premier appel, celui de l'App, doit être neutralisé.
  // Et `vi.waitFor` parce que React ne flush pas ses rendus sous fake timers
  // (même écueil que les tests de saut de cycle ci-dessous).
  it('prévient l’utilisateur quand l’upgrade de schéma reste bloquée par un autre client', async () => {
    vi.useFakeTimers()
    vi.spyOn(cycleJump, 'executeCycleJump').mockResolvedValue(undefined)
    // Une upgrade bloquée ne rejette pas : db.open() reste simplement en attente.
    vi.spyOn(db, 'open').mockImplementationOnce(() => new Promise(() => {}))

    render(<App />)
    db.on('blocked').fire({ oldVersion: 80, newVersion: 100 })
    await vi.advanceTimersByTimeAsync(1500)

    await vi.waitFor(() =>
      expect(
        screen.getByRole('heading', {
          name: /une autre fenêtre de routein est ouverte/i,
          level: 1,
        }),
      ).toBeInTheDocument(),
    )
    expect(screen.getByRole('button', { name: /recharger/i })).toBeInTheDocument()
    // L'app normale ne doit pas se rendre par-dessus l'écran d'attente.
    expect(
      screen.queryByRole('navigation', { name: 'Navigation principale' }),
    ).not.toBeInTheDocument()

    vi.useRealTimers()
  })

  it('n’affiche pas l’avertissement si l’upgrade se débloque avant la fin du délai', async () => {
    vi.useFakeTimers()
    vi.spyOn(cycleJump, 'executeCycleJump').mockResolvedValue(undefined)
    let resolveOpen
    vi.spyOn(db, 'open').mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveOpen = resolve
        }),
    )

    render(<App />)
    db.on('blocked').fire({ oldVersion: 80, newVersion: 100 })

    // Cas courant : Dexie ferme la connexion concurrente et l'ouverture aboutit
    // avant l'échéance. Le timer déjà armé ne doit pas repasser l'état à
    // 'blocked' après coup.
    await vi.advanceTimersByTimeAsync(500)
    resolveOpen(db)
    await vi.advanceTimersByTimeAsync(2000)

    await vi.waitFor(() =>
      expect(screen.getByRole('navigation', { name: 'Navigation principale' })).toBeInTheDocument(),
    )
    expect(
      screen.queryByRole('heading', { name: /une autre fenêtre de routein est ouverte/i }),
    ).not.toBeInTheDocument()

    vi.useRealTimers()
  })

  it('rejoue le saut de cycle quand la date change et que l’onglet redevient visible', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-07-06T10:00:00'))
    const executeCycleJumpSpy = vi.spyOn(cycleJump, 'executeCycleJump').mockResolvedValue(undefined)

    render(<App />)
    await vi.waitFor(() => expect(executeCycleJumpSpy).toHaveBeenCalledTimes(1))
    expect(executeCycleJumpSpy).toHaveBeenLastCalledWith(db, '2026-07-06')

    // Onglet caché puis ré-affiché le même jour : pas de nouveau passage.
    setVisibilityState('hidden')
    setVisibilityState('visible')
    expect(executeCycleJumpSpy).toHaveBeenCalledTimes(1)

    // La date système bascule au lendemain pendant que l'app reste ouverte.
    vi.setSystemTime(new Date('2026-07-07T00:05:00'))
    setVisibilityState('hidden')
    setVisibilityState('visible')

    expect(executeCycleJumpSpy).toHaveBeenCalledTimes(2)
    expect(executeCycleJumpSpy).toHaveBeenLastCalledWith(db, '2026-07-07')

    vi.useRealTimers()
  })

  it('rejoue le saut de cycle via le filet de sécurité périodique même si l’onglet ne perd jamais le focus', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-07-06T10:00:00'))
    const executeCycleJumpSpy = vi.spyOn(cycleJump, 'executeCycleJump').mockResolvedValue(undefined)

    render(<App />)
    await vi.waitFor(() => expect(executeCycleJumpSpy).toHaveBeenCalledTimes(1))

    // La date système bascule au lendemain sans que l'onglet ne change jamais
    // de visibilité (poste kiosque) : seul le filet de sécurité périodique
    // peut détecter le changement de jour.
    vi.setSystemTime(new Date('2026-07-07T00:05:00'))
    await vi.advanceTimersByTimeAsync(5 * 60 * 1000)

    expect(executeCycleJumpSpy).toHaveBeenCalledTimes(2)
    expect(executeCycleJumpSpy).toHaveBeenLastCalledWith(db, '2026-07-07')

    vi.useRealTimers()
  })
})
