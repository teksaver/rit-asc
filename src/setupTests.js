import 'fake-indexeddb/auto'
import '@testing-library/jest-dom/vitest'

// jsdom n'implémente pas matchMedia : https://github.com/jsdom/jsdom/issues/1076
// Sans mock, tout code qui l'invoque (ex. useMediaQuery) plante. Le mock par
// défaut ne « matche » jamais (comportement mobile), ce qui reproduit l'ancien
// fallback silencieux de useMediaQuery tout en rendant l'API appelable. Les
// tests qui ont besoin de la branche desktop surchargent l'implémentation via
// `vi.spyOn(window, 'matchMedia').mockImplementation(...)` puis la restaurent
// par `mockRestore()` (cf. WeekView.test.jsx, describe Story 5.6). Ne jamais
// réaffecter `window.matchMedia` directement : ce défaut par défaut serait
// jeté et sa restauration reposerait sur le seul `finally` du test.
//
// Fonction ordinaire et NON `vi.fn()`, volontairement : `vi.spyOn` sur une
// propriété qui est déjà un mock renvoie ce mock au lieu de l'envelopper. Le
// `vi.restoreAllMocks()` des suites en effacerait alors l'implémentation, et
// `matchMedia` renverrait `undefined` pour tout le reste du fichier de test.
// Avec une fonction ordinaire, l'espion enveloppe réellement ce défaut et
// toute restauration — explicite ou via `restoreAllMocks` — le rétablit.
if (typeof window.matchMedia !== 'function') {
  window.matchMedia = (query) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  })
}

// jsdom does not implement <dialog> behavior (showModal/close just don't
// exist on the prototype): https://github.com/jsdom/jsdom/issues/3294
if (typeof HTMLDialogElement !== 'undefined' && !HTMLDialogElement.prototype.showModal) {
  HTMLDialogElement.prototype.showModal = function showModal() {
    // Matches one real-browser spec behavior this suite relies on: calling
    // showModal() on an already-open dialog throws InvalidStateError instead
    // of silently no-opping. Callers must guard against double-open
    // themselves (see WeekView.jsx openDepot) — this polyfill doesn't cover
    // the other showModal() failure modes (e.g. a dialog not connected to
    // the document).
    if (this.open) {
      throw new DOMException(
        "Failed to execute 'showModal' on 'HTMLDialogElement': The element already has an 'open' attribute, and therefore cannot be opened again.",
        'InvalidStateError',
      )
    }
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.close = function close() {
    this.removeAttribute('open')
  }
}

// jsdom does not implement the Blob URL registry: https://github.com/jsdom/jsdom/issues/1721
if (typeof URL.createObjectURL !== 'function') {
  URL.createObjectURL = () => 'blob:mock-url'
}
if (typeof URL.revokeObjectURL !== 'function') {
  URL.revokeObjectURL = () => {}
}
