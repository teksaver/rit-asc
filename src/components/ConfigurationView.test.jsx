import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react'
import {
  ConfigurationView,
  BACKUP_FILE_MAX_SIZE_BYTES,
  BACKUP_RESTORE_RELOAD_DELAY_MS,
} from './ConfigurationView'
import { db } from '../db'
import * as backupService from '../services/backupService'

describe('ConfigurationView', () => {
  beforeEach(async () => {
    await db.dayTemplates.clear()
    await db.timeBlocks.clear()
    await db.categories.clear()
  })

  // Sans ce filet, un `vi.spyOn` posé dans un test (console.error, db.*,
  // setTimeout…) survit à tous les suivants du fichier. Portée limitée aux
  // spies : ni le monkey-patching direct d'une propriété globale, ni
  // `vi.useFakeTimers()` ne sont défaits ici.
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('creates a new day template and selects it', async () => {
    render(<ConfigurationView />)

    const input = screen.getByLabelText('Nom de la journée type')
    fireEvent.change(input, { target: { value: 'Télétravail' } })
    fireEvent.submit(input.closest('form'))

    await waitFor(async () => {
      const templates = await db.dayTemplates.toArray()
      expect(templates).toHaveLength(1)
      expect(templates[0]).toMatchObject({ name: 'Télétravail' })
    })

    expect(input).toHaveValue('')
    expect(await screen.findByRole('option', { name: 'Télétravail', selected: true })).toBeInTheDocument()
  })

  it('does not create a day template with an empty name', async () => {
    render(<ConfigurationView />)

    const input = screen.getByLabelText('Nom de la journée type')
    fireEvent.change(input, { target: { value: '   ' } })
    fireEvent.submit(input.closest('form'))

    const templates = await db.dayTemplates.toArray()
    expect(templates).toHaveLength(0)
  })

  it('adds a valid time block to the selected day template', async () => {
    const dayTemplateId = crypto.randomUUID()
    await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })
    const categoryId = crypto.randomUUID()
    await db.categories.add({ id: categoryId, name: 'Travail', color: '#BFDBFE' })

    render(<ConfigurationView />)

    fireEvent.click(await screen.findByRole('option', { name: 'Télétravail' }))

    fireEvent.change(screen.getByLabelText('Début'), { target: { value: '09:00' } })
    fireEvent.change(screen.getByLabelText('Fin'), { target: { value: '12:00' } })
    fireEvent.change(screen.getByLabelText('Catégorie'), { target: { value: categoryId } })
    fireEvent.submit(screen.getByLabelText('Catégorie').closest('form'))

    await waitFor(async () => {
      const blocks = await db.timeBlocks.toArray()
      expect(blocks).toHaveLength(1)
      expect(blocks[0]).toMatchObject({
        dayTemplateId,
        categoryId,
        startTime: '09:00',
        endTime: '12:00',
      })
    })

    expect(await screen.findByText('09:00 – 12:00')).toBeInTheDocument()
    expect(screen.getByText('Travail', { selector: '.configuration-view__block-category' })).toBeInTheDocument()
  })

  it('rejects a time block whose start and end time are identical', async () => {
    const dayTemplateId = crypto.randomUUID()
    await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })
    const categoryId = crypto.randomUUID()
    await db.categories.add({ id: categoryId, name: 'Travail', color: '#BFDBFE' })

    render(<ConfigurationView />)

    fireEvent.click(await screen.findByRole('option', { name: 'Télétravail' }))

    fireEvent.change(screen.getByLabelText('Début'), { target: { value: '09:00' } })
    fireEvent.change(screen.getByLabelText('Fin'), { target: { value: '09:00' } })
    fireEvent.change(screen.getByLabelText('Catégorie'), { target: { value: categoryId } })
    fireEvent.submit(screen.getByLabelText('Catégorie').closest('form'))

    expect(
      await screen.findByText("L'heure de début et l'heure de fin ne peuvent pas être identiques."),
    ).toBeInTheDocument()
    const blocks = await db.timeBlocks.toArray()
    expect(blocks).toHaveLength(0)
  })

  it('accepts a time block that crosses midnight', async () => {
    const dayTemplateId = crypto.randomUUID()
    await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })
    const categoryId = crypto.randomUUID()
    await db.categories.add({ id: categoryId, name: 'Travail', color: '#BFDBFE' })

    render(<ConfigurationView />)

    fireEvent.click(await screen.findByRole('option', { name: 'Télétravail' }))

    fireEvent.change(screen.getByLabelText('Début'), { target: { value: '22:00' } })
    fireEvent.change(screen.getByLabelText('Fin'), { target: { value: '01:00' } })
    fireEvent.change(screen.getByLabelText('Catégorie'), { target: { value: categoryId } })
    fireEvent.submit(screen.getByLabelText('Catégorie').closest('form'))

    await waitFor(async () => {
      const blocks = await db.timeBlocks.toArray()
      expect(blocks).toHaveLength(1)
      expect(blocks[0]).toMatchObject({ startTime: '22:00', endTime: '01:00' })
    })
    expect(await screen.findByText('22:00 – 01:00')).toBeInTheDocument()
  })

  it('rejects an overnight time block that overlaps an existing morning block', async () => {
    const dayTemplateId = crypto.randomUUID()
    await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })
    const categoryId = crypto.randomUUID()
    await db.categories.add({ id: categoryId, name: 'Travail', color: '#BFDBFE' })
    await db.timeBlocks.add({
      id: crypto.randomUUID(),
      dayTemplateId,
      categoryId,
      startTime: '09:00',
      endTime: '12:00',
    })

    render(<ConfigurationView />)

    fireEvent.click(await screen.findByRole('option', { name: 'Télétravail' }))
    await screen.findByText('09:00 – 12:00')

    fireEvent.change(screen.getByLabelText('Début'), { target: { value: '23:00' } })
    fireEvent.change(screen.getByLabelText('Fin'), { target: { value: '10:00' } })
    fireEvent.change(screen.getByLabelText('Catégorie'), { target: { value: categoryId } })
    fireEvent.submit(screen.getByLabelText('Catégorie').closest('form'))

    expect(
      await screen.findByText('Cette plage horaire chevauche une plage existante.'),
    ).toBeInTheDocument()
    const blocks = await db.timeBlocks.toArray()
    expect(blocks).toHaveLength(1)
  })

  it('disables the day template name input while a day template is being created', async () => {
    const addSpy = vi.spyOn(db.dayTemplates, 'add')
    let resolveAdd
    addSpy.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveAdd = resolve
        }),
    )

    render(<ConfigurationView />)

    const input = screen.getByLabelText('Nom de la journée type')
    fireEvent.change(input, { target: { value: 'Télétravail' } })
    fireEvent.submit(input.closest('form'))

    expect(input).toBeDisabled()

    resolveAdd()
    await waitFor(() => expect(input).not.toBeDisabled())
  })

  it('re-enables the day template name input when creation fails', async () => {
    const addSpy = vi.spyOn(db.dayTemplates, 'add').mockRejectedValueOnce(new Error('boom'))

    render(<ConfigurationView />)

    const input = screen.getByLabelText('Nom de la journée type')
    fireEvent.change(input, { target: { value: 'Télétravail' } })
    fireEvent.submit(input.closest('form'))

    expect(
      await screen.findByText('Impossible de créer ce modèle de journée.'),
    ).toBeInTheDocument()
    expect(input).not.toBeDisabled()

    addSpy.mockRestore()
  })

  it('disables the time block inputs and category select while a time block is being added', async () => {
    const dayTemplateId = crypto.randomUUID()
    await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })
    const categoryId = crypto.randomUUID()
    await db.categories.add({ id: categoryId, name: 'Travail', color: '#BFDBFE' })

    const addSpy = vi.spyOn(db.timeBlocks, 'add')
    let resolveAdd
    addSpy.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveAdd = resolve
        }),
    )

    render(<ConfigurationView />)

    fireEvent.click(await screen.findByRole('option', { name: 'Télétravail' }))

    const startInput = screen.getByLabelText('Début')
    const endInput = screen.getByLabelText('Fin')
    const categorySelect = screen.getByLabelText('Catégorie')
    fireEvent.change(startInput, { target: { value: '09:00' } })
    fireEvent.change(endInput, { target: { value: '12:00' } })
    fireEvent.change(categorySelect, { target: { value: categoryId } })
    fireEvent.submit(categorySelect.closest('form'))

    expect(startInput).toBeDisabled()
    expect(endInput).toBeDisabled()
    expect(categorySelect).toBeDisabled()

    resolveAdd()
    await waitFor(() => expect(startInput).not.toBeDisabled())
  })

  it('re-enables the time block inputs and category select when adding the block fails', async () => {
    const dayTemplateId = crypto.randomUUID()
    await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })
    const categoryId = crypto.randomUUID()
    await db.categories.add({ id: categoryId, name: 'Travail', color: '#BFDBFE' })

    const addSpy = vi.spyOn(db.timeBlocks, 'add').mockRejectedValueOnce(new Error('boom'))

    render(<ConfigurationView />)

    fireEvent.click(await screen.findByRole('option', { name: 'Télétravail' }))

    const startInput = screen.getByLabelText('Début')
    const endInput = screen.getByLabelText('Fin')
    const categorySelect = screen.getByLabelText('Catégorie')
    fireEvent.change(startInput, { target: { value: '09:00' } })
    fireEvent.change(endInput, { target: { value: '12:00' } })
    fireEvent.change(categorySelect, { target: { value: categoryId } })
    fireEvent.submit(categorySelect.closest('form'))

    expect(
      await screen.findByText("Impossible d'ajouter cette plage horaire."),
    ).toBeInTheDocument()
    expect(startInput).not.toBeDisabled()
    expect(endInput).not.toBeDisabled()
    expect(categorySelect).not.toBeDisabled()

    addSpy.mockRestore()
  })

  it('rejects a time block that overlaps an existing one', async () => {
    const dayTemplateId = crypto.randomUUID()
    await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })
    const categoryId = crypto.randomUUID()
    await db.categories.add({ id: categoryId, name: 'Travail', color: '#BFDBFE' })
    await db.timeBlocks.add({
      id: crypto.randomUUID(),
      dayTemplateId,
      categoryId,
      startTime: '09:00',
      endTime: '12:00',
    })

    render(<ConfigurationView />)

    fireEvent.click(await screen.findByRole('option', { name: 'Télétravail' }))
    await screen.findByText('09:00 – 12:00')

    fireEvent.change(screen.getByLabelText('Début'), { target: { value: '11:00' } })
    fireEvent.change(screen.getByLabelText('Fin'), { target: { value: '13:00' } })
    fireEvent.change(screen.getByLabelText('Catégorie'), { target: { value: categoryId } })
    fireEvent.submit(screen.getByLabelText('Catégorie').closest('form'))

    expect(
      await screen.findByText('Cette plage horaire chevauche une plage existante.'),
    ).toBeInTheDocument()
    const blocks = await db.timeBlocks.toArray()
    expect(blocks).toHaveLength(1)
  })

  describe('Sauvegarde & Restauration', () => {
    it('shows the Sauvegarder and Restaurer buttons', () => {
      render(<ConfigurationView />)

      expect(screen.getByRole('button', { name: 'Sauvegarder' })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Restaurer' })).toBeInTheDocument()
    })

    it('downloads a backup and shows a success message when Sauvegarder is clicked', async () => {
      render(<ConfigurationView />)

      fireEvent.click(screen.getByRole('button', { name: 'Sauvegarder' }))

      expect(await screen.findByText('Sauvegarde téléchargée.')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Sauvegarder' })).not.toBeDisabled()
      expect(screen.getByRole('button', { name: 'Restaurer' })).not.toBeDisabled()
    })

    it('shows a confirmation dialog before restoring a valid backup file', async () => {
      const { container } = render(<ConfigurationView />)
      const fileInput = container.querySelector('input[type="file"]')
      const dialog = container.querySelector('dialog')
      expect(dialog.open).toBe(false)

      const backupBlob = await backupService.exportBackup(db)
      const backupFile = new File([backupBlob], 'sauvegarde.json', { type: 'application/json' })

      fireEvent.change(fileInput, { target: { files: [backupFile] } })

      await waitFor(() => expect(dialog.open).toBe(true))
      const categories = await db.categories.toArray()
      expect(categories).toHaveLength(0)
    })

    it('does not touch the database when the restore confirmation is cancelled', async () => {
      const categoryId = crypto.randomUUID()
      await db.categories.add({ id: categoryId, name: 'Travail', color: '#BFDBFE' })

      const { container } = render(<ConfigurationView />)
      const fileInput = container.querySelector('input[type="file"]')
      const backupBlob = await backupService.exportBackup(db)
      const backupFile = new File([backupBlob], 'sauvegarde.json', { type: 'application/json' })

      fireEvent.change(fileInput, { target: { files: [backupFile] } })
      fireEvent.click(await screen.findByRole('button', { name: 'Annuler' }))

      const categories = await db.categories.toArray()
      expect(categories).toHaveLength(1)
      expect(screen.getByRole('button', { name: 'Restaurer' })).not.toBeDisabled()
    })

    it('shows a success message and replaces data once a valid backup restore is confirmed', async () => {
      const categoryId = crypto.randomUUID()
      await db.categories.add({ id: categoryId, name: 'Ancienne', color: '#BFDBFE' })

      const backupBlob = await backupService.exportBackup(db)
      await db.categories.clear()

      const { container } = render(<ConfigurationView />)
      const fileInput = container.querySelector('input[type="file"]')
      const backupFile = new File([backupBlob], 'sauvegarde.json', { type: 'application/json' })

      fireEvent.change(fileInput, { target: { files: [backupFile] } })
      fireEvent.click(await screen.findByRole('button', { name: 'Confirmer' }))

      expect(await screen.findByText('Données restaurées avec succès.')).toBeInTheDocument()
      await waitFor(async () => {
        const categories = await db.categories.toArray()
        expect(categories).toMatchObject([{ id: categoryId, name: 'Ancienne' }])
      })
    })

    it('shows an error and does not touch the database when an invalid file is restored', async () => {
      const categoryId = crypto.randomUUID()
      await db.categories.add({ id: categoryId, name: 'Travail', color: '#BFDBFE' })

      const { container } = render(<ConfigurationView />)
      const fileInput = container.querySelector('input[type="file"]')
      const invalidFile = new File(['not valid json {{{'], 'invalide.json', { type: 'application/json' })

      fireEvent.change(fileInput, { target: { files: [invalidFile] } })
      fireEvent.click(await screen.findByRole('button', { name: 'Confirmer' }))

      expect(
        await screen.findByText("Le fichier sélectionné n'est pas une sauvegarde valide."),
      ).toBeInTheDocument()

      const categories = await db.categories.toArray()
      expect(categories).toHaveLength(1)
      expect(screen.getByRole('button', { name: 'Restaurer' })).not.toBeDisabled()
    })

    it('rejects a non-JSON file before offering to import it', async () => {
      const categoryId = crypto.randomUUID()
      await db.categories.add({ id: categoryId, name: 'Travail', color: '#BFDBFE' })

      const { container } = render(<ConfigurationView />)
      const fileInput = container.querySelector('input[type="file"]')
      const dialog = container.querySelector('dialog')
      const wrongTypeFile = new File(['not a backup'], 'notes.txt', { type: 'text/plain' })

      fireEvent.change(fileInput, { target: { files: [wrongTypeFile] } })

      expect(
        await screen.findByText("Le fichier sélectionné n'est pas une sauvegarde valide."),
      ).toBeInTheDocument()
      expect(dialog.open).toBe(false)
      const categories = await db.categories.toArray()
      expect(categories).toHaveLength(1)
    })

    it('rejects a file larger than the backup size limit', async () => {
      const categoryId = crypto.randomUUID()
      await db.categories.add({ id: categoryId, name: 'Travail', color: '#BFDBFE' })

      const { container } = render(<ConfigurationView />)
      const fileInput = container.querySelector('input[type="file"]')
      const oversizedFile = new File(['{}'], 'sauvegarde.json', { type: 'application/json' })
      Object.defineProperty(oversizedFile, 'size', { value: BACKUP_FILE_MAX_SIZE_BYTES + 1 })

      fireEvent.change(fileInput, { target: { files: [oversizedFile] } })

      expect(
        await screen.findByText("Le fichier sélectionné n'est pas une sauvegarde valide."),
      ).toBeInTheDocument()
      const categories = await db.categories.toArray()
      expect(categories).toHaveLength(1)
    })

    it('disables both buttons while a backup download is in progress', async () => {
      render(<ConfigurationView />)

      fireEvent.click(screen.getByRole('button', { name: 'Sauvegarder' }))

      expect(screen.getByRole('button', { name: 'Sauvegarder' })).toBeDisabled()
      expect(screen.getByRole('button', { name: 'Restaurer' })).toBeDisabled()

      await waitFor(() => {
        expect(screen.getByRole('button', { name: 'Sauvegarder' })).not.toBeDisabled()
      })
    })

    it('shows an error and re-enables the buttons when generating the backup fails', async () => {
      const exportSpy = vi.spyOn(backupService, 'exportBackup').mockRejectedValueOnce(new Error('boom'))

      render(<ConfigurationView />)
      fireEvent.click(screen.getByRole('button', { name: 'Sauvegarder' }))

      expect(await screen.findByText('Impossible de générer la sauvegarde.')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Sauvegarder' })).not.toBeDisabled()
      expect(screen.getByRole('button', { name: 'Restaurer' })).not.toBeDisabled()

      exportSpy.mockRestore()
    })
  })

  describe('Assainissement des états asynchrones (Story 5.3)', () => {
    it('marque aria-busy sur le formulaire de journée type pendant sa création', async () => {
      const addSpy = vi.spyOn(db.dayTemplates, 'add')
      let resolveAdd
      addSpy.mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveAdd = resolve
          }),
      )

      render(<ConfigurationView />)

      const input = screen.getByLabelText('Nom de la journée type')
      fireEvent.change(input, { target: { value: 'Télétravail' } })
      const form = input.closest('form')
      fireEvent.submit(form)

      expect(form).toHaveAttribute('aria-busy', 'true')

      resolveAdd()
      await waitFor(() => expect(form).not.toHaveAttribute('aria-busy', 'true'))
    })

    it('marque aria-busy sur le formulaire de plage horaire pendant son ajout', async () => {
      const dayTemplateId = crypto.randomUUID()
      await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })
      const categoryId = crypto.randomUUID()
      await db.categories.add({ id: categoryId, name: 'Travail', color: '#BFDBFE' })

      const addSpy = vi.spyOn(db.timeBlocks, 'add')
      let resolveAdd
      addSpy.mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveAdd = resolve
          }),
      )

      render(<ConfigurationView />)
      fireEvent.click(await screen.findByRole('option', { name: 'Télétravail' }))

      const categorySelect = screen.getByLabelText('Catégorie')
      fireEvent.change(screen.getByLabelText('Début'), { target: { value: '09:00' } })
      fireEvent.change(screen.getByLabelText('Fin'), { target: { value: '12:00' } })
      fireEvent.change(categorySelect, { target: { value: categoryId } })
      const form = categorySelect.closest('form')
      fireEvent.submit(form)

      expect(form).toHaveAttribute('aria-busy', 'true')

      resolveAdd()
      await waitFor(() => expect(form).not.toHaveAttribute('aria-busy', 'true'))
    })

    it('marque aria-busy sur les actions de sauvegarde pendant le téléchargement', async () => {
      const exportSpy = vi.spyOn(backupService, 'exportBackup')
      let resolveExport
      exportSpy.mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveExport = resolve
          }),
      )

      render(<ConfigurationView />)
      const saveButton = screen.getByRole('button', { name: 'Sauvegarder' })
      fireEvent.click(saveButton)

      const backupActions = saveButton.closest('.configuration-view__backup-actions')
      expect(backupActions).toHaveAttribute('aria-busy', 'true')

      resolveExport(new Blob(['{}'], { type: 'application/json' }))
      await waitFor(() => expect(backupActions).not.toHaveAttribute('aria-busy', 'true'))
    })

    it('ne tente pas de mettre à jour le state après démontage pendant la création d’une journée type', async () => {
      const addSpy = vi.spyOn(db.dayTemplates, 'add')
      let resolveAdd
      addSpy.mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveAdd = resolve
          }),
      )
      const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

      const { unmount } = render(<ConfigurationView />)
      const input = screen.getByLabelText('Nom de la journée type')
      fireEvent.change(input, { target: { value: 'Télétravail' } })
      fireEvent.submit(input.closest('form'))

      unmount()
      resolveAdd()
      await act(async () => {
        await Promise.resolve()
        await Promise.resolve()
      })

      const hasActWarning = consoleErrorSpy.mock.calls.some(([message]) =>
        typeof message === 'string' && message.includes('not wrapped in act'),
      )
      expect(hasActWarning).toBe(false)
    })

    it('planifie quand même le rechargement si la vue est démontée pendant la restauration', async () => {
      const backupBlob = await backupService.exportBackup(db)
      const backupFile = new File([backupBlob], 'sauvegarde.json', { type: 'application/json' })

      let resolveImport
      vi.spyOn(backupService, 'importDatabase').mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveImport = resolve
          }),
      )

      // Le timer du rechargement est neutralisé (et lui seul, pour ne pas
      // casser les attentes internes de Testing Library) : le laisser courir
      // déclencherait un window.location.reload() après la fin du test.
      const realSetTimeout = globalThis.setTimeout
      const setTimeoutSpy = vi
        .spyOn(globalThis, 'setTimeout')
        .mockImplementation((fn, delay, ...rest) =>
          delay === BACKUP_RESTORE_RELOAD_DELAY_MS ? 0 : realSetTimeout(fn, delay, ...rest),
        )

      const { container, unmount } = render(<ConfigurationView />)
      const fileInput = container.querySelector('input[type="file"]')
      fireEvent.change(fileInput, { target: { files: [backupFile] } })
      fireEvent.click(await screen.findByRole('button', { name: 'Confirmer' }))

      unmount()
      resolveImport()
      await act(async () => {
        await Promise.resolve()
        await Promise.resolve()
      })

      // La restauration des spies est assurée par l'`afterEach` du fichier,
      // y compris si l'assertion ci-dessous lève.
      expect(setTimeoutSpy.mock.calls.some(([, delay]) => delay === BACKUP_RESTORE_RELOAD_DELAY_MS)).toBe(true)
    })
  })
})
