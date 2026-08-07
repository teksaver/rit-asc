import 'fake-indexeddb/auto'
import '@testing-library/jest-dom/vitest'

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
