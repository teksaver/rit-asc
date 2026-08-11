import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { render, screen, fireEvent, waitFor, act, within } from '@testing-library/react'
import {
  ConfigurationView,
  BACKUP_FILE_MAX_SIZE_BYTES,
  BACKUP_RESTORE_RELOAD_DELAY_MS,
} from './ConfigurationView'
import { db, UNASSIGNED_PLANNED_DAY_ID } from '../db'
import * as backupService from '../services/backupService'

describe('ConfigurationView', () => {
  beforeEach(async () => {
    await db.dayTemplates.clear()
    await db.timeBlocks.clear()
    await db.categories.clear()
    await db.tasks.clear()
    await db.plannedDays.clear()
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

  describe('Édition et suppression des Journées Types et Plages Horaires (Story 6.1)', () => {
    function deleteConfirmDialog() {
      return document.querySelector('dialog[aria-label="Confirmation de suppression"]')
    }

    it('renomme une journée type existante', async () => {
      const dayTemplateId = crypto.randomUUID()
      await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })

      render(<ConfigurationView />)
      await screen.findByRole('option', { name: 'Télétravail' })

      fireEvent.click(screen.getByRole('button', { name: 'Modifier Télétravail' }))
      const input = screen.getByLabelText('Nouveau nom de la journée type')
      fireEvent.change(input, { target: { value: 'Bureau' } })
      fireEvent.submit(input.closest('form'))

      await waitFor(async () => {
        const template = await db.dayTemplates.get(dayTemplateId)
        expect(template).toMatchObject({ name: 'Bureau' })
      })
      expect(await screen.findByRole('option', { name: 'Bureau' })).toBeInTheDocument()
      expect(screen.queryByLabelText('Nouveau nom de la journée type')).not.toBeInTheDocument()
    })

    it('rejette un renommage avec un nom vide', async () => {
      const dayTemplateId = crypto.randomUUID()
      await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })

      render(<ConfigurationView />)
      await screen.findByRole('option', { name: 'Télétravail' })

      fireEvent.click(screen.getByRole('button', { name: 'Modifier Télétravail' }))
      fireEvent.change(screen.getByLabelText('Nouveau nom de la journée type'), { target: { value: '   ' } })
      fireEvent.submit(screen.getByLabelText('Nouveau nom de la journée type').closest('form'))

      expect(await screen.findByText('Le nom de la journée type est requis.')).toBeInTheDocument()
      const template = await db.dayTemplates.get(dayTemplateId)
      expect(template.name).toBe('Télétravail')
    })

    it('annule un renommage en cours sans écrire en base', async () => {
      const dayTemplateId = crypto.randomUUID()
      await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })

      render(<ConfigurationView />)
      await screen.findByRole('option', { name: 'Télétravail' })

      fireEvent.click(screen.getByRole('button', { name: 'Modifier Télétravail' }))
      fireEvent.change(screen.getByLabelText('Nouveau nom de la journée type'), { target: { value: 'Bureau' } })
      fireEvent.click(screen.getByRole('button', { name: 'Annuler' }))

      expect(screen.queryByLabelText('Nouveau nom de la journée type')).not.toBeInTheDocument()
      expect(await screen.findByRole('option', { name: 'Télétravail' })).toBeInTheDocument()
      const template = await db.dayTemplates.get(dayTemplateId)
      expect(template.name).toBe('Télétravail')
    })

    it('affiche une confirmation explicite mentionnant le modèle avant toute suppression', async () => {
      const dayTemplateId = crypto.randomUUID()
      await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })

      render(<ConfigurationView />)
      await screen.findByRole('option', { name: 'Télétravail' })

      expect(deleteConfirmDialog().open).toBe(false)
      fireEvent.click(screen.getByRole('button', { name: 'Supprimer Télétravail' }))

      await waitFor(() => expect(deleteConfirmDialog().open).toBe(true))
      expect(deleteConfirmDialog()).toHaveTextContent(/Télétravail/)
      expect(deleteConfirmDialog()).toHaveTextContent(/irréversible/i)
      const template = await db.dayTemplates.get(dayTemplateId)
      expect(template).toBeDefined()
    })

    it("n'exécute pas la suppression si l'utilisateur annule la confirmation", async () => {
      const dayTemplateId = crypto.randomUUID()
      await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })

      render(<ConfigurationView />)
      await screen.findByRole('option', { name: 'Télétravail' })

      fireEvent.click(screen.getByRole('button', { name: 'Supprimer Télétravail' }))
      const dialog = deleteConfirmDialog()
      await waitFor(() => expect(dialog.open).toBe(true))

      fireEvent.click(within(dialog).getByRole('button', { name: 'Annuler' }))

      expect(dialog.open).toBe(false)
      const template = await db.dayTemplates.get(dayTemplateId)
      expect(template).toMatchObject({ name: 'Télétravail' })
    })

    it('supprime (archive) une journée type avec cascade : plages, journées planifiées, et remise au Dépôt des tâches non terminées', async () => {
      const dayTemplateId = crypto.randomUUID()
      await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })
      const categoryId = crypto.randomUUID()
      await db.categories.add({ id: categoryId, name: 'Travail', color: '#BFDBFE' })
      const timeBlockId = crypto.randomUUID()
      await db.timeBlocks.add({ id: timeBlockId, dayTemplateId, categoryId, startTime: '09:00', endTime: '12:00' })
      const plannedDayId = crypto.randomUUID()
      await db.plannedDays.add({ id: plannedDayId, date: '2026-08-10', dayTemplateId })
      const taskId = crypto.randomUUID()
      await db.tasks.add({
        id: taskId,
        title: 'Rédiger le rapport',
        status: 'planned',
        createdAt: new Date().toISOString(),
        plannedDayId,
        timeBlockId,
      })

      render(<ConfigurationView />)
      fireEvent.click(await screen.findByRole('option', { name: 'Télétravail' }))
      await screen.findByText('09:00 – 12:00')

      fireEvent.click(screen.getByRole('button', { name: 'Supprimer Télétravail' }))
      const dialog = deleteConfirmDialog()
      await waitFor(() => expect(dialog.open).toBe(true))
      fireEvent.click(within(dialog).getByRole('button', { name: 'Supprimer' }))

      await waitFor(async () => {
        const template = await db.dayTemplates.get(dayTemplateId)
        expect(template).toMatchObject({ archived: true })
      })
      // Archivées, pas supprimées : la ligne existe toujours (référence
      // toujours résoluble pour l'historique), elle porte juste `archived`.
      expect(await db.timeBlocks.get(timeBlockId)).toMatchObject({ archived: true })
      expect(await db.plannedDays.get(plannedDayId)).toMatchObject({ archived: true })
      const updatedTask = await db.tasks.get(taskId)
      expect(updatedTask).toMatchObject({ plannedDayId: UNASSIGNED_PLANNED_DAY_ID, timeBlockId: null })
      // Le modèle supprimé était sélectionné : son panneau de plages ne doit
      // plus rester affiché derrière un `selectedDayTemplateId` périmé.
      expect(screen.queryByText(/Plages horaires — Télétravail/)).not.toBeInTheDocument()
    })

    it('archive une journée type sans jamais toucher aux tâches déjà terminées qui la référencent', async () => {
      const dayTemplateId = crypto.randomUUID()
      await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })
      const categoryId = crypto.randomUUID()
      await db.categories.add({ id: categoryId, name: 'Travail', color: '#BFDBFE' })
      const timeBlockId = crypto.randomUUID()
      await db.timeBlocks.add({ id: timeBlockId, dayTemplateId, categoryId, startTime: '09:00', endTime: '12:00' })
      const plannedDayId = crypto.randomUUID()
      await db.plannedDays.add({ id: plannedDayId, date: '2026-08-01', dayTemplateId })
      const completedTaskId = crypto.randomUUID()
      await db.tasks.add({
        id: completedTaskId,
        title: 'Rapport déjà rendu',
        status: 'completed',
        createdAt: new Date().toISOString(),
        plannedDayId,
        timeBlockId,
      })
      const pendingTaskId = crypto.randomUUID()
      await db.tasks.add({
        id: pendingTaskId,
        title: 'Tâche encore en attente',
        status: 'planned',
        createdAt: new Date().toISOString(),
        plannedDayId,
        timeBlockId,
      })

      render(<ConfigurationView />)
      fireEvent.click(await screen.findByRole('option', { name: 'Télétravail' }))
      await screen.findByText('09:00 – 12:00')

      fireEvent.click(screen.getByRole('button', { name: 'Supprimer Télétravail' }))
      const dialog = deleteConfirmDialog()
      await waitFor(() => expect(dialog.open).toBe(true))
      fireEvent.click(within(dialog).getByRole('button', { name: 'Supprimer' }))

      await waitFor(async () => {
        const template = await db.dayTemplates.get(dayTemplateId)
        expect(template).toMatchObject({ archived: true })
      })

      // La tâche déjà terminée garde EXACTEMENT sa référence d'origine — son
      // historique n'est jamais réécrit, même si la journée/plage qu'elle
      // référence est désormais archivée.
      const completedTask = await db.tasks.get(completedTaskId)
      expect(completedTask).toMatchObject({ plannedDayId, timeBlockId, status: 'completed' })

      // La tâche encore en attente, elle, revient au Dépôt normalement.
      const pendingTask = await db.tasks.get(pendingTaskId)
      expect(pendingTask).toMatchObject({ plannedDayId: UNASSIGNED_PLANNED_DAY_ID, timeBlockId: null })
    })

    it('n’affiche plus une journée type archivée dans la liste de gestion', async () => {
      const dayTemplateId = crypto.randomUUID()
      await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })

      render(<ConfigurationView />)
      await screen.findByRole('option', { name: 'Télétravail' })

      fireEvent.click(screen.getByRole('button', { name: 'Supprimer Télétravail' }))
      const dialog = deleteConfirmDialog()
      await waitFor(() => expect(dialog.open).toBe(true))
      fireEvent.click(within(dialog).getByRole('button', { name: 'Supprimer' }))

      await waitFor(() =>
        expect(screen.queryByRole('option', { name: 'Télétravail' })).not.toBeInTheDocument(),
      )
      expect(await screen.findByText('Aucune journée type pour le moment.')).toBeInTheDocument()
    })

    it('n’affiche plus une plage horaire archivée dans la liste de gestion', async () => {
      const dayTemplateId = crypto.randomUUID()
      await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })
      const categoryId = crypto.randomUUID()
      await db.categories.add({ id: categoryId, name: 'Travail', color: '#BFDBFE' })
      const blockId = crypto.randomUUID()
      await db.timeBlocks.add({ id: blockId, dayTemplateId, categoryId, startTime: '09:00', endTime: '12:00' })

      render(<ConfigurationView />)
      fireEvent.click(await screen.findByRole('option', { name: 'Télétravail' }))
      await screen.findByText('09:00 – 12:00')

      fireEvent.click(screen.getByRole('button', { name: 'Supprimer la plage 09:00 – 12:00' }))
      const dialog = deleteConfirmDialog()
      await waitFor(() => expect(dialog.open).toBe(true))
      fireEvent.click(within(dialog).getByRole('button', { name: 'Supprimer' }))

      await waitFor(() => expect(screen.queryByText('09:00 – 12:00')).not.toBeInTheDocument())
      expect(await screen.findByText('Aucune plage horaire pour le moment.')).toBeInTheDocument()
    })

    it("les verrous d'édition/suppression sont scopés par élément : supprimer un modèle ne bloque pas les autres", async () => {
      const templateAId = crypto.randomUUID()
      const templateBId = crypto.randomUUID()
      await db.dayTemplates.bulkAdd([
        { id: templateAId, name: 'Modèle A' },
        { id: templateBId, name: 'Modèle B' },
      ])
      let resolveDelete
      vi.spyOn(db.dayTemplates, 'update').mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveDelete = resolve
          }),
      )

      render(<ConfigurationView />)
      await screen.findByRole('option', { name: 'Modèle A' })

      fireEvent.click(screen.getByRole('button', { name: 'Supprimer Modèle A' }))
      const dialog = deleteConfirmDialog()
      await waitFor(() => expect(dialog.open).toBe(true))
      fireEvent.click(within(dialog).getByRole('button', { name: 'Supprimer' }))

      await waitFor(() =>
        expect(screen.getByRole('button', { name: 'Supprimer Modèle A' })).toHaveAttribute(
          'aria-disabled',
          'true',
        ),
      )
      expect(screen.getByRole('button', { name: 'Modifier Modèle A' })).toHaveAttribute('aria-disabled', 'true')
      expect(screen.getByRole('button', { name: 'Supprimer Modèle B' })).not.toHaveAttribute('aria-disabled')
      expect(screen.getByRole('button', { name: 'Modifier Modèle B' })).not.toHaveAttribute('aria-disabled')

      resolveDelete()
      await waitFor(() =>
        expect(screen.getByRole('button', { name: 'Supprimer Modèle A' })).not.toHaveAttribute('aria-disabled'),
      )
    })

    it('édite une plage horaire existante (heure de début, fin et catégorie)', async () => {
      const dayTemplateId = crypto.randomUUID()
      await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })
      const categoryId = crypto.randomUUID()
      await db.categories.add({ id: categoryId, name: 'Travail', color: '#BFDBFE' })
      const newCategoryId = crypto.randomUUID()
      await db.categories.add({ id: newCategoryId, name: 'Perso', color: '#FBCFE8' })
      const blockId = crypto.randomUUID()
      await db.timeBlocks.add({ id: blockId, dayTemplateId, categoryId, startTime: '09:00', endTime: '12:00' })

      render(<ConfigurationView />)
      fireEvent.click(await screen.findByRole('option', { name: 'Télétravail' }))
      await screen.findByText('09:00 – 12:00')

      fireEvent.click(screen.getByRole('button', { name: 'Modifier la plage 09:00 – 12:00' }))

      // Le formulaire d'édition (premier dans le DOM) coexiste avec celui
      // d'ajout d'une nouvelle plage, plus bas dans le panneau : d'où l'index.
      fireEvent.change(screen.getAllByLabelText('Début')[0], { target: { value: '13:00' } })
      fireEvent.change(screen.getAllByLabelText('Fin')[0], { target: { value: '15:00' } })
      fireEvent.change(screen.getAllByLabelText('Catégorie')[0], { target: { value: newCategoryId } })
      fireEvent.submit(screen.getAllByLabelText('Catégorie')[0].closest('form'))

      await waitFor(async () => {
        const block = await db.timeBlocks.get(blockId)
        expect(block).toMatchObject({ startTime: '13:00', endTime: '15:00', categoryId: newCategoryId })
      })
      expect(await screen.findByText('13:00 – 15:00')).toBeInTheDocument()
      expect(screen.queryByText('09:00 – 12:00')).not.toBeInTheDocument()
    })

    it('enregistre une plage éditée avec ses horaires inchangés sans faux positif de chevauchement avec elle-même', async () => {
      const dayTemplateId = crypto.randomUUID()
      await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })
      const categoryId = crypto.randomUUID()
      await db.categories.add({ id: categoryId, name: 'Travail', color: '#BFDBFE' })
      const blockId = crypto.randomUUID()
      await db.timeBlocks.add({ id: blockId, dayTemplateId, categoryId, startTime: '09:00', endTime: '12:00' })

      render(<ConfigurationView />)
      fireEvent.click(await screen.findByRole('option', { name: 'Télétravail' }))
      await screen.findByText('09:00 – 12:00')

      fireEvent.click(screen.getByRole('button', { name: 'Modifier la plage 09:00 – 12:00' }))
      fireEvent.submit(screen.getAllByLabelText('Catégorie')[0].closest('form'))

      // Le formulaire d'édition (identifiable à son bouton "Annuler", absent du
      // formulaire d'ajout) se referme uniquement si la soumission a réussi.
      await waitFor(() => {
        expect(screen.queryByRole('button', { name: 'Annuler' })).not.toBeInTheDocument()
      })
      expect(
        screen.queryByText('Cette plage horaire chevauche une plage existante.'),
      ).not.toBeInTheDocument()
      const block = await db.timeBlocks.get(blockId)
      expect(block).toMatchObject({ startTime: '09:00', endTime: '12:00', categoryId })
    })

    it('annule une édition de plage en cours sans écrire en base', async () => {
      const dayTemplateId = crypto.randomUUID()
      await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })
      const categoryId = crypto.randomUUID()
      await db.categories.add({ id: categoryId, name: 'Travail', color: '#BFDBFE' })
      const blockId = crypto.randomUUID()
      await db.timeBlocks.add({ id: blockId, dayTemplateId, categoryId, startTime: '09:00', endTime: '12:00' })

      render(<ConfigurationView />)
      fireEvent.click(await screen.findByRole('option', { name: 'Télétravail' }))
      await screen.findByText('09:00 – 12:00')

      fireEvent.click(screen.getByRole('button', { name: 'Modifier la plage 09:00 – 12:00' }))
      fireEvent.change(screen.getAllByLabelText('Début')[0], { target: { value: '13:00' } })
      fireEvent.click(screen.getByRole('button', { name: 'Annuler' }))

      expect(await screen.findByText('09:00 – 12:00')).toBeInTheDocument()
      const block = await db.timeBlocks.get(blockId)
      expect(block).toMatchObject({ startTime: '09:00', endTime: '12:00' })
    })

    it('supprime (archive) une plage horaire ; les tâches non terminées qui y étaient affectées restent dans leur journée, sans plage', async () => {
      const dayTemplateId = crypto.randomUUID()
      await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })
      const categoryId = crypto.randomUUID()
      await db.categories.add({ id: categoryId, name: 'Travail', color: '#BFDBFE' })
      const blockId = crypto.randomUUID()
      await db.timeBlocks.add({ id: blockId, dayTemplateId, categoryId, startTime: '09:00', endTime: '12:00' })
      const plannedDayId = crypto.randomUUID()
      await db.plannedDays.add({ id: plannedDayId, date: '2026-08-10', dayTemplateId })
      const taskId = crypto.randomUUID()
      await db.tasks.add({
        id: taskId,
        title: 'Rédiger le rapport',
        status: 'planned',
        createdAt: new Date().toISOString(),
        plannedDayId,
        timeBlockId: blockId,
      })

      render(<ConfigurationView />)
      fireEvent.click(await screen.findByRole('option', { name: 'Télétravail' }))
      await screen.findByText('09:00 – 12:00')

      fireEvent.click(screen.getByRole('button', { name: 'Supprimer la plage 09:00 – 12:00' }))
      const dialog = deleteConfirmDialog()
      await waitFor(() => expect(dialog.open).toBe(true))
      fireEvent.click(within(dialog).getByRole('button', { name: 'Supprimer' }))

      await waitFor(async () => {
        const block = await db.timeBlocks.get(blockId)
        expect(block).toMatchObject({ archived: true })
      })
      const updatedTask = await db.tasks.get(taskId)
      expect(updatedTask).toMatchObject({ plannedDayId, timeBlockId: null })
    })

    it('archive une plage horaire sans jamais toucher au timeBlockId d’une tâche déjà terminée', async () => {
      const dayTemplateId = crypto.randomUUID()
      await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })
      const categoryId = crypto.randomUUID()
      await db.categories.add({ id: categoryId, name: 'Travail', color: '#BFDBFE' })
      const blockId = crypto.randomUUID()
      await db.timeBlocks.add({ id: blockId, dayTemplateId, categoryId, startTime: '09:00', endTime: '12:00' })
      const plannedDayId = crypto.randomUUID()
      await db.plannedDays.add({ id: plannedDayId, date: '2026-08-01', dayTemplateId })
      const completedTaskId = crypto.randomUUID()
      await db.tasks.add({
        id: completedTaskId,
        title: 'Rapport déjà rendu',
        status: 'completed',
        createdAt: new Date().toISOString(),
        plannedDayId,
        timeBlockId: blockId,
      })

      render(<ConfigurationView />)
      fireEvent.click(await screen.findByRole('option', { name: 'Télétravail' }))
      await screen.findByText('09:00 – 12:00')

      fireEvent.click(screen.getByRole('button', { name: 'Supprimer la plage 09:00 – 12:00' }))
      const dialog = deleteConfirmDialog()
      await waitFor(() => expect(dialog.open).toBe(true))
      fireEvent.click(within(dialog).getByRole('button', { name: 'Supprimer' }))

      await waitFor(async () => {
        const block = await db.timeBlocks.get(blockId)
        expect(block).toMatchObject({ archived: true })
      })
      const completedTask = await db.tasks.get(completedTaskId)
      expect(completedTask).toMatchObject({ plannedDayId, timeBlockId: blockId, status: 'completed' })
    })

    it("les verrous d'édition/suppression de plages sont scopés par élément", async () => {
      const dayTemplateId = crypto.randomUUID()
      await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })
      const categoryId = crypto.randomUUID()
      await db.categories.add({ id: categoryId, name: 'Travail', color: '#BFDBFE' })
      const blockAId = crypto.randomUUID()
      const blockBId = crypto.randomUUID()
      await db.timeBlocks.bulkAdd([
        { id: blockAId, dayTemplateId, categoryId, startTime: '09:00', endTime: '10:00' },
        { id: blockBId, dayTemplateId, categoryId, startTime: '14:00', endTime: '15:00' },
      ])
      let resolveDelete
      vi.spyOn(db.timeBlocks, 'update').mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveDelete = resolve
          }),
      )

      render(<ConfigurationView />)
      fireEvent.click(await screen.findByRole('option', { name: 'Télétravail' }))
      await screen.findByText('09:00 – 10:00')

      fireEvent.click(screen.getByRole('button', { name: 'Supprimer la plage 09:00 – 10:00' }))
      const dialog = deleteConfirmDialog()
      await waitFor(() => expect(dialog.open).toBe(true))
      fireEvent.click(within(dialog).getByRole('button', { name: 'Supprimer' }))

      await waitFor(() =>
        expect(screen.getByRole('button', { name: 'Supprimer la plage 09:00 – 10:00' })).toHaveAttribute(
          'aria-disabled',
          'true',
        ),
      )
      expect(screen.getByRole('button', { name: 'Supprimer la plage 14:00 – 15:00' })).not.toHaveAttribute(
        'aria-disabled',
      )
      expect(screen.getByRole('button', { name: 'Modifier la plage 14:00 – 15:00' })).not.toHaveAttribute(
        'aria-disabled',
      )

      resolveDelete()
      await waitFor(() =>
        expect(screen.getByRole('button', { name: 'Supprimer la plage 09:00 – 10:00' })).not.toHaveAttribute(
          'aria-disabled',
        ),
      )
    })

    describe('Correctifs de revue de code (2026-08-10)', () => {
      it('replie le focus sur le titre de section après une suppression effective (pas de focus fantôme)', async () => {
        const dayTemplateId = crypto.randomUUID()
        await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })

        render(<ConfigurationView />)
        await screen.findByRole('option', { name: 'Télétravail' })

        fireEvent.click(screen.getByRole('button', { name: 'Supprimer Télétravail' }))
        const dialog = deleteConfirmDialog()
        await waitFor(() => expect(dialog.open).toBe(true))
        fireEvent.click(within(dialog).getByRole('button', { name: 'Supprimer' }))

        // Le bouton déclencheur a disparu du DOM (le modèle est supprimé) : un
        // focus fantôme dessus ne ferait rien, le focus doit se replier sur le
        // titre de section « Journées types », pas rester bloqué sur <body>.
        await waitFor(() => expect(screen.getByText('Journées types')).toHaveFocus())
        expect(screen.queryByRole('button', { name: 'Supprimer Télétravail' })).not.toBeInTheDocument()
      })

      it('replie le focus sur le titre « Plages horaires » après suppression effective d’une plage', async () => {
        const dayTemplateId = crypto.randomUUID()
        await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })
        const categoryId = crypto.randomUUID()
        await db.categories.add({ id: categoryId, name: 'Travail', color: '#BFDBFE' })
        const blockId = crypto.randomUUID()
        await db.timeBlocks.add({ id: blockId, dayTemplateId, categoryId, startTime: '09:00', endTime: '12:00' })

        render(<ConfigurationView />)
        fireEvent.click(await screen.findByRole('option', { name: 'Télétravail' }))
        await screen.findByText('09:00 – 12:00')

        fireEvent.click(screen.getByRole('button', { name: 'Supprimer la plage 09:00 – 12:00' }))
        const dialog = deleteConfirmDialog()
        await waitFor(() => expect(dialog.open).toBe(true))
        fireEvent.click(within(dialog).getByRole('button', { name: 'Supprimer' }))

        await waitFor(() =>
          expect(screen.getByText('Plages horaires — Télétravail')).toHaveFocus(),
        )
      })

      it('ne referme pas le formulaire de renommage d’un AUTRE modèle ouvert entre-temps quand une sauvegarde tardive aboutit', async () => {
        const templateAId = crypto.randomUUID()
        const templateBId = crypto.randomUUID()
        await db.dayTemplates.bulkAdd([
          { id: templateAId, name: 'Modèle A' },
          { id: templateBId, name: 'Modèle B' },
        ])
        // Le mock retarde l'écriture SANS la remplacer : `resolveUpdate` déclenche
        // la vraie mise à jour une fois appelé, pour prouver que la garde ne fait
        // que retarder la fermeture de l'IHM, jamais l'écriture elle-même.
        const realUpdate = db.dayTemplates.update.bind(db.dayTemplates)
        let resolveUpdate
        vi.spyOn(db.dayTemplates, 'update').mockImplementationOnce(
          (...args) =>
            new Promise((resolve) => {
              resolveUpdate = () => resolve(realUpdate(...args))
            }),
        )

        render(<ConfigurationView />)
        await screen.findByRole('option', { name: 'Modèle A' })

        // Renommage de A lancé, encore en vol...
        fireEvent.click(screen.getByRole('button', { name: 'Modifier Modèle A' }))
        fireEvent.change(screen.getByLabelText('Nouveau nom de la journée type'), {
          target: { value: 'A renommé' },
        })
        fireEvent.submit(screen.getByLabelText('Nouveau nom de la journée type').closest('form'))

        // ...pendant que l'utilisateur ouvre l'édition d'un AUTRE modèle.
        fireEvent.click(screen.getByRole('button', { name: 'Modifier Modèle B' }))
        expect(screen.getByLabelText('Nouveau nom de la journée type')).toHaveValue('Modèle B')

        // La sauvegarde de A aboutit maintenant, en retard.
        resolveUpdate()
        await waitFor(async () => {
          const templateA = await db.dayTemplates.get(templateAId)
          expect(templateA).toMatchObject({ name: 'A renommé' })
        })

        // Le formulaire ouvert doit rester celui de B, avec sa valeur intacte —
        // pas refermé par la fin (tardive) de la sauvegarde de A.
        expect(screen.getByLabelText('Nouveau nom de la journée type')).toBeInTheDocument()
        expect(screen.getByLabelText('Nouveau nom de la journée type')).toHaveValue('Modèle B')
      })

      it('ne referme pas le formulaire d’édition d’une AUTRE plage ouverte entre-temps quand une sauvegarde tardive aboutit', async () => {
        const dayTemplateId = crypto.randomUUID()
        await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })
        const categoryId = crypto.randomUUID()
        await db.categories.add({ id: categoryId, name: 'Travail', color: '#BFDBFE' })
        const blockAId = crypto.randomUUID()
        const blockBId = crypto.randomUUID()
        await db.timeBlocks.bulkAdd([
          { id: blockAId, dayTemplateId, categoryId, startTime: '09:00', endTime: '10:00' },
          { id: blockBId, dayTemplateId, categoryId, startTime: '14:00', endTime: '15:00' },
        ])
        // Retarde l'écriture sans la remplacer (cf. le test de renommage
        // ci-dessus) : `resolveUpdate` déclenche la vraie mise à jour.
        const realUpdate = db.timeBlocks.update.bind(db.timeBlocks)
        let resolveUpdate
        vi.spyOn(db.timeBlocks, 'update').mockImplementationOnce(
          (...args) =>
            new Promise((resolve) => {
              resolveUpdate = () => resolve(realUpdate(...args))
            }),
        )

        render(<ConfigurationView />)
        fireEvent.click(await screen.findByRole('option', { name: 'Télétravail' }))
        await screen.findByText('09:00 – 10:00')

        fireEvent.click(screen.getByRole('button', { name: 'Modifier la plage 09:00 – 10:00' }))
        fireEvent.change(screen.getAllByLabelText('Début')[0], { target: { value: '08:00' } })
        fireEvent.submit(screen.getAllByLabelText('Catégorie')[0].closest('form'))

        fireEvent.click(screen.getByRole('button', { name: 'Modifier la plage 14:00 – 15:00' }))
        expect(screen.getAllByLabelText('Début')[0]).toHaveValue('14:00')

        // La sauvegarde de A (08:00) aboutit maintenant, en retard.
        resolveUpdate()
        await waitFor(async () => {
          const blockA = await db.timeBlocks.get(blockAId)
          expect(blockA).toMatchObject({ startTime: '08:00', endTime: '10:00' })
        })

        // Le formulaire ouvert doit rester celui de B, avec sa valeur intacte.
        expect(screen.getAllByLabelText('Début')[0]).toHaveValue('14:00')
      })

      it('marque aria-busy sur le formulaire de renommage et désactive Annuler pendant la sauvegarde', async () => {
        const dayTemplateId = crypto.randomUUID()
        await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })
        let resolveUpdate
        vi.spyOn(db.dayTemplates, 'update').mockImplementationOnce(
          () =>
            new Promise((resolve) => {
              resolveUpdate = resolve
            }),
        )

        render(<ConfigurationView />)
        await screen.findByRole('option', { name: 'Télétravail' })

        fireEvent.click(screen.getByRole('button', { name: 'Modifier Télétravail' }))
        const input = screen.getByLabelText('Nouveau nom de la journée type')
        fireEvent.change(input, { target: { value: 'Bureau' } })
        const form = input.closest('form')
        fireEvent.submit(form)

        expect(form).toHaveAttribute('aria-busy', 'true')
        const cancelButton = screen.getByRole('button', { name: 'Annuler' })
        expect(cancelButton).toHaveAttribute('aria-disabled', 'true')

        // Un clic sur "Annuler" pendant l'écriture ne doit ni la stopper
        // (impossible) ni masquer le formulaire — cela donnerait l'illusion
        // d'avoir annulé un renommage qui va pourtant s'appliquer.
        fireEvent.click(cancelButton)
        expect(screen.getByLabelText('Nouveau nom de la journée type')).toBeInTheDocument()

        // Le succès referme le formulaire (le libellé disparaît) : vérifier
        // `aria-busy` sur le nœud `form` capturé plus haut ne prouverait rien
        // une fois celui-ci démonté par React.
        resolveUpdate()
        await waitFor(() =>
          expect(screen.queryByLabelText('Nouveau nom de la journée type')).not.toBeInTheDocument(),
        )
      })

      it('marque aria-busy sur le formulaire d’édition de plage et désactive Annuler pendant la sauvegarde', async () => {
        const dayTemplateId = crypto.randomUUID()
        await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })
        const categoryId = crypto.randomUUID()
        await db.categories.add({ id: categoryId, name: 'Travail', color: '#BFDBFE' })
        const blockId = crypto.randomUUID()
        await db.timeBlocks.add({ id: blockId, dayTemplateId, categoryId, startTime: '09:00', endTime: '12:00' })
        let resolveUpdate
        vi.spyOn(db.timeBlocks, 'update').mockImplementationOnce(
          () =>
            new Promise((resolve) => {
              resolveUpdate = resolve
            }),
        )

        render(<ConfigurationView />)
        fireEvent.click(await screen.findByRole('option', { name: 'Télétravail' }))
        await screen.findByText('09:00 – 12:00')

        fireEvent.click(screen.getByRole('button', { name: 'Modifier la plage 09:00 – 12:00' }))
        const form = screen.getAllByLabelText('Catégorie')[0].closest('form')
        fireEvent.submit(form)

        expect(form).toHaveAttribute('aria-busy', 'true')
        const cancelButton = within(form).getByRole('button', { name: 'Annuler' })
        expect(cancelButton).toHaveAttribute('aria-disabled', 'true')

        fireEvent.click(cancelButton)
        expect(within(form).getByRole('button', { name: 'Enregistrer' })).toBeInTheDocument()

        // Même remarque que pour le renommage : le succès referme le
        // formulaire, `form` devient un nœud détaché — on vérifie sa
        // disparition plutôt que son attribut.
        resolveUpdate()
        await waitFor(() => expect(screen.queryByRole('button', { name: 'Annuler' })).not.toBeInTheDocument())
      })

      it('ne referme pas le formulaire si l’utilisateur retape dans le même champ pendant que sa propre sauvegarde est en vol', async () => {
        const dayTemplateId = crypto.randomUUID()
        await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })
        const realUpdate = db.dayTemplates.update.bind(db.dayTemplates)
        let resolveUpdate
        vi.spyOn(db.dayTemplates, 'update').mockImplementationOnce(
          (...args) =>
            new Promise((resolve) => {
              resolveUpdate = () => resolve(realUpdate(...args))
            }),
        )

        render(<ConfigurationView />)
        await screen.findByRole('option', { name: 'Télétravail' })

        fireEvent.click(screen.getByRole('button', { name: 'Modifier Télétravail' }))
        const input = screen.getByLabelText('Nouveau nom de la journée type')
        fireEvent.change(input, { target: { value: 'Bureau' } })
        fireEvent.submit(input.closest('form'))

        // L'utilisateur continue de taper AVANT que la sauvegarde de "Bureau"
        // n'aboutisse.
        fireEvent.change(input, { target: { value: 'Bureau 2' } })

        resolveUpdate()
        await waitFor(async () => {
          const template = await db.dayTemplates.get(dayTemplateId)
          expect(template).toMatchObject({ name: 'Bureau' })
        })

        // Le formulaire doit rester ouvert avec la saisie la plus récente,
        // pas se refermer et effacer "Bureau 2" au seul motif que le champ
        // porte toujours sur le même id.
        expect(screen.getByLabelText('Nouveau nom de la journée type')).toHaveValue('Bureau 2')
      })

      it('ne referme pas le formulaire de plage si l’utilisateur modifie un champ pendant que sa propre sauvegarde est en vol', async () => {
        const dayTemplateId = crypto.randomUUID()
        await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })
        const categoryId = crypto.randomUUID()
        await db.categories.add({ id: categoryId, name: 'Travail', color: '#BFDBFE' })
        const blockId = crypto.randomUUID()
        await db.timeBlocks.add({ id: blockId, dayTemplateId, categoryId, startTime: '09:00', endTime: '12:00' })
        const realUpdate = db.timeBlocks.update.bind(db.timeBlocks)
        let resolveUpdate
        vi.spyOn(db.timeBlocks, 'update').mockImplementationOnce(
          (...args) =>
            new Promise((resolve) => {
              resolveUpdate = () => resolve(realUpdate(...args))
            }),
        )

        render(<ConfigurationView />)
        fireEvent.click(await screen.findByRole('option', { name: 'Télétravail' }))
        await screen.findByText('09:00 – 12:00')

        fireEvent.click(screen.getByRole('button', { name: 'Modifier la plage 09:00 – 12:00' }))
        const form = screen.getAllByLabelText('Catégorie')[0].closest('form')
        fireEvent.submit(form)

        fireEvent.change(screen.getAllByLabelText('Début')[0], { target: { value: '08:00' } })

        resolveUpdate()
        await waitFor(async () => {
          const block = await db.timeBlocks.get(blockId)
          expect(block).toMatchObject({ startTime: '09:00', endTime: '12:00' })
        })

        expect(screen.getAllByLabelText('Début')[0]).toHaveValue('08:00')
      })

      it('restitue le focus au bouton « Supprimer » déclencheur quand la suppression est annulée', async () => {
        const dayTemplateId = crypto.randomUUID()
        await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })

        render(<ConfigurationView />)
        await screen.findByRole('option', { name: 'Télétravail' })

        const deleteButton = screen.getByRole('button', { name: 'Supprimer Télétravail' })
        fireEvent.click(deleteButton)
        const dialog = deleteConfirmDialog()
        await waitFor(() => expect(dialog.open).toBe(true))

        fireEvent.click(within(dialog).getByRole('button', { name: 'Annuler' }))

        // Contrairement à la suppression effective, le bouton déclencheur est
        // toujours dans le DOM : c'est lui qui doit récupérer le focus, pas le
        // titre de section de repli.
        await waitFor(() => expect(deleteButton).toHaveFocus())
      })

      it('rejette une édition de plage qui chevaucherait une autre plage existante du même modèle', async () => {
        const dayTemplateId = crypto.randomUUID()
        await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })
        const categoryId = crypto.randomUUID()
        await db.categories.add({ id: categoryId, name: 'Travail', color: '#BFDBFE' })
        const blockAId = crypto.randomUUID()
        const blockBId = crypto.randomUUID()
        await db.timeBlocks.bulkAdd([
          { id: blockAId, dayTemplateId, categoryId, startTime: '09:00', endTime: '10:00' },
          { id: blockBId, dayTemplateId, categoryId, startTime: '14:00', endTime: '15:00' },
        ])

        render(<ConfigurationView />)
        fireEvent.click(await screen.findByRole('option', { name: 'Télétravail' }))
        await screen.findByText('14:00 – 15:00')

        fireEvent.click(screen.getByRole('button', { name: 'Modifier la plage 14:00 – 15:00' }))
        fireEvent.change(screen.getAllByLabelText('Début')[0], { target: { value: '09:30' } })
        fireEvent.submit(screen.getAllByLabelText('Catégorie')[0].closest('form'))

        expect(
          await screen.findByText('Cette plage horaire chevauche une plage existante.'),
        ).toBeInTheDocument()
        const blockB = await db.timeBlocks.get(blockBId)
        expect(blockB).toMatchObject({ startTime: '14:00', endTime: '15:00' })
      })
    })
  })
})
