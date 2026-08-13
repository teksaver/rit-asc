import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { render, screen, fireEvent, waitFor, act, within } from '@testing-library/react'
import {
  ConfigurationView,
  BACKUP_FILE_MAX_SIZE_BYTES,
  BACKUP_RESTORE_RELOAD_DELAY_MS,
} from './ConfigurationView'
import { db, UNASSIGNED_PLANNED_DAY_ID } from '../db'
import * as backupService from '../services/backupService'
import { instantiateRoutineClones } from '../services/routines'

describe('ConfigurationView', () => {
  beforeEach(async () => {
    await db.dayTemplates.clear()
    await db.timeBlocks.clear()
    await db.categories.clear()
    await db.tasks.clear()
    await db.plannedDays.clear()
    await db.templateRoutines.clear()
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
    expect(await screen.findByRole('button', { name: 'Télétravail', pressed: true })).toBeInTheDocument()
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

    fireEvent.click(await screen.findByRole('button', { name: 'Télétravail' }))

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

    fireEvent.click(await screen.findByRole('button', { name: 'Télétravail' }))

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

  // Depuis spec-6-1-corrections-findings-revue-3.md, le formulaire rejette
  // désormais Début > Fin (cf. les tests dédiés plus bas) : on ne peut donc
  // plus CRÉER une plage traversant minuit via l'UI. `toDaySegments`/
  // `blocksOverlap` restent en revanche le filet de sécurité pour une plage
  // de ce type déjà en base (import/donnée historique) — ce test vérifie
  // qu'une telle ligne continue de s'afficher correctement.
  it('affiche correctement une plage horaire historique qui traverse minuit', async () => {
    const dayTemplateId = crypto.randomUUID()
    await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })
    const categoryId = crypto.randomUUID()
    await db.categories.add({ id: categoryId, name: 'Travail', color: '#BFDBFE' })
    await db.timeBlocks.add({
      id: crypto.randomUUID(),
      dayTemplateId,
      categoryId,
      startTime: '22:00',
      endTime: '01:00',
    })

    render(<ConfigurationView />)

    fireEvent.click(await screen.findByRole('button', { name: 'Télétravail' }))

    expect(await screen.findByText('22:00 – 01:00')).toBeInTheDocument()
  })

  // Même remarque : la plage traversant minuit ne peut plus être SAISIE via
  // le formulaire, mais si elle existe déjà en base (import/donnée
  // historique), le chevauchement avec une NOUVELLE plage valide (Début <
  // Fin) doit toujours être détecté grâce à `toDaySegments`/`blocksOverlap`.
  it('rejects a new time block that overlaps an existing overnight block', async () => {
    const dayTemplateId = crypto.randomUUID()
    await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })
    const categoryId = crypto.randomUUID()
    await db.categories.add({ id: categoryId, name: 'Travail', color: '#BFDBFE' })
    await db.timeBlocks.add({
      id: crypto.randomUUID(),
      dayTemplateId,
      categoryId,
      startTime: '22:00',
      endTime: '10:00',
    })

    render(<ConfigurationView />)

    fireEvent.click(await screen.findByRole('button', { name: 'Télétravail' }))
    await screen.findByText('22:00 – 10:00')

    fireEvent.change(screen.getByLabelText('Début'), { target: { value: '09:00' } })
    fireEvent.change(screen.getByLabelText('Fin'), { target: { value: '11:00' } })
    fireEvent.change(screen.getByLabelText('Catégorie'), { target: { value: categoryId } })
    fireEvent.submit(screen.getByLabelText('Catégorie').closest('form'))

    expect(
      await screen.findByText('Cette plage horaire chevauche une plage existante.'),
    ).toBeInTheDocument()
    const blocks = await db.timeBlocks.toArray()
    expect(blocks).toHaveLength(1)
  })

  it('disables the day template name input while a day template is being created', async () => {
    // Retarde la transaction ENTIÈRE (archive+clone possible, vérification de
    // doublon incluse), pas un sous-appel Dexie précis (`add`) : depuis que
    // `createDayTemplate` ouvre sa propre transaction, retarder `add` seul
    // laisserait la transaction ambiante Dexie se refermer prématurément
    // pendant l'attente (`PrematureCommitError`).
    const realTransaction = db.transaction.bind(db)
    let resolveTransaction
    vi.spyOn(db, 'transaction').mockImplementationOnce(
      (...args) =>
        new Promise((resolve) => {
          resolveTransaction = () => resolve(realTransaction(...args))
        }),
    )

    render(<ConfigurationView />)

    const input = screen.getByLabelText('Nom de la journée type')
    fireEvent.change(input, { target: { value: 'Télétravail' } })
    fireEvent.submit(input.closest('form'))

    expect(input).toBeDisabled()

    resolveTransaction()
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

    fireEvent.click(await screen.findByRole('button', { name: 'Télétravail' }))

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

    fireEvent.click(await screen.findByRole('button', { name: 'Télétravail' }))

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

    fireEvent.click(await screen.findByRole('button', { name: 'Télétravail' }))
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
      // Cf. le test « disables the day template name input... » plus haut :
      // retarder la transaction entière, pas `add` seul.
      const realTransaction = db.transaction.bind(db)
      let resolveTransaction
      vi.spyOn(db, 'transaction').mockImplementationOnce(
        (...args) =>
          new Promise((resolve) => {
            resolveTransaction = () => resolve(realTransaction(...args))
          }),
      )

      render(<ConfigurationView />)

      const input = screen.getByLabelText('Nom de la journée type')
      fireEvent.change(input, { target: { value: 'Télétravail' } })
      const form = input.closest('form')
      fireEvent.submit(form)

      expect(form).toHaveAttribute('aria-busy', 'true')

      resolveTransaction()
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
      fireEvent.click(await screen.findByRole('button', { name: 'Télétravail' }))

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
      // Cf. le test « disables the day template name input... » plus haut :
      // retarder la transaction entière, pas `add` seul.
      const realTransaction = db.transaction.bind(db)
      let resolveTransaction
      vi.spyOn(db, 'transaction').mockImplementationOnce(
        (...args) =>
          new Promise((resolve) => {
            resolveTransaction = () => resolve(realTransaction(...args))
          }),
      )
      const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

      const { unmount } = render(<ConfigurationView />)
      const input = screen.getByLabelText('Nom de la journée type')
      fireEvent.change(input, { target: { value: 'Télétravail' } })
      fireEvent.submit(input.closest('form'))

      unmount()
      resolveTransaction()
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

    it('renomme une journée type en place : même ligne, même id, aucun clone', async () => {
      const dayTemplateId = crypto.randomUUID()
      await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })
      const categoryId = crypto.randomUUID()
      await db.categories.add({ id: categoryId, name: 'Travail', color: '#BFDBFE' })
      const blockId = crypto.randomUUID()
      await db.timeBlocks.add({ id: blockId, dayTemplateId, categoryId, startTime: '09:00', endTime: '10:00' })
      // Une journée passée ET une journée future référencent ce modèle : le
      // renommage ne doit repointer ni l'une ni l'autre.
      const pastPlannedDayId = crypto.randomUUID()
      const futurePlannedDayId = crypto.randomUUID()
      await db.plannedDays.bulkAdd([
        { id: pastPlannedDayId, date: '2026-08-01', dayTemplateId },
        { id: futurePlannedDayId, date: '2026-08-20', dayTemplateId },
      ])
      const addSpy = vi.spyOn(db.dayTemplates, 'add')

      render(<ConfigurationView />)
      await screen.findByRole('button', { name: 'Télétravail' })

      fireEvent.click(screen.getByRole('button', { name: 'Modifier Télétravail' }))
      const input = screen.getByLabelText('Nouveau nom de la journée type')
      fireEvent.change(input, { target: { value: 'Bureau' } })
      fireEvent.submit(input.closest('form'))

      // Le formulaire n'édite qu'un champ texte : le renommage mute la ligne
      // existante, sans archiver ni cloner quoi que ce soit.
      await waitFor(async () => {
        const template = await db.dayTemplates.get(dayTemplateId)
        expect(template).toMatchObject({ id: dayTemplateId, name: 'Bureau' })
      })
      const allTemplates = await db.dayTemplates.toArray()
      expect(allTemplates).toHaveLength(1)
      expect(allTemplates[0].archived).toBeFalsy()
      expect(addSpy).not.toHaveBeenCalled()

      // Aucun repointage : plages et journées planifiées (passée comprise)
      // référencent toujours le même id, qui porte désormais le nouveau nom.
      // Toutes les vues résolvant le nom EN DIRECT via `dayTemplateId`, le
      // passé comme le futur affichent donc « Bureau ».
      expect(await db.timeBlocks.get(blockId)).toMatchObject({ dayTemplateId })
      expect(await db.plannedDays.get(pastPlannedDayId)).toMatchObject({ dayTemplateId })
      expect(await db.plannedDays.get(futurePlannedDayId)).toMatchObject({ dayTemplateId })

      expect(await screen.findByRole('button', { name: 'Bureau' })).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Télétravail' })).not.toBeInTheDocument()
      expect(screen.queryByLabelText('Nouveau nom de la journée type')).not.toBeInTheDocument()
    })

    it('un renommage vers un nom inchangé n’écrit rien et referme le formulaire (no-op)', async () => {
      const dayTemplateId = crypto.randomUUID()
      await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })
      // Le renommage écrit via `update` (mutation en place) : c'est donc lui,
      // et non `add`, qui prouve l'absence totale d'écriture sur ce chemin.
      const updateSpy = vi.spyOn(db.dayTemplates, 'update')

      render(<ConfigurationView />)
      await screen.findByRole('button', { name: 'Télétravail' })

      fireEvent.click(screen.getByRole('button', { name: 'Modifier Télétravail' }))
      fireEvent.submit(screen.getByLabelText('Nouveau nom de la journée type').closest('form'))

      await waitFor(() =>
        expect(screen.queryByLabelText('Nouveau nom de la journée type')).not.toBeInTheDocument(),
      )
      expect(updateSpy).not.toHaveBeenCalled()
      const allTemplates = await db.dayTemplates.toArray()
      expect(allTemplates).toHaveLength(1)
      expect(allTemplates[0]).toMatchObject({ id: dayTemplateId, name: 'Télétravail' })
      expect(allTemplates[0].archived).toBeFalsy()
    })

    it('autorise un renommage vers le nom d’un modèle SUPPRIMÉ (ligne archivée)', async () => {
      const teletravailId = crypto.randomUUID()
      const bureauId = crypto.randomUUID()
      await db.dayTemplates.bulkAdd([
        { id: teletravailId, name: 'Télétravail' },
        { id: bureauId, name: 'Bureau' },
      ])

      render(<ConfigurationView />)
      await screen.findByRole('button', { name: 'Télétravail' })

      // Seule une SUPPRESSION peut désormais libérer un nom : le renommage
      // mute la ligne en place et ne laisse rien derrière lui. La ligne
      // supprimée, elle, reste en base (archivée) avec son nom d'origine —
      // c'est exactement ce que l'index `&name`, retiré en v11, rendait
      // définitivement bloquant (cf. db.js).
      fireEvent.click(screen.getByRole('button', { name: 'Supprimer Télétravail' }))
      const dialog = deleteConfirmDialog()
      await waitFor(() => expect(dialog.open).toBe(true))
      fireEvent.click(within(dialog).getByRole('button', { name: 'Supprimer' }))
      await waitFor(async () => {
        const archived = await db.dayTemplates.get(teletravailId)
        expect(archived).toMatchObject({ archived: true, name: 'Télétravail' })
      })

      // "Bureau" peut maintenant reprendre le nom "Télétravail".
      fireEvent.click(screen.getByRole('button', { name: 'Modifier Bureau' }))
      fireEvent.change(screen.getByLabelText('Nouveau nom de la journée type'), { target: { value: 'Télétravail' } })
      fireEvent.submit(screen.getByLabelText('Nouveau nom de la journée type').closest('form'))

      await waitFor(async () => {
        const renamed = await db.dayTemplates.get(bureauId)
        expect(renamed).toMatchObject({ name: 'Télétravail' })
      })
      expect(screen.queryByText('Une journée type porte déjà ce nom.')).not.toBeInTheDocument()
      // Deux lignes portent "Télétravail", une seule est active.
      const allTemplates = await db.dayTemplates.toArray()
      expect(allTemplates.filter((template) => template.name === 'Télétravail')).toHaveLength(2)
      expect(allTemplates.filter((template) => !template.archived)).toHaveLength(1)
    })

    it('empêche deux soumissions quasi simultanées (renommage + création) de faire coexister deux modèles actifs de même nom', async () => {
      // Preuve de la re-vérification ATOMIQUE à l'intérieur de la transaction
      // (pas seulement la lecture rapide pré-transaction, qui lit un
      // instantané pouvant être périmé) : les deux soumissions sont déclenchées
      // dans le même tick, avant qu'aucun re-rendu ne puisse mettre à jour
      // `dayTemplates` pour l'une au vu de l'écriture de l'autre. Sans la
      // re-vérification dans la transaction, les deux passeraient leur
      // vérification pré-transaction (aucune ne voit encore "Cible" comme nom
      // actif) et les deux écriraient — c'est exactement la régression que
      // l'index Dexie unique retiré en v11 empêchait structurellement.
      // Le renommage mutant désormais sa ligne en place, la transaction qui
      // perd la course est indifféremment l'une ou l'autre : ce qui est
      // vérifié ici, c'est qu'il ne reste jamais DEUX lignes actives "Cible".
      const templateAId = crypto.randomUUID()
      await db.dayTemplates.add({ id: templateAId, name: 'Modèle A' })

      render(<ConfigurationView />)
      await screen.findByRole('button', { name: 'Modèle A' })

      fireEvent.click(screen.getByRole('button', { name: 'Modifier Modèle A' }))
      fireEvent.change(screen.getByLabelText('Nouveau nom de la journée type'), { target: { value: 'Cible' } })
      fireEvent.submit(screen.getByLabelText('Nouveau nom de la journée type').closest('form'))

      const createInput = screen.getByLabelText('Nom de la journée type')
      fireEvent.change(createInput, { target: { value: 'Cible' } })
      fireEvent.submit(createInput.closest('form'))

      await waitFor(async () => {
        const active = (await db.dayTemplates.toArray()).filter((template) => !template.archived)
        expect(active.filter((template) => template.name === 'Cible')).toHaveLength(1)
      })
      // Exactement une des deux soumissions doit avoir échoué avec le message
      // de collision.
      expect(await screen.findByText('Une journée type porte déjà ce nom.')).toBeInTheDocument()
    })

    it('rejette un renommage vers le nom d’un AUTRE modèle actif', async () => {
      const templateAId = crypto.randomUUID()
      const templateBId = crypto.randomUUID()
      await db.dayTemplates.bulkAdd([
        { id: templateAId, name: 'Modèle A' },
        { id: templateBId, name: 'Modèle B' },
      ])
      // `update`, pas `add` : le renommage est une mutation en place.
      const updateSpy = vi.spyOn(db.dayTemplates, 'update')

      render(<ConfigurationView />)
      await screen.findByRole('button', { name: 'Modèle A' })

      fireEvent.click(screen.getByRole('button', { name: 'Modifier Modèle A' }))
      fireEvent.change(screen.getByLabelText('Nouveau nom de la journée type'), { target: { value: 'Modèle B' } })
      fireEvent.submit(screen.getByLabelText('Nouveau nom de la journée type').closest('form'))

      expect(await screen.findByText('Une journée type porte déjà ce nom.')).toBeInTheDocument()
      expect(updateSpy).not.toHaveBeenCalled()
      const allTemplates = await db.dayTemplates.toArray()
      expect(allTemplates).toHaveLength(2)
      expect(allTemplates.find((template) => template.id === templateAId)).toMatchObject({ name: 'Modèle A' })
      expect(screen.getByLabelText('Nouveau nom de la journée type')).toBeInTheDocument()
    })

    it('rejette la création d’une journée type dont le nom est déjà utilisé par un modèle actif', async () => {
      await db.dayTemplates.add({ id: crypto.randomUUID(), name: 'Télétravail' })

      render(<ConfigurationView />)
      await screen.findByRole('button', { name: 'Télétravail' })

      const input = screen.getByLabelText('Nom de la journée type')
      fireEvent.change(input, { target: { value: 'Télétravail' } })
      fireEvent.submit(input.closest('form'))

      expect(await screen.findByText('Une journée type porte déjà ce nom.')).toBeInTheDocument()
      const allTemplates = await db.dayTemplates.toArray()
      expect(allTemplates).toHaveLength(1)
    })

    it('rejette un renommage avec un nom vide', async () => {
      const dayTemplateId = crypto.randomUUID()
      await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })

      render(<ConfigurationView />)
      await screen.findByRole('button', { name: 'Télétravail' })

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
      await screen.findByRole('button', { name: 'Télétravail' })

      fireEvent.click(screen.getByRole('button', { name: 'Modifier Télétravail' }))
      fireEvent.change(screen.getByLabelText('Nouveau nom de la journée type'), { target: { value: 'Bureau' } })
      fireEvent.click(screen.getByRole('button', { name: 'Annuler' }))

      expect(screen.queryByLabelText('Nouveau nom de la journée type')).not.toBeInTheDocument()
      expect(await screen.findByRole('button', { name: 'Télétravail' })).toBeInTheDocument()
      const template = await db.dayTemplates.get(dayTemplateId)
      expect(template.name).toBe('Télétravail')
    })

    it('affiche une confirmation explicite mentionnant le modèle avant toute suppression', async () => {
      const dayTemplateId = crypto.randomUUID()
      await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })

      render(<ConfigurationView />)
      await screen.findByRole('button', { name: 'Télétravail' })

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
      await screen.findByRole('button', { name: 'Télétravail' })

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
      fireEvent.click(await screen.findByRole('button', { name: 'Télétravail' }))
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
      fireEvent.click(await screen.findByRole('button', { name: 'Télétravail' }))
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
      await screen.findByRole('button', { name: 'Télétravail' })

      fireEvent.click(screen.getByRole('button', { name: 'Supprimer Télétravail' }))
      const dialog = deleteConfirmDialog()
      await waitFor(() => expect(dialog.open).toBe(true))
      fireEvent.click(within(dialog).getByRole('button', { name: 'Supprimer' }))

      await waitFor(() =>
        expect(screen.queryByRole('button', { name: 'Télétravail' })).not.toBeInTheDocument(),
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
      fireEvent.click(await screen.findByRole('button', { name: 'Télétravail' }))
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
      await screen.findByRole('button', { name: 'Modèle A' })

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

    it('édite une plage horaire existante (archive+clone, jamais de mutation en place)', async () => {
      const dayTemplateId = crypto.randomUUID()
      await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })
      const categoryId = crypto.randomUUID()
      await db.categories.add({ id: categoryId, name: 'Travail', color: '#BFDBFE' })
      const newCategoryId = crypto.randomUUID()
      await db.categories.add({ id: newCategoryId, name: 'Perso', color: '#FBCFE8' })
      const blockId = crypto.randomUUID()
      await db.timeBlocks.add({ id: blockId, dayTemplateId, categoryId, startTime: '09:00', endTime: '12:00' })

      render(<ConfigurationView />)
      fireEvent.click(await screen.findByRole('button', { name: 'Télétravail' }))
      await screen.findByText('09:00 – 12:00')

      fireEvent.click(screen.getByRole('button', { name: 'Modifier la plage 09:00 – 12:00' }))

      // Le formulaire d'édition (premier dans le DOM) coexiste avec celui
      // d'ajout d'une nouvelle plage, plus bas dans le panneau : d'où l'index.
      fireEvent.change(screen.getAllByLabelText('Début')[0], { target: { value: '13:00' } })
      fireEvent.change(screen.getAllByLabelText('Fin')[0], { target: { value: '15:00' } })
      fireEvent.change(screen.getAllByLabelText('Catégorie')[0], { target: { value: newCategoryId } })
      fireEvent.submit(screen.getAllByLabelText('Catégorie')[0].closest('form'))

      // La ligne d'origine n'est jamais mutée : elle est archivée avec ses
      // horaires/catégorie d'origine intacts (une tâche déjà terminée qui la
      // référence garde une valeur résoluble, jamais réécrite).
      await waitFor(async () => {
        const original = await db.timeBlocks.get(blockId)
        expect(original).toMatchObject({ archived: true, startTime: '09:00', endTime: '12:00', categoryId })
      })
      const allBlocks = await db.timeBlocks.toArray()
      const edited = allBlocks.find((block) => block.id !== blockId)
      expect(edited).toMatchObject({
        dayTemplateId,
        startTime: '13:00',
        endTime: '15:00',
        categoryId: newCategoryId,
      })
      expect(edited.archived).toBeFalsy()

      expect(await screen.findByText('13:00 – 15:00')).toBeInTheDocument()
      expect(screen.queryByText('09:00 – 12:00')).not.toBeInTheDocument()
    })

    it('une tâche déjà terminée garde son timeBlockId d’origine après édition de la plage ; les tâches non terminées suivent le clone', async () => {
      const dayTemplateId = crypto.randomUUID()
      await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })
      const categoryId = crypto.randomUUID()
      await db.categories.add({ id: categoryId, name: 'Travail', color: '#BFDBFE' })
      const newCategoryId = crypto.randomUUID()
      await db.categories.add({ id: newCategoryId, name: 'Perso', color: '#FBCFE8' })
      const blockId = crypto.randomUUID()
      await db.timeBlocks.add({ id: blockId, dayTemplateId, categoryId, startTime: '08:00', endTime: '09:00' })
      const completedTaskId = crypto.randomUUID()
      await db.tasks.add({
        id: completedTaskId,
        title: 'Rapport déjà rendu',
        status: 'completed',
        createdAt: new Date().toISOString(),
        plannedDayId: crypto.randomUUID(),
        timeBlockId: blockId,
      })
      const pendingTaskId = crypto.randomUUID()
      await db.tasks.add({
        id: pendingTaskId,
        title: 'Tâche encore en attente',
        status: 'planned',
        createdAt: new Date().toISOString(),
        plannedDayId: crypto.randomUUID(),
        timeBlockId: blockId,
      })

      render(<ConfigurationView />)
      fireEvent.click(await screen.findByRole('button', { name: 'Télétravail' }))
      await screen.findByText('08:00 – 09:00')

      fireEvent.click(screen.getByRole('button', { name: 'Modifier la plage 08:00 – 09:00' }))
      fireEvent.change(screen.getAllByLabelText('Fin')[0], { target: { value: '10:00' } })
      fireEvent.change(screen.getAllByLabelText('Catégorie')[0], { target: { value: newCategoryId } })
      fireEvent.submit(screen.getAllByLabelText('Catégorie')[0].closest('form'))

      await waitFor(async () => {
        const original = await db.timeBlocks.get(blockId)
        expect(original).toMatchObject({ archived: true, startTime: '08:00', endTime: '09:00', categoryId })
      })

      // La tâche terminée garde EXACTEMENT sa référence d'origine, vers la
      // ligne désormais archivée mais toujours résoluble avec ses valeurs
      // intactes — son historique n'est jamais réécrit.
      const completedTask = await db.tasks.get(completedTaskId)
      expect(completedTask).toMatchObject({ timeBlockId: blockId, status: 'completed' })

      // La tâche encore en attente, elle, suit le clone.
      const pendingTask = await db.tasks.get(pendingTaskId)
      expect(pendingTask.timeBlockId).not.toBe(blockId)
      const clonedBlock = await db.timeBlocks.get(pendingTask.timeBlockId)
      expect(clonedBlock).toMatchObject({
        dayTemplateId,
        startTime: '08:00',
        endTime: '10:00',
        categoryId: newCategoryId,
      })
    })

    it('enregistre une plage éditée avec ses horaires inchangés sans faux positif de chevauchement avec elle-même', async () => {
      const dayTemplateId = crypto.randomUUID()
      await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })
      const categoryId = crypto.randomUUID()
      await db.categories.add({ id: categoryId, name: 'Travail', color: '#BFDBFE' })
      const blockId = crypto.randomUUID()
      await db.timeBlocks.add({ id: blockId, dayTemplateId, categoryId, startTime: '09:00', endTime: '12:00' })

      render(<ConfigurationView />)
      fireEvent.click(await screen.findByRole('button', { name: 'Télétravail' }))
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
      fireEvent.click(await screen.findByRole('button', { name: 'Télétravail' }))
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
      fireEvent.click(await screen.findByRole('button', { name: 'Télétravail' }))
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
      fireEvent.click(await screen.findByRole('button', { name: 'Télétravail' }))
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
      fireEvent.click(await screen.findByRole('button', { name: 'Télétravail' }))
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
        await screen.findByRole('button', { name: 'Télétravail' })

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
        fireEvent.click(await screen.findByRole('button', { name: 'Télétravail' }))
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
        // Le mock retarde la transaction ENTIÈRE SANS la remplacer :
        // `resolveTransaction` déclenche la vraie transaction une fois appelé,
        // pour prouver que la garde ne fait que retarder la fermeture de
        // l'IHM, jamais l'écriture elle-même. On retarde l'ENTRÉE de la
        // transaction, pas un appel Dexie à l'intérieur : celui-ci ne serait
        // invoqué qu'après l'opération précédente déjà en vol, un délai que le
        // test ne contrôle pas.
        const realTransaction = db.transaction.bind(db)
        let resolveTransaction
        vi.spyOn(db, 'transaction').mockImplementationOnce(
          (...args) =>
            new Promise((resolve) => {
              resolveTransaction = () => resolve(realTransaction(...args))
            }),
        )

        render(<ConfigurationView />)
        await screen.findByRole('button', { name: 'Modèle A' })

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
        resolveTransaction()
        // Renommage en place : c'est la ligne A elle-même qui porte le nouveau
        // nom, sous son id d'origine, sans ligne supplémentaire.
        await waitFor(async () => {
          const templateA = await db.dayTemplates.get(templateAId)
          expect(templateA).toMatchObject({ id: templateAId, name: 'A renommé' })
        })
        expect(await db.dayTemplates.count()).toBe(2)
        expect(await db.dayTemplates.get(templateBId)).toMatchObject({ name: 'Modèle B' })

        // Le formulaire ouvert doit rester celui de B, avec sa valeur intacte —
        // pas refermé par la fin (tardive) de la sauvegarde de A. `editingTemplateId`
        // pointait déjà vers B avant que la transaction de A n'aboutisse, donc la
        // fermeture automatique ne s'applique pas à lui.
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
        // Retarde la transaction entière sans la remplacer (cf. le test de
        // renommage ci-dessus) : `resolveTransaction` déclenche la vraie
        // transaction.
        const realTransaction = db.transaction.bind(db)
        let resolveTransaction
        vi.spyOn(db, 'transaction').mockImplementationOnce(
          (...args) =>
            new Promise((resolve) => {
              resolveTransaction = () => resolve(realTransaction(...args))
            }),
        )

        render(<ConfigurationView />)
        fireEvent.click(await screen.findByRole('button', { name: 'Télétravail' }))
        await screen.findByText('09:00 – 10:00')

        fireEvent.click(screen.getByRole('button', { name: 'Modifier la plage 09:00 – 10:00' }))
        fireEvent.change(screen.getAllByLabelText('Début')[0], { target: { value: '08:00' } })
        fireEvent.submit(screen.getAllByLabelText('Catégorie')[0].closest('form'))

        fireEvent.click(screen.getByRole('button', { name: 'Modifier la plage 14:00 – 15:00' }))
        expect(screen.getAllByLabelText('Début')[0]).toHaveValue('14:00')

        // La sauvegarde de A (08:00) aboutit maintenant, en retard.
        resolveTransaction()
        // Archive+clone : la plage A d'origine est archivée avec ses horaires
        // d'origine intacts, pas mutée en 08:00-10:00.
        await waitFor(async () => {
          const originalBlockA = await db.timeBlocks.get(blockAId)
          expect(originalBlockA).toMatchObject({ archived: true, startTime: '09:00', endTime: '10:00' })
        })
        const editedBlockA = (await db.timeBlocks.toArray()).find(
          (block) => block.id !== blockAId && block.id !== blockBId,
        )
        expect(editedBlockA).toMatchObject({ startTime: '08:00', endTime: '10:00' })

        // Le formulaire ouvert doit rester celui de B, avec sa valeur intacte.
        expect(screen.getAllByLabelText('Début')[0]).toHaveValue('14:00')
      })

      it('marque aria-busy sur le formulaire de renommage et désactive Annuler pendant la sauvegarde', async () => {
        const dayTemplateId = crypto.randomUUID()
        await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })
        // Retarde la transaction entière (cf. les tests ci-dessus) — mocker
        // `db.dayTemplates.update` ne conviendrait pas : ce n'est pas le 1er
        // appel Dexie de `submitRenameTemplate` (la re-vérification atomique de
        // doublon le précède à l'intérieur de la transaction), il ne serait
        // donc invoqué qu'après un aller-retour réel que ce test ne contrôle
        // pas.
        let resolveTransaction
        vi.spyOn(db, 'transaction').mockImplementationOnce(
          () =>
            new Promise((resolve) => {
              resolveTransaction = resolve
            }),
        )

        render(<ConfigurationView />)
        await screen.findByRole('button', { name: 'Télétravail' })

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
        // une fois celui-ci démonté par React. La transaction mockée ne
        // résout jamais réellement (elle ne délègue pas à la vraie
        // implémentation) : peu importe ici, seule la fermeture du formulaire
        // est vérifiée, pas le contenu écrit.
        resolveTransaction()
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
        // Retarde la transaction entière (cf. le test de renommage
        // ci-dessus) : `db.timeBlocks.update` n'est plus le 1er appel Dexie de
        // `submitEditBlock` (désormais `add`).
        let resolveTransaction
        vi.spyOn(db, 'transaction').mockImplementationOnce(
          () =>
            new Promise((resolve) => {
              resolveTransaction = resolve
            }),
        )

        render(<ConfigurationView />)
        fireEvent.click(await screen.findByRole('button', { name: 'Télétravail' }))
        await screen.findByText('09:00 – 12:00')

        fireEvent.click(screen.getByRole('button', { name: 'Modifier la plage 09:00 – 12:00' }))
        // 10:00 reste avant la Fin inchangée (12:00) : seule l'égalité/l'ordre
        // Début > Fin est ici testé ailleurs, ce test-ci vérifie `aria-busy`.
        fireEvent.change(screen.getAllByLabelText('Début')[0], { target: { value: '10:00' } })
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
        resolveTransaction()
        await waitFor(() => expect(screen.queryByRole('button', { name: 'Annuler' })).not.toBeInTheDocument())
      })

      it('ne referme pas le formulaire si l’utilisateur retape dans le même champ pendant que sa propre sauvegarde est en vol', async () => {
        const dayTemplateId = crypto.randomUUID()
        await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })
        // Retarde la transaction entière, pas un appel Dexie isolé à
        // l'intérieur (cf. les tests précédents pour le pourquoi).
        const realTransaction = db.transaction.bind(db)
        let resolveTransaction
        vi.spyOn(db, 'transaction').mockImplementationOnce(
          (...args) =>
            new Promise((resolve) => {
              resolveTransaction = () => resolve(realTransaction(...args))
            }),
        )

        render(<ConfigurationView />)
        await screen.findByRole('button', { name: 'Télétravail' })

        fireEvent.click(screen.getByRole('button', { name: 'Modifier Télétravail' }))
        const input = screen.getByLabelText('Nouveau nom de la journée type')
        fireEvent.change(input, { target: { value: 'Bureau' } })
        fireEvent.submit(input.closest('form'))

        // L'utilisateur continue de taper AVANT que la sauvegarde de "Bureau"
        // n'aboutisse.
        fireEvent.change(input, { target: { value: 'Bureau 2' } })

        resolveTransaction()
        // Renommage en place : la ligne d'origine porte maintenant "Bureau",
        // la valeur réellement envoyée — "Bureau 2" n'a pas encore été soumis.
        await waitFor(async () => {
          const template = await db.dayTemplates.get(dayTemplateId)
          expect(template).toMatchObject({ id: dayTemplateId, name: 'Bureau' })
        })
        expect(await db.dayTemplates.count()).toBe(1)

        // Le formulaire doit rester ouvert avec la saisie la plus récente, pas
        // se refermer et effacer "Bureau 2". La ligne restant ACTIVE sous le
        // même id, son <li> n'est jamais démonté : il n'y a plus aucun suivi
        // d'id à faire pour que le formulaire survive.
        expect(screen.getByLabelText('Nouveau nom de la journée type')).toHaveValue('Bureau 2')
      })

      it('ne referme pas le formulaire de plage si l’utilisateur modifie un champ pendant que sa propre sauvegarde est en vol', async () => {
        const dayTemplateId = crypto.randomUUID()
        await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })
        const categoryId = crypto.randomUUID()
        await db.categories.add({ id: categoryId, name: 'Travail', color: '#BFDBFE' })
        const blockId = crypto.randomUUID()
        await db.timeBlocks.add({ id: blockId, dayTemplateId, categoryId, startTime: '09:00', endTime: '12:00' })
        // Retarde la transaction entière, pas un appel Dexie isolé à
        // l'intérieur (cf. les tests précédents pour le pourquoi).
        const realTransaction = db.transaction.bind(db)
        let resolveTransaction
        vi.spyOn(db, 'transaction').mockImplementationOnce(
          (...args) =>
            new Promise((resolve) => {
              resolveTransaction = () => resolve(realTransaction(...args))
            }),
        )

        render(<ConfigurationView />)
        fireEvent.click(await screen.findByRole('button', { name: 'Télétravail' }))
        await screen.findByText('09:00 – 12:00')

        // Le premier envoi doit porter une VRAIE modification (08:00, pas les
        // valeurs d'origine) : un envoi sans changement emprunte désormais le
        // court-circuit no-op, synchrone, qui ne passe jamais par la transaction.
        fireEvent.click(screen.getByRole('button', { name: 'Modifier la plage 09:00 – 12:00' }))
        fireEvent.change(screen.getAllByLabelText('Début')[0], { target: { value: '08:00' } })
        const form = screen.getAllByLabelText('Catégorie')[0].closest('form')
        fireEvent.submit(form)

        // L'utilisateur continue de modifier AVANT que la sauvegarde de
        // "08:00" n'aboutisse.
        fireEvent.change(screen.getAllByLabelText('Début')[0], { target: { value: '07:00' } })

        resolveTransaction()
        // Archive+clone : la plage d'origine est archivée avec ses horaires
        // d'origine intacts.
        await waitFor(async () => {
          const original = await db.timeBlocks.get(blockId)
          expect(original).toMatchObject({ archived: true, startTime: '09:00', endTime: '12:00' })
        })

        // Le formulaire doit rester ouvert avec la saisie la plus récente
        // ("07:00"), pas se refermer et l'effacer — `editingBlockId` a suivi
        // le clone créé par le 1er envoi (celui à 08:00), donc le formulaire
        // reste affiché sous le même `isEditingBlock`.
        expect(screen.getAllByLabelText('Début')[0]).toHaveValue('07:00')
      })

      it('restitue le focus au bouton « Supprimer » déclencheur quand la suppression est annulée', async () => {
        const dayTemplateId = crypto.randomUUID()
        await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })

        render(<ConfigurationView />)
        await screen.findByRole('button', { name: 'Télétravail' })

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
        fireEvent.click(await screen.findByRole('button', { name: 'Télétravail' }))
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

    describe('Correctifs de revue de code (2026-08-11, spec-6-1-corrections-findings-revue-2)', () => {
      // Scénarios posés par le spec -2 (archive+clone du renommage), conservés
      // après le revert du spec -4 : l'entrelacement qu'ils exercent reste
      // pertinent, seul le résultat attendu change — le renommage mute
      // désormais sa ligne en place, donc aucun id ne bouge.
      it('un 2e renommage après une frappe tardive réécrit la MÊME ligne, sans clone ni orphelin', async () => {
        const templateAId = crypto.randomUUID()
        const templateBId = crypto.randomUUID()
        await db.dayTemplates.bulkAdd([
          { id: templateAId, name: 'Modèle A' },
          { id: templateBId, name: 'Modèle B' },
        ])
        const categoryId = crypto.randomUUID()
        await db.categories.add({ id: categoryId, name: 'Travail', color: '#BFDBFE' })
        const blockId = crypto.randomUUID()
        await db.timeBlocks.add({
          id: blockId,
          dayTemplateId: templateAId,
          categoryId,
          startTime: '09:00',
          endTime: '10:00',
        })
        const plannedDayId = crypto.randomUUID()
        await db.plannedDays.add({ id: plannedDayId, date: '2026-08-11', dayTemplateId: templateAId })

        // Retarde la transaction ENTIÈRE du 1er renommage (pas un seul appel
        // Dexie à l'intérieur) : ainsi l'appel réel, une fois déclenché par
        // `resolveTransaction`, démarre une transaction Dexie fraîche et
        // valide, plutôt que de tenter de reprendre une zone de transaction
        // potentiellement déjà expirée depuis l'intérieur d'un `db.transaction`
        // explicite.
        const realTransaction = db.transaction.bind(db)
        let resolveTransaction
        vi.spyOn(db, 'transaction').mockImplementationOnce(
          (...args) =>
            new Promise((resolve) => {
              resolveTransaction = () => resolve(realTransaction(...args))
            }),
        )

        render(<ConfigurationView />)
        await screen.findByRole('button', { name: 'Modèle A' })

        // 1er envoi : renommage de A en "A renommé", encore en vol...
        fireEvent.click(screen.getByRole('button', { name: 'Modifier Modèle A' }))
        const input = screen.getByLabelText('Nouveau nom de la journée type')
        fireEvent.change(input, { target: { value: 'A renommé' } })
        fireEvent.submit(input.closest('form'))

        // ...l'utilisateur retape avant que la transaction n'aboutisse : le
        // garde de génération empêchera la fermeture automatique.
        fireEvent.change(input, { target: { value: 'A renommé encore' } })

        // La 1ʳᵉ transaction aboutit : elle écrit "A renommé" sur la ligne A,
        // qui reste active. Le garde de génération garde le formulaire ouvert
        // avec la saisie la plus récente — et comme la ligne n'est jamais
        // archivée, son <li> reste monté sans rien avoir à rattraper.
        resolveTransaction()
        await waitFor(async () => {
          const templateA = await db.dayTemplates.get(templateAId)
          expect(templateA).toMatchObject({ id: templateAId, name: 'A renommé' })
        })
        expect(screen.getByLabelText('Nouveau nom de la journée type')).toHaveValue('A renommé encore')

        // 2e envoi : il vise toujours le même id, jamais un id archivé.
        fireEvent.submit(screen.getByLabelText('Nouveau nom de la journée type').closest('form'))

        await waitFor(() =>
          expect(screen.queryByLabelText('Nouveau nom de la journée type')).not.toBeInTheDocument(),
        )

        // Deux envois successifs, toujours deux lignes en tout : aucune ligne
        // intermédiaire archivée, aucun clone orphelin.
        const allTemplates = await db.dayTemplates.toArray()
        expect(allTemplates).toHaveLength(2)
        expect(allTemplates.every((template) => !template.archived)).toBe(true)
        expect(allTemplates.map((template) => template.name).sort()).toEqual(['A renommé encore', 'Modèle B'])
        expect(await db.dayTemplates.get(templateAId)).toMatchObject({ name: 'A renommé encore' })

        // La plage et la journée planifiée n'ont jamais été repointées.
        expect(await db.timeBlocks.get(blockId)).toMatchObject({ dayTemplateId: templateAId })
        expect(await db.plannedDays.get(plannedDayId)).toMatchObject({ dayTemplateId: templateAId })
      })

      it('une 2e édition de plage après une frappe tardive clone à partir du clone, sans ligne orpheline', async () => {
        const dayTemplateId = crypto.randomUUID()
        await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })
        const categoryId = crypto.randomUUID()
        await db.categories.add({ id: categoryId, name: 'Travail', color: '#BFDBFE' })
        const newCategoryId = crypto.randomUUID()
        await db.categories.add({ id: newCategoryId, name: 'Perso', color: '#FBCFE8' })
        const blockId = crypto.randomUUID()
        await db.timeBlocks.add({ id: blockId, dayTemplateId, categoryId, startTime: '09:00', endTime: '10:00' })
        const pendingTaskId = crypto.randomUUID()
        await db.tasks.add({
          id: pendingTaskId,
          title: 'Tâche en attente',
          status: 'planned',
          createdAt: new Date().toISOString(),
          plannedDayId: crypto.randomUUID(),
          timeBlockId: blockId,
        })

        // Même technique que pour le renommage ci-dessus : retarde la
        // transaction entière, pas un appel Dexie isolé à l'intérieur.
        const realTransaction = db.transaction.bind(db)
        let resolveTransaction
        vi.spyOn(db, 'transaction').mockImplementationOnce(
          (...args) =>
            new Promise((resolve) => {
              resolveTransaction = () => resolve(realTransaction(...args))
            }),
        )

        render(<ConfigurationView />)
        fireEvent.click(await screen.findByRole('button', { name: 'Télétravail' }))
        await screen.findByText('09:00 – 10:00')

        // 1er envoi : édition vers 08:00-10:00, encore en vol...
        fireEvent.click(screen.getByRole('button', { name: 'Modifier la plage 09:00 – 10:00' }))
        fireEvent.change(screen.getAllByLabelText('Début')[0], { target: { value: '08:00' } })
        fireEvent.submit(screen.getAllByLabelText('Catégorie')[0].closest('form'))

        // ...l'utilisateur retape avant que la transaction n'aboutisse.
        fireEvent.change(screen.getAllByLabelText('Fin')[0], { target: { value: '11:00' } })

        resolveTransaction()
        await waitFor(async () => {
          const original = await db.timeBlocks.get(blockId)
          expect(original).toMatchObject({ archived: true, startTime: '09:00', endTime: '10:00' })
        })
        expect(screen.getAllByLabelText('Début')[0]).toHaveValue('08:00')
        expect(screen.getAllByLabelText('Fin')[0]).toHaveValue('11:00')

        // 2e envoi : soumis maintenant que le formulaire suit le clone actif.
        fireEvent.submit(screen.getAllByLabelText('Catégorie')[0].closest('form'))

        await waitFor(() => expect(screen.queryByText('09:00 – 10:00')).not.toBeInTheDocument())
        await waitFor(() => expect(screen.getByText('08:00 – 11:00')).toBeInTheDocument())

        // Aucune ligne orpheline : la tâche en attente pointe vers le DERNIER
        // clone (08:00-11:00), pas vers le 1er (intermédiaire, 08:00-10:00,
        // lui-même archivé).
        const activeBlocks = (await db.timeBlocks.toArray()).filter((block) => !block.archived)
        expect(activeBlocks).toHaveLength(1)
        expect(activeBlocks[0]).toMatchObject({ startTime: '08:00', endTime: '11:00' })

        const pendingTask = await db.tasks.get(pendingTaskId)
        expect(pendingTask.timeBlockId).toBe(activeBlocks[0].id)
      })

      it('une édition de plage en vol pendant le renommage de son modèle parent garde la plage rattachée à ce modèle', async () => {
        // Ce test prouvait, du temps de l'archive+clone du renommage, que le
        // clone de plage lisait son `dayTemplateId` DEPUIS L'INTÉRIEUR de sa
        // transaction pour suivre le nouvel id du modèle. Le renommage mutant
        // désormais sa ligne en place, cette bascule d'id n'existe plus : ce
        // qui reste à garantir, et que ce test vérifie, c'est que
        // l'entrelacement des deux écritures laisse un état cohérent — un seul
        // modèle actif (renommé, même id) et une seule plage active, toujours
        // rattachée à lui.
        const dayTemplateId = crypto.randomUUID()
        await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })
        const categoryId = crypto.randomUUID()
        await db.categories.add({ id: categoryId, name: 'Travail', color: '#BFDBFE' })
        const blockId = crypto.randomUUID()
        await db.timeBlocks.add({ id: blockId, dayTemplateId, categoryId, startTime: '09:00', endTime: '10:00' })

        // Retarde la transaction de l'ÉDITION DE PLAGE (1er appel à
        // db.transaction), pas celle du renommage qui suit.
        const realTransaction = db.transaction.bind(db)
        let resolveBlockEditTransaction
        vi.spyOn(db, 'transaction').mockImplementationOnce(
          (...args) =>
            new Promise((resolve) => {
              resolveBlockEditTransaction = () => resolve(realTransaction(...args))
            }),
        )

        render(<ConfigurationView />)
        fireEvent.click(await screen.findByRole('button', { name: 'Télétravail' }))
        await screen.findByText('09:00 – 10:00')

        // Édition de plage lancée, encore en vol (sa transaction est retardée)...
        fireEvent.click(screen.getByRole('button', { name: 'Modifier la plage 09:00 – 10:00' }))
        fireEvent.change(screen.getAllByLabelText('Début')[0], { target: { value: '08:00' } })
        fireEvent.submit(screen.getAllByLabelText('Catégorie')[0].closest('form'))

        // ...pendant ce temps, le modèle parent est renommé — cette 2e
        // transaction n'est PAS retardée (mockImplementationOnce n'intercepte
        // que la 1ʳᵉ) : elle s'exécute réellement et mute la ligne en place.
        fireEvent.click(screen.getByRole('button', { name: 'Modifier Télétravail' }))
        fireEvent.change(screen.getByLabelText('Nouveau nom de la journée type'), { target: { value: 'Bureau' } })
        fireEvent.submit(screen.getByLabelText('Nouveau nom de la journée type').closest('form'))

        await waitFor(async () => {
          const template = await db.dayTemplates.get(dayTemplateId)
          expect(template).toMatchObject({ id: dayTemplateId, name: 'Bureau' })
        })
        expect(await db.dayTemplates.count()).toBe(1)
        // Le renommage n'a pas touché à la plage : son rattachement est resté
        // valide pendant toute la durée de l'édition en vol.
        expect(await db.timeBlocks.get(blockId)).toMatchObject({ dayTemplateId })

        // L'édition de plage aboutit maintenant, en retard.
        resolveBlockEditTransaction()
        await waitFor(() => expect(screen.getByText('08:00 – 10:00')).toBeInTheDocument())

        const activeBlocks = (await db.timeBlocks.toArray()).filter((block) => !block.archived)
        expect(activeBlocks).toHaveLength(1)
        // La plage clonée par l'édition reste rattachée au modèle, toujours
        // sous le même id — donc toujours visible dans le panneau du modèle
        // sélectionné, qui n'a pas bougé non plus.
        expect(activeBlocks[0].dayTemplateId).toBe(dayTemplateId)
      })
    })

    describe('Correctifs de revue de code (2026-08-12, spec-6-1-corrections-findings-revue-4)', () => {
      it('signale une plage disparue au lieu de lever un TypeError maquillé', async () => {
        // `submitEditBlock` relit la ligne dans sa transaction. Si elle a
        // disparu entre le rendu et l'écriture (restauration de sauvegarde,
        // resetDatabase, second onglet), le `get` rend `undefined` : sans le
        // garde, `liveBlock.dayTemplateId` lève un TypeError, avalé par le
        // catch générique et affiché comme « Impossible de modifier ». Le
        // garde dit ce qui s'est réellement passé — et n'écrit aucun clone.
        const dayTemplateId = crypto.randomUUID()
        await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })
        const categoryId = crypto.randomUUID()
        await db.categories.add({ id: categoryId, name: 'Travail', color: '#BFDBFE' })
        const blockId = crypto.randomUUID()
        await db.timeBlocks.add({ id: blockId, dayTemplateId, categoryId, startTime: '09:00', endTime: '10:00' })

        render(<ConfigurationView />)
        fireEvent.click(await screen.findByRole('button', { name: 'Télétravail' }))
        await screen.findByText('09:00 – 10:00')

        fireEvent.click(screen.getByRole('button', { name: 'Modifier la plage 09:00 – 10:00' }))
        fireEvent.change(screen.getAllByLabelText('Début')[0], { target: { value: '08:00' } })

        // La ligne s'évapore juste avant la soumission.
        await db.timeBlocks.delete(blockId)
        fireEvent.submit(screen.getAllByLabelText('Catégorie')[0].closest('form'))

        expect(await screen.findByText("Cette plage horaire n'existe plus.")).toBeInTheDocument()
        expect(await db.timeBlocks.count()).toBe(0)
      })

      it('signale une journée type disparue au lieu de refermer le formulaire comme sur un succès', async () => {
        // `db.dayTemplates.update()` sur une ligne absente rend 0 sans rien
        // écrire : sans le garde, le renommage serait perdu en silence et le
        // formulaire se refermerait comme après une sauvegarde réussie.
        const dayTemplateId = crypto.randomUUID()
        await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })

        render(<ConfigurationView />)
        await screen.findByRole('button', { name: 'Télétravail' })
        fireEvent.click(screen.getByRole('button', { name: 'Modifier Télétravail' }))
        fireEvent.change(screen.getByLabelText('Nouveau nom de la journée type'), { target: { value: 'Bureau' } })

        await db.dayTemplates.delete(dayTemplateId)
        fireEvent.submit(screen.getByLabelText('Nouveau nom de la journée type').closest('form'))

        expect(await screen.findByText("Cette journée type n'existe plus.")).toBeInTheDocument()
        expect(await db.dayTemplates.count()).toBe(0)
      })

      it('ne renomme jamais une journée type archivée (son nom porte l’historique des jours écoulés)', async () => {
        // Une ligne archivée est le nom sous lequel les journées déjà écoulées
        // s'affichent encore. La renommer réécrirait cet historique — exactement
        // ce que le soft delete existe pour préserver.
        const dayTemplateId = crypto.randomUUID()
        await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })

        render(<ConfigurationView />)
        await screen.findByRole('button', { name: 'Télétravail' })
        fireEvent.click(screen.getByRole('button', { name: 'Modifier Télétravail' }))
        fireEvent.change(screen.getByLabelText('Nouveau nom de la journée type'), { target: { value: 'Bureau' } })

        // Supprimée (= archivée) depuis un second onglet pendant l'édition.
        await db.dayTemplates.update(dayTemplateId, { archived: true })
        fireEvent.submit(screen.getByLabelText('Nouveau nom de la journée type').closest('form'))

        expect(await screen.findByText("Cette journée type n'existe plus.")).toBeInTheDocument()
        expect(await db.dayTemplates.get(dayTemplateId)).toMatchObject({ name: 'Télétravail', archived: true })
      })

    })

    describe('Correctifs de revue de code (2026-08-11, spec-6-1-corrections-findings-revue-3)', () => {
      it('déplace le focus dans le champ de renommage à l’ouverture de l’édition d’un modèle', async () => {
        const dayTemplateId = crypto.randomUUID()
        await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })

        render(<ConfigurationView />)
        await screen.findByRole('button', { name: 'Télétravail' })

        fireEvent.click(screen.getByRole('button', { name: 'Modifier Télétravail' }))

        expect(screen.getByLabelText('Nouveau nom de la journée type')).toHaveFocus()
      })

      it('déplace le focus dans le champ « Début » à l’ouverture de l’édition d’une plage', async () => {
        const dayTemplateId = crypto.randomUUID()
        await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })
        const categoryId = crypto.randomUUID()
        await db.categories.add({ id: categoryId, name: 'Travail', color: '#BFDBFE' })
        const blockId = crypto.randomUUID()
        await db.timeBlocks.add({ id: blockId, dayTemplateId, categoryId, startTime: '09:00', endTime: '12:00' })

        render(<ConfigurationView />)
        fireEvent.click(await screen.findByRole('button', { name: 'Télétravail' }))
        await screen.findByText('09:00 – 12:00')

        fireEvent.click(screen.getByRole('button', { name: 'Modifier la plage 09:00 – 12:00' }))

        expect(screen.getAllByLabelText('Début')[0]).toHaveFocus()
      })

      it('restitue le focus au bouton « Modifier » du modèle quand le renommage est annulé', async () => {
        const dayTemplateId = crypto.randomUUID()
        await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })

        render(<ConfigurationView />)
        await screen.findByRole('button', { name: 'Télétravail' })

        fireEvent.click(screen.getByRole('button', { name: 'Modifier Télétravail' }))
        fireEvent.click(screen.getByRole('button', { name: 'Annuler' }))

        // Le bouton "Modifier" affiché maintenant est un NOUVEAU nœud DOM
        // (le ternaire affichage/formulaire démonte tout le fragment
        // d'affichage à l'ouverture puis le remonte à la fermeture) — une
        // référence capturée AVANT le clic sur "Modifier" serait déjà
        // détachée ici. On revérifie donc le bouton actuel via une nouvelle
        // requête, exactement ce que `templateEditTriggerRefs` (Map tenue à
        // jour par ref-callback) permet de retrouver côté production.
        await waitFor(() =>
          expect(screen.getByRole('button', { name: 'Modifier Télétravail' })).toHaveFocus(),
        )
      })

      it('restitue le focus au bouton « Modifier » de la plage quand son édition est annulée', async () => {
        const dayTemplateId = crypto.randomUUID()
        await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })
        const categoryId = crypto.randomUUID()
        await db.categories.add({ id: categoryId, name: 'Travail', color: '#BFDBFE' })
        const blockId = crypto.randomUUID()
        await db.timeBlocks.add({ id: blockId, dayTemplateId, categoryId, startTime: '09:00', endTime: '12:00' })

        render(<ConfigurationView />)
        fireEvent.click(await screen.findByRole('button', { name: 'Télétravail' }))
        await screen.findByText('09:00 – 12:00')

        fireEvent.click(screen.getByRole('button', { name: 'Modifier la plage 09:00 – 12:00' }))
        fireEvent.click(screen.getByRole('button', { name: 'Annuler' }))

        // Cf. le test de renommage ci-dessus : le bouton "Modifier" actuel
        // est un nouveau nœud, requêté à nouveau plutôt que via une
        // référence capturée avant l'ouverture.
        await waitFor(() =>
          expect(screen.getByRole('button', { name: 'Modifier la plage 09:00 – 12:00' })).toHaveFocus(),
        )
      })

      it('restitue le focus au bouton « Modifier » du modèle après un renommage réussi', async () => {
        const dayTemplateId = crypto.randomUUID()
        await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })

        render(<ConfigurationView />)
        await screen.findByRole('button', { name: 'Télétravail' })

        fireEvent.click(screen.getByRole('button', { name: 'Modifier Télétravail' }))
        fireEvent.change(screen.getByLabelText('Nouveau nom de la journée type'), { target: { value: 'Bureau' } })
        fireEvent.submit(screen.getByLabelText('Nouveau nom de la journée type').closest('form'))

        // Le renommage mutant la ligne en place, l'id survit à la soumission :
        // la Map (`templateEditTriggerRefs`) retrouve le bouton "Modifier" de
        // CE modèle, remonté avec son nouveau libellé — exactement comme après
        // un Annuler. Aucun repli sur le titre de section n'est nécessaire,
        // contrairement à l'archive+clone de l'essai précédent, qui démontait
        // définitivement le déclencheur.
        await waitFor(() => expect(screen.getByRole('button', { name: 'Modifier Bureau' })).toHaveFocus())
        expect(screen.getByText('Journées types')).not.toHaveFocus()
      })

      it('rejette une plage horaire dont le Début est postérieur à la Fin (ajout)', async () => {
        const dayTemplateId = crypto.randomUUID()
        await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })
        const categoryId = crypto.randomUUID()
        await db.categories.add({ id: categoryId, name: 'Travail', color: '#BFDBFE' })

        render(<ConfigurationView />)
        fireEvent.click(await screen.findByRole('button', { name: 'Télétravail' }))

        fireEvent.change(screen.getByLabelText('Début'), { target: { value: '14:00' } })
        fireEvent.change(screen.getByLabelText('Fin'), { target: { value: '09:00' } })
        fireEvent.change(screen.getByLabelText('Catégorie'), { target: { value: categoryId } })
        fireEvent.submit(screen.getByLabelText('Catégorie').closest('form'))

        expect(
          await screen.findByText("L'heure de début doit être antérieure à l'heure de fin."),
        ).toBeInTheDocument()
        const blocks = await db.timeBlocks.toArray()
        expect(blocks).toHaveLength(0)
      })

      it('rejette une plage horaire dont le Début est postérieur à la Fin (édition)', async () => {
        const dayTemplateId = crypto.randomUUID()
        await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })
        const categoryId = crypto.randomUUID()
        await db.categories.add({ id: categoryId, name: 'Travail', color: '#BFDBFE' })
        const blockId = crypto.randomUUID()
        await db.timeBlocks.add({ id: blockId, dayTemplateId, categoryId, startTime: '09:00', endTime: '12:00' })

        render(<ConfigurationView />)
        fireEvent.click(await screen.findByRole('button', { name: 'Télétravail' }))
        await screen.findByText('09:00 – 12:00')

        fireEvent.click(screen.getByRole('button', { name: 'Modifier la plage 09:00 – 12:00' }))
        fireEvent.change(screen.getAllByLabelText('Début')[0], { target: { value: '13:00' } })
        fireEvent.submit(screen.getAllByLabelText('Catégorie')[0].closest('form'))

        expect(
          await screen.findByText("L'heure de début doit être antérieure à l'heure de fin."),
        ).toBeInTheDocument()
        const block = await db.timeBlocks.get(blockId)
        expect(block).toMatchObject({ startTime: '09:00', endTime: '12:00' })
        const blocks = await db.timeBlocks.toArray()
        expect(blocks).toHaveLength(1)
      })

      it('autorise de changer uniquement la catégorie d’une plage historique traversant déjà minuit', async () => {
        // Trouvé en revue adversarielle : le court-circuit "rien de changé"
        // exige les 3 champs (heures + catégorie) inchangés, donc ne
        // s'applique pas ici (seule la catégorie change) — sans un garde
        // dédié aux heures, le nouveau rejet `Début > Fin` s'appliquerait à
        // tort à des heures que l'utilisateur n'a pas touchées.
        const dayTemplateId = crypto.randomUUID()
        await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })
        const categoryId = crypto.randomUUID()
        await db.categories.add({ id: categoryId, name: 'Travail', color: '#BFDBFE' })
        const newCategoryId = crypto.randomUUID()
        await db.categories.add({ id: newCategoryId, name: 'Perso', color: '#FBCFE8' })
        const blockId = crypto.randomUUID()
        // Plage traversant minuit, jamais créable via le formulaire depuis ce
        // correctif, mais légitimement présente en base (donnée historique ou
        // restaurée depuis une sauvegarde antérieure).
        await db.timeBlocks.add({ id: blockId, dayTemplateId, categoryId, startTime: '22:00', endTime: '01:00' })

        render(<ConfigurationView />)
        fireEvent.click(await screen.findByRole('button', { name: 'Télétravail' }))
        await screen.findByText('22:00 – 01:00')

        fireEvent.click(screen.getByRole('button', { name: 'Modifier la plage 22:00 – 01:00' }))
        fireEvent.change(screen.getAllByLabelText('Catégorie')[0], { target: { value: newCategoryId } })
        fireEvent.submit(screen.getAllByLabelText('Catégorie')[0].closest('form'))

        await waitFor(async () => {
          const activeBlocks = (await db.timeBlocks.toArray()).filter((block) => !block.archived)
          expect(activeBlocks).toHaveLength(1)
          expect(activeBlocks[0]).toMatchObject({
            startTime: '22:00',
            endTime: '01:00',
            categoryId: newCategoryId,
          })
        })
        expect(
          screen.queryByText("L'heure de début doit être antérieure à l'heure de fin."),
        ).not.toBeInTheDocument()
      })

      it('laisse le focus où l’utilisateur l’a mis quand une sauvegarde tardive aboutit', async () => {
        // Trouvé en revue adversarielle du temps de l'archive+clone : le suivi
        // de clone (spec -2) faisait passer `editingTemplateId` de non-null à
        // non-null, une transition que l'effet de focus ne distinguait pas
        // d'une vraie ouverture — volant le focus vers le champ de renommage
        // au moment où la sauvegarde tardive aboutissait, même si
        // l'utilisateur l'avait depuis déplacé sur "Annuler". Le renommage en
        // place supprime la cause à la racine : plus de bascule d'id, donc
        // plus de remount, donc rien qui puisse déplacer le focus. La
        // limitation résiduelle alors assumée (focus retombant sur <body>
        // parce que le nœud "Annuler" ciblé était détaché par le remount)
        // disparaît avec elle : le bouton garde réellement son focus.
        const dayTemplateId = crypto.randomUUID()
        await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })

        const realTransaction = db.transaction.bind(db)
        let resolveTransaction
        vi.spyOn(db, 'transaction').mockImplementationOnce(
          (...args) =>
            new Promise((resolve) => {
              resolveTransaction = () => resolve(realTransaction(...args))
            }),
        )

        render(<ConfigurationView />)
        await screen.findByRole('button', { name: 'Télétravail' })

        fireEvent.click(screen.getByRole('button', { name: 'Modifier Télétravail' }))
        const input = screen.getByLabelText('Nouveau nom de la journée type')
        fireEvent.change(input, { target: { value: 'Bureau' } })
        fireEvent.submit(input.closest('form'))

        // Retape (garde de génération) puis quitte volontairement le champ.
        fireEvent.change(input, { target: { value: 'Bureau 2' } })
        const cancelButton = screen.getByRole('button', { name: 'Annuler' })
        cancelButton.focus()
        expect(cancelButton).toHaveFocus()

        // La sauvegarde tardive aboutit enfin.
        resolveTransaction()
        await waitFor(async () => {
          const template = await db.dayTemplates.get(dayTemplateId)
          expect(template).toMatchObject({ id: dayTemplateId, name: 'Bureau' })
        })
        expect(screen.queryByLabelText('Nouveau nom de la journée type')).not.toHaveFocus()
        expect(cancelButton).toHaveFocus()
      })

      it('conserve le focus dans le champ quand l’utilisateur y tape encore au moment où une sauvegarde tardive aboutit', async () => {
        const dayTemplateId = crypto.randomUUID()
        await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })

        const realTransaction = db.transaction.bind(db)
        let resolveTransaction
        vi.spyOn(db, 'transaction').mockImplementationOnce(
          (...args) =>
            new Promise((resolve) => {
              resolveTransaction = () => resolve(realTransaction(...args))
            }),
        )

        render(<ConfigurationView />)
        await screen.findByRole('button', { name: 'Télétravail' })

        fireEvent.click(screen.getByRole('button', { name: 'Modifier Télétravail' }))
        const input = screen.getByLabelText('Nouveau nom de la journée type')
        input.focus()
        fireEvent.change(input, { target: { value: 'Bureau' } })
        fireEvent.submit(input.closest('form'))

        // Retape sans quitter le champ (garde de génération).
        fireEvent.change(input, { target: { value: 'Bureau 2' } })
        expect(input).toHaveFocus()

        resolveTransaction()
        await waitFor(async () => {
          const template = await db.dayTemplates.get(dayTemplateId)
          expect(template).toMatchObject({ id: dayTemplateId, name: 'Bureau' })
        })
        // Le MÊME nœud DOM (aucun remount : l'id de la ligne n'a pas bougé),
        // toujours focalisé, avec la saisie préservée.
        const currentInput = screen.getByLabelText('Nouveau nom de la journée type')
        expect(currentInput).toBe(input)
        expect(currentInput).toHaveFocus()
        expect(currentInput).toHaveValue('Bureau 2')
      })
    })
  })

  describe('Attacher/détacher une Routine à une Plage Horaire (Story 6.2)', () => {
    async function seedTemplateWithBlock() {
      const dayTemplateId = crypto.randomUUID()
      await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })
      const categoryId = crypto.randomUUID()
      await db.categories.add({ id: categoryId, name: 'Travail', color: '#BFDBFE' })
      const blockId = crypto.randomUUID()
      await db.timeBlocks.add({
        id: blockId,
        dayTemplateId,
        categoryId,
        startTime: '09:00',
        endTime: '10:00',
      })
      return { dayTemplateId, blockId }
    }

    async function seedRoutineTask(title = 'Prendre médicaments') {
      const id = crypto.randomUUID()
      await db.tasks.add({
        id,
        title,
        status: 'inbox',
        createdAt: new Date().toISOString(),
        categoryId: null,
        priority: null,
        checklist: [],
        plannedDayId: UNASSIGNED_PLANNED_DAY_ID,
        timeBlockId: null,
        isRoutine: true,
      })
      return id
    }

    it('ne propose que les tâches isRoutine dans le sélecteur d’attachement', async () => {
      await seedTemplateWithBlock()
      await seedRoutineTask('Prendre médicaments')
      await db.tasks.add({
        id: crypto.randomUUID(),
        title: 'Tâche normale',
        status: 'inbox',
        createdAt: new Date().toISOString(),
        categoryId: null,
        priority: null,
        checklist: [],
        plannedDayId: UNASSIGNED_PLANNED_DAY_ID,
        timeBlockId: null,
        isRoutine: false,
      })

      render(<ConfigurationView />)
      fireEvent.click(await screen.findByRole('button', { name: 'Télétravail' }))
      const blockRow = (await screen.findByText('09:00 – 10:00')).closest('.configuration-view__block')

      const select = within(blockRow).getByLabelText('Attacher une routine')
      const optionLabels = within(select).getAllByRole('option').map((option) => option.textContent)
      expect(optionLabels).toContain('Prendre médicaments')
      expect(optionLabels).not.toContain('Tâche normale')
    })

    it('attache une Routine à une Plage Horaire : l’association vit sur le modèle, pas sur une date', async () => {
      await seedTemplateWithBlock()
      const routineTaskId = await seedRoutineTask()

      render(<ConfigurationView />)
      fireEvent.click(await screen.findByRole('button', { name: 'Télétravail' }))
      const blockRow = (await screen.findByText('09:00 – 10:00')).closest('.configuration-view__block')

      fireEvent.change(within(blockRow).getByLabelText('Attacher une routine'), {
        target: { value: routineTaskId },
      })
      fireEvent.click(within(blockRow).getByRole('button', { name: 'Attacher' }))

      await waitFor(async () => {
        const templateRoutines = await db.templateRoutines.toArray()
        expect(templateRoutines).toHaveLength(1)
        expect(templateRoutines[0]).toMatchObject({ taskId: routineTaskId })
      })
      // Le nom apparaît aussi comme option du sélecteur d'attachement : on
      // cible spécifiquement l'entrée de la liste des routines attachées.
      expect(
        await within(blockRow).findByText('Prendre médicaments', { selector: '.configuration-view__routine-item span' }),
      ).toBeInTheDocument()
      // Aucune date impliquée : aucun PlannedDay créé par l'attachement.
      expect(await db.plannedDays.count()).toBe(0)
    })

    it("pin : attacher une Routine n'instancie PAS rétroactivement de clone pour une journée déjà planifiée avec ce modèle (AD-2, instanciation sur action explicite d'assignation uniquement)", async () => {
      const { dayTemplateId } = await seedTemplateWithBlock()
      const routineTaskId = await seedRoutineTask()
      await db.plannedDays.add({ id: crypto.randomUUID(), date: '2026-08-12', dayTemplateId })

      render(<ConfigurationView />)
      fireEvent.click(await screen.findByRole('button', { name: 'Télétravail' }))
      const blockRow = (await screen.findByText('09:00 – 10:00')).closest('.configuration-view__block')
      fireEvent.change(within(blockRow).getByLabelText('Attacher une routine'), {
        target: { value: routineTaskId },
      })
      fireEvent.click(within(blockRow).getByRole('button', { name: 'Attacher' }))

      await waitFor(async () => {
        expect(await db.templateRoutines.count()).toBe(1)
      })
      // Aucun clone n'apparaît sur la journée déjà planifiée : l'attachement
      // seul n'est pas une action d'assignation explicite.
      const clones = (await db.tasks.toArray()).filter((task) => task.sourceRoutineId === routineTaskId)
      expect(clones).toHaveLength(0)
    })

    it('affiche une erreur si on clique sur Attacher sans avoir choisi de routine', async () => {
      await seedTemplateWithBlock()

      render(<ConfigurationView />)
      fireEvent.click(await screen.findByRole('button', { name: 'Télétravail' }))
      const blockRow = (await screen.findByText('09:00 – 10:00')).closest('.configuration-view__block')

      fireEvent.click(within(blockRow).getByRole('button', { name: 'Attacher' }))

      expect(await screen.findByText(/choisissez une routine/i)).toBeInTheDocument()
      expect(await db.templateRoutines.count()).toBe(0)
    })

    it('détache une Routine sans toucher aux clones déjà instanciés dans des journées existantes', async () => {
      const { blockId } = await seedTemplateWithBlock()
      const routineTaskId = await seedRoutineTask()
      const templateRoutineId = crypto.randomUUID()
      await db.templateRoutines.add({ id: templateRoutineId, timeBlockId: blockId, taskId: routineTaskId })
      const plannedDayId = crypto.randomUUID()
      await db.plannedDays.add({ id: plannedDayId, date: '2026-08-12', dayTemplateId: crypto.randomUUID() })
      const cloneId = crypto.randomUUID()
      await db.tasks.add({
        id: cloneId,
        title: 'Prendre médicaments',
        status: 'inbox',
        createdAt: new Date().toISOString(),
        isRoutine: false,
        sourceRoutineId: routineTaskId,
        plannedDayId,
        timeBlockId: blockId,
        checklist: [],
      })

      render(<ConfigurationView />)
      fireEvent.click(await screen.findByRole('button', { name: 'Télétravail' }))
      const blockRow = (await screen.findByText('09:00 – 10:00')).closest('.configuration-view__block')

      fireEvent.click(await within(blockRow).findByRole('button', { name: /détacher la routine/i }))

      await waitFor(async () => {
        expect(await db.templateRoutines.count()).toBe(0)
      })
      // Le clone déjà instancié dans la journée existante reste inchangé.
      expect(await db.tasks.get(cloneId)).toMatchObject({ plannedDayId, timeBlockId: blockId })
    })

    it('affiche « Aucune routine attachée » quand la Plage n’a aucune Routine', async () => {
      await seedTemplateWithBlock()

      render(<ConfigurationView />)
      fireEvent.click(await screen.findByRole('button', { name: 'Télétravail' }))

      expect(await screen.findByText('Aucune routine attachée.')).toBeInTheDocument()
    })

    it('archiver la Plage (Story 6.1) ne purge pas ses attachements templateRoutines (aucun nettoyage requis, spec-6-2 Design Notes)', async () => {
      const { blockId } = await seedTemplateWithBlock()
      const routineTaskId = await seedRoutineTask()
      await db.templateRoutines.add({ id: crypto.randomUUID(), timeBlockId: blockId, taskId: routineTaskId })

      render(<ConfigurationView />)
      fireEvent.click(await screen.findByRole('button', { name: 'Télétravail' }))
      const blockRow = (await screen.findByText('09:00 – 10:00')).closest('.configuration-view__block')
      fireEvent.click(within(blockRow).getByRole('button', { name: 'Supprimer la plage 09:00 – 10:00' }))
      const dialog = document.querySelector('dialog[aria-label="Confirmation de suppression"]')
      await waitFor(() => expect(dialog.open).toBe(true))
      fireEvent.click(within(dialog).getByRole('button', { name: 'Supprimer' }))

      await waitFor(async () => {
        expect(await db.timeBlocks.get(blockId)).toMatchObject({ archived: true })
      })
      expect(await db.templateRoutines.count()).toBe(1)
    })

    it('rejette un attachement (taskId, timeBlockId) déjà existant, sans créer de doublon', async () => {
      const { blockId } = await seedTemplateWithBlock()
      const routineTaskId = await seedRoutineTask()
      await db.templateRoutines.add({ id: crypto.randomUUID(), timeBlockId: blockId, taskId: routineTaskId })

      render(<ConfigurationView />)
      fireEvent.click(await screen.findByRole('button', { name: 'Télétravail' }))
      const blockRow = (await screen.findByText('09:00 – 10:00')).closest('.configuration-view__block')

      fireEvent.change(within(blockRow).getByLabelText('Attacher une routine'), {
        target: { value: routineTaskId },
      })
      fireEvent.click(within(blockRow).getByRole('button', { name: 'Attacher' }))

      expect(await screen.findByText(/déjà attachée à cette plage/i)).toBeInTheDocument()
      expect(await db.templateRoutines.count()).toBe(1)
    })

    it('permet de rattacher la MÊME routine à une AUTRE Plage (le doublon n’est rejeté que sur la paire exacte)', async () => {
      const { dayTemplateId, blockId: blockIdA } = await seedTemplateWithBlock()
      const blockIdB = crypto.randomUUID()
      await db.timeBlocks.add({
        id: blockIdB,
        dayTemplateId,
        categoryId: null,
        startTime: '14:00',
        endTime: '15:00',
      })
      const routineTaskId = await seedRoutineTask()
      await db.templateRoutines.add({ id: crypto.randomUUID(), timeBlockId: blockIdA, taskId: routineTaskId })

      render(<ConfigurationView />)
      fireEvent.click(await screen.findByRole('button', { name: 'Télétravail' }))
      const blockRowB = (await screen.findByText('14:00 – 15:00')).closest('.configuration-view__block')

      fireEvent.change(within(blockRowB).getByLabelText('Attacher une routine'), {
        target: { value: routineTaskId },
      })
      fireEvent.click(within(blockRowB).getByRole('button', { name: 'Attacher' }))

      await waitFor(async () => {
        expect(await db.templateRoutines.count()).toBe(2)
      })
    })

    it("rejette l'attache si la tâche sélectionnée n'est plus une routine au moment de l'écriture (sélection périmée)", async () => {
      await seedTemplateWithBlock()
      const routineTaskId = await seedRoutineTask()

      render(<ConfigurationView />)
      fireEvent.click(await screen.findByRole('button', { name: 'Télétravail' }))
      const blockRow = (await screen.findByText('09:00 – 10:00')).closest('.configuration-view__block')
      fireEvent.change(within(blockRow).getByLabelText('Attacher une routine'), {
        target: { value: routineTaskId },
      })

      // La case « Routine » est retirée APRÈS le choix dans le sélecteur, mais
      // AVANT le clic sur Attacher : la re-vérification doit avoir lieu dans la
      // transaction d'écriture, pas seulement sur l'instantané de rendu.
      await db.tasks.update(routineTaskId, { isRoutine: false })
      fireEvent.click(within(blockRow).getByRole('button', { name: 'Attacher' }))

      expect(await screen.findByText(/n'est plus une routine/i)).toBeInTheDocument()
      expect(await db.templateRoutines.count()).toBe(0)
    })

    it('réinitialise la sélection et le message d’erreur de routine en changeant de modèle', async () => {
      await seedTemplateWithBlock()
      const otherDayTemplateId = crypto.randomUUID()
      await db.dayTemplates.add({ id: otherDayTemplateId, name: 'Week-end' })

      render(<ConfigurationView />)
      fireEvent.click(await screen.findByRole('button', { name: 'Télétravail' }))
      const blockRow = (await screen.findByText('09:00 – 10:00')).closest('.configuration-view__block')

      // Déclenche le message d'erreur "Choisissez une routine…".
      fireEvent.click(within(blockRow).getByRole('button', { name: 'Attacher' }))
      expect(await screen.findByText(/choisissez une routine/i)).toBeInTheDocument()

      fireEvent.click(screen.getByRole('button', { name: 'Week-end' }))

      expect(screen.queryByText(/choisissez une routine/i)).not.toBeInTheDocument()

      // Reviens sur Télétravail : le sélecteur de la Plage doit être revenu au
      // placeholder, pas être resté sur une sélection d'un tour précédent.
      fireEvent.click(screen.getByRole('button', { name: 'Télétravail' }))
      const blockRowAgain = (await screen.findByText('09:00 – 10:00')).closest('.configuration-view__block')
      expect(within(blockRowAgain).getByLabelText('Attacher une routine')).toHaveValue('')
    })

    it("un clone (sourceRoutineId défini) n'est jamais renvoyé au Dépôt par performArchiveDayTemplate", async () => {
      const dayTemplateId = crypto.randomUUID()
      await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })
      const plannedDayId = crypto.randomUUID()
      await db.plannedDays.add({ id: plannedDayId, date: '2026-08-01', dayTemplateId })
      const cloneId = crypto.randomUUID()
      await db.tasks.add({
        id: cloneId,
        title: 'Prendre médicaments',
        status: 'inbox',
        createdAt: new Date().toISOString(),
        isRoutine: false,
        sourceRoutineId: crypto.randomUUID(),
        plannedDayId,
        timeBlockId: null,
        checklist: [],
      })

      render(<ConfigurationView />)
      fireEvent.click(await screen.findByRole('button', { name: 'Télétravail' }))

      fireEvent.click(screen.getByRole('button', { name: 'Supprimer Télétravail' }))
      const dialog = document.querySelector('dialog[aria-label="Confirmation de suppression"]')
      await waitFor(() => expect(dialog.open).toBe(true))
      fireEvent.click(within(dialog).getByRole('button', { name: 'Supprimer' }))

      await waitFor(async () => {
        expect(await db.dayTemplates.get(dayTemplateId)).toMatchObject({ archived: true })
      })
      // Reste attaché au PlannedDay désormais archivé, à son emplacement
      // d'origine — jamais renvoyé au Dépôt comme le serait une tâche normale.
      expect(await db.tasks.get(cloneId)).toMatchObject({ plannedDayId, timeBlockId: null })
    })

    it("affiche « Tâche supprimée » avec un bouton Détacher fonctionnel pour un attachement orphelin", async () => {
      const { blockId } = await seedTemplateWithBlock()
      const orphanTemplateRoutineId = crypto.randomUUID()
      // Aucune tâche db.tasks ne correspond à ce taskId : simule une tâche
      // supprimée sans nettoyage en cascade de `templateRoutines` (Design
      // Notes spec-6-2).
      await db.templateRoutines.add({
        id: orphanTemplateRoutineId,
        timeBlockId: blockId,
        taskId: crypto.randomUUID(),
      })

      render(<ConfigurationView />)
      fireEvent.click(await screen.findByRole('button', { name: 'Télétravail' }))
      const blockRow = (await screen.findByText('09:00 – 10:00')).closest('.configuration-view__block')

      expect(await within(blockRow).findByText('Tâche supprimée')).toBeInTheDocument()
      // Le libellé accessible reprend le texte visible (« Tâche supprimée »),
      // pas une paraphrase, et reste suffixé par les horaires de la Plage.
      const detachButton = within(blockRow).getByRole('button', {
        name: 'Détacher la routine Tâche supprimée – 09:00 – 10:00',
      })

      fireEvent.click(detachButton)

      await waitFor(async () => {
        expect(await db.templateRoutines.get(orphanTemplateRoutineId)).toBeUndefined()
      })
    })

    it('pin : un clone de Routine est traité comme toute tâche par performArchiveTimeBlock (repli « Jour entier », Story 6.1 non modifiée)', async () => {
      // Test de pin (spec-6-2, revue round 2), pas un changement de code :
      // supprimer une Plage n'est pas un mécanisme de retour au Dépôt, c'est
      // le comportement « Jour entier » déjà établi par la Story 6.1 pour
      // TOUTE tâche — un clone n'y fait pas exception, ce n'est pas une
      // régression à corriger.
      const { blockId } = await seedTemplateWithBlock()
      const plannedDayId = crypto.randomUUID()
      await db.plannedDays.add({ id: plannedDayId, date: '2026-08-10', dayTemplateId: crypto.randomUUID() })
      const cloneId = crypto.randomUUID()
      await db.tasks.add({
        id: cloneId,
        title: 'Prendre médicaments',
        status: 'planned',
        createdAt: new Date().toISOString(),
        isRoutine: false,
        sourceRoutineId: crypto.randomUUID(),
        plannedDayId,
        timeBlockId: blockId,
        checklist: [],
      })

      render(<ConfigurationView />)
      fireEvent.click(await screen.findByRole('button', { name: 'Télétravail' }))
      await screen.findByText('09:00 – 10:00')

      fireEvent.click(screen.getByRole('button', { name: 'Supprimer la plage 09:00 – 10:00' }))
      const dialog = document.querySelector('dialog[aria-label="Confirmation de suppression"]')
      await waitFor(() => expect(dialog.open).toBe(true))
      fireEvent.click(within(dialog).getByRole('button', { name: 'Supprimer' }))

      await waitFor(async () => {
        expect(await db.timeBlocks.get(blockId)).toMatchObject({ archived: true })
      })
      // `timeBlockId` vidé, `plannedDayId` conservé : le clone devient « Jour
      // entier » sur le même jour, jamais renvoyé au Dépôt ni supprimé.
      expect(await db.tasks.get(cloneId)).toMatchObject({ plannedDayId, timeBlockId: null })
    })

    describe('Correctifs de revue de code (2026-08-13, round 4)', () => {
      async function seedSecondBlock(dayTemplateId) {
        const blockId = crypto.randomUUID()
        await db.timeBlocks.add({
          id: blockId,
          dayTemplateId,
          categoryId: null,
          startTime: '14:00',
          endTime: '15:00',
        })
        return blockId
      }

      it('affiche le message d’erreur de routine DANS la Plage concernée et nulle part ailleurs', async () => {
        const { dayTemplateId } = await seedTemplateWithBlock()
        await seedSecondBlock(dayTemplateId)

        render(<ConfigurationView />)
        fireEvent.click(await screen.findByRole('button', { name: 'Télétravail' }))
        const blockRowA = (await screen.findByText('09:00 – 10:00')).closest('.configuration-view__block')
        const blockRowB = (await screen.findByText('14:00 – 15:00')).closest('.configuration-view__block')

        // Attacher sans avoir choisi de routine, sur la Plage A uniquement.
        fireEvent.click(within(blockRowA).getByRole('button', { name: 'Attacher' }))

        expect(await within(blockRowA).findByText(/choisissez une routine/i)).toBeInTheDocument()
        expect(within(blockRowB).queryByText(/choisissez une routine/i)).not.toBeInTheDocument()
        // Une seule occurrence dans toute la vue : plus de bannière globale
        // rendue après la liste des Plages.
        expect(screen.getAllByText(/choisissez une routine/i)).toHaveLength(1)
      })

      it('déplace le message d’erreur vers la Plage où l’utilisateur agit ensuite', async () => {
        const { dayTemplateId } = await seedTemplateWithBlock()
        await seedSecondBlock(dayTemplateId)

        render(<ConfigurationView />)
        fireEvent.click(await screen.findByRole('button', { name: 'Télétravail' }))
        const blockRowA = (await screen.findByText('09:00 – 10:00')).closest('.configuration-view__block')
        const blockRowB = (await screen.findByText('14:00 – 15:00')).closest('.configuration-view__block')

        fireEvent.click(within(blockRowA).getByRole('button', { name: 'Attacher' }))
        await within(blockRowA).findByText(/choisissez une routine/i)

        fireEvent.click(within(blockRowB).getByRole('button', { name: 'Attacher' }))

        expect(await within(blockRowB).findByText(/choisissez une routine/i)).toBeInTheDocument()
        expect(within(blockRowA).queryByText(/choisissez une routine/i)).not.toBeInTheDocument()
      })

      it('donne des aria-label de « Détacher » distincts à deux Plages portant la MÊME Routine', async () => {
        const { dayTemplateId, blockId: blockIdA } = await seedTemplateWithBlock()
        const blockIdB = await seedSecondBlock(dayTemplateId)
        const routineTaskId = await seedRoutineTask('Prendre médicaments')
        await db.templateRoutines.add({ id: crypto.randomUUID(), timeBlockId: blockIdA, taskId: routineTaskId })
        await db.templateRoutines.add({ id: crypto.randomUUID(), timeBlockId: blockIdB, taskId: routineTaskId })

        render(<ConfigurationView />)
        fireEvent.click(await screen.findByRole('button', { name: 'Télétravail' }))

        expect(
          await screen.findByRole('button', {
            name: 'Détacher la routine Prendre médicaments – 09:00 – 10:00',
          }),
        ).toBeInTheDocument()
        expect(
          screen.getByRole('button', {
            name: 'Détacher la routine Prendre médicaments – 14:00 – 15:00',
          }),
        ).toBeInTheDocument()
      })

      it('un double clic sur « Attacher » n’écrit qu’une seule fois', async () => {
        const { blockId } = await seedTemplateWithBlock()
        const routineTaskId = await seedRoutineTask()

        render(<ConfigurationView />)
        fireEvent.click(await screen.findByRole('button', { name: 'Télétravail' }))
        const blockRow = (await screen.findByText('09:00 – 10:00')).closest('.configuration-view__block')
        fireEvent.change(within(blockRow).getByLabelText('Attacher une routine'), {
          target: { value: routineTaskId },
        })

        const attachButton = within(blockRow).getByRole('button', { name: 'Attacher' })
        fireEvent.click(attachButton)
        fireEvent.click(attachButton)

        await waitFor(async () => {
          expect(await db.templateRoutines.count()).toBe(1)
        })
        // Toujours un seul attachement après stabilisation…
        await new Promise((resolve) => setTimeout(resolve, 0))
        const templateRoutines = await db.templateRoutines.toArray()
        expect(templateRoutines).toHaveLength(1)
        expect(templateRoutines[0]).toMatchObject({ timeBlockId: blockId, taskId: routineTaskId })
        // …et AUCUN message d'erreur : le second clic a été court-circuité par
        // le verrou, il n'a pas atteint la transaction pour y être rejeté comme
        // doublon.
        expect(within(blockRow).queryByText(/déjà attachée/i)).not.toBeInTheDocument()
      })
    })

    describe('Correctifs de revue de code (2026-08-13, round 4b)', () => {
      it('les attachements de Routine SUIVENT l’édition des horaires de leur Plage (archive+clone de submitEditBlock)', async () => {
        const { dayTemplateId, blockId } = await seedTemplateWithBlock()
        const routineTaskId = await seedRoutineTask('Prendre médicaments')
        const templateRoutineId = crypto.randomUUID()
        await db.templateRoutines.add({ id: templateRoutineId, timeBlockId: blockId, taskId: routineTaskId })

        render(<ConfigurationView />)
        fireEvent.click(await screen.findByRole('button', { name: 'Télétravail' }))
        await screen.findByText('09:00 – 10:00')

        fireEvent.click(screen.getByRole('button', { name: 'Modifier la plage 09:00 – 10:00' }))
        fireEvent.change(screen.getAllByLabelText('Début')[0], { target: { value: '11:00' } })
        fireEvent.change(screen.getAllByLabelText('Fin')[0], { target: { value: '12:00' } })
        fireEvent.submit(screen.getAllByLabelText('Fin')[0].closest('form'))

        await waitFor(async () => {
          expect(await db.timeBlocks.get(blockId)).toMatchObject({ archived: true })
        })
        const newBlock = (await db.timeBlocks.toArray()).find((block) => !block.archived)
        // L'attachement pointe désormais la Plage ACTIVE, pas l'archivée : sans
        // ce repointage il ne serait plus jamais lu ni rendu, donc perdu sans
        // même un bouton « Détacher » pour le récupérer.
        expect(await db.templateRoutines.get(templateRoutineId)).toMatchObject({
          timeBlockId: newBlock.id,
          taskId: routineTaskId,
        })
        // Et la Routine reste visible dans la Plage éditée, côté UI.
        const editedRow = (await screen.findByText('11:00 – 12:00')).closest('.configuration-view__block')
        expect(
          await within(editedRow).findByText('Prendre médicaments', {
            selector: '.configuration-view__routine-item span',
          }),
        ).toBeInTheDocument()
        expect(dayTemplateId).toBeTruthy()
      })

      it('une Routine attachée continue d’instancier son clone après l’édition des horaires de sa Plage', async () => {
        const { dayTemplateId, blockId } = await seedTemplateWithBlock()
        const routineTaskId = await seedRoutineTask('Prendre médicaments')
        await db.templateRoutines.add({ id: crypto.randomUUID(), timeBlockId: blockId, taskId: routineTaskId })

        render(<ConfigurationView />)
        fireEvent.click(await screen.findByRole('button', { name: 'Télétravail' }))
        await screen.findByText('09:00 – 10:00')

        fireEvent.click(screen.getByRole('button', { name: 'Modifier la plage 09:00 – 10:00' }))
        fireEvent.change(screen.getAllByLabelText('Début')[0], { target: { value: '11:00' } })
        fireEvent.change(screen.getAllByLabelText('Fin')[0], { target: { value: '12:00' } })
        fireEvent.submit(screen.getAllByLabelText('Fin')[0].closest('form'))

        await waitFor(async () => {
          expect(await db.timeBlocks.get(blockId)).toMatchObject({ archived: true })
        })

        // Assignation du modèle à une date APRÈS l'édition : le clone doit
        // toujours être instancié, sur la Plage aux nouveaux horaires.
        const plannedDayId = crypto.randomUUID()
        await db.plannedDays.add({ id: plannedDayId, date: '2026-08-14', dayTemplateId })
        await instantiateRoutineClones(dayTemplateId, plannedDayId)

        const newBlock = (await db.timeBlocks.toArray()).find((block) => !block.archived)
        const clones = await db.tasks.where('plannedDayId').equals(plannedDayId).toArray()
        expect(clones).toHaveLength(1)
        expect(clones[0]).toMatchObject({
          sourceRoutineId: routineTaskId,
          timeBlockId: newBlock.id,
          isRoutine: false,
        })
      })

      // Met une attache en vol de façon contrôlée. L'écriture réelle est
      // exécutée immédiatement (donc les macrotâches IndexedDB sont déjà
      // consommées), puis la résolution rendue à `attachRoutine` est retenue
      // jusqu'à `release()` : celle-ci ne coûte plus que des microtâches, ce qui
      // rend le découpage verrou/rendu déterministe. Nécessaire parce que les
      // deux gardes inline ne sont évalués QUE sur un rendu où
      // `pendingRoutineActionIds` est déjà commité — ce que le test « double
      // clic » plus haut ne fait pas, ses deux clics survenant avant tout
      // re-rendu (il ne prouve donc que le verrou par ref d'`attachRoutine`).
      function holdAttachWrite() {
        const realTransaction = db.transaction.bind(db)
        let release
        const held = new Promise((resolve) => {
          release = resolve
        })
        vi.spyOn(db, 'transaction').mockImplementation(async (mode, ...rest) => {
          const isAttachTransaction = rest.includes(db.templateRoutines) && rest.includes(db.tasks)
          if (!isAttachTransaction) return realTransaction(mode, ...rest)
          const result = await realTransaction(mode, ...rest)
          await held
          return result
        })
        return () => release()
      }

      // Laisse filer les microtâches SANS laisser React commiter : son
      // ordonnanceur passe par une macrotâche (MessageChannel), et `act` n'est
      // pas déclenché ici — contrairement à `waitFor`.
      async function flushMicrotasks() {
        for (let i = 0; i < 20; i += 1) await Promise.resolve()
      }

      it('pendant une attache EN VOL, le <select> d’attache refuse de changer de valeur', async () => {
        const { blockId } = await seedTemplateWithBlock()
        const routineA = await seedRoutineTask('Prendre médicaments')
        const routineB = await seedRoutineTask('Arroser les plantes')
        const release = holdAttachWrite()

        render(<ConfigurationView />)
        fireEvent.click(await screen.findByRole('button', { name: 'Télétravail' }))
        const blockRow = (await screen.findByText('09:00 – 10:00')).closest('.configuration-view__block')
        const select = within(blockRow).getByLabelText('Attacher une routine')
        const attachButton = within(blockRow).getByRole('button', { name: 'Attacher' })

        fireEvent.change(select, { target: { value: routineA } })
        fireEvent.click(attachButton)

        // Le verrou scopé par id est commité : les deux contrôles l'annoncent,
        // donc les gardes inline sont bien dans le circuit.
        await waitFor(() => expect(attachButton).toHaveAttribute('aria-disabled', 'true'))
        expect(select).toHaveAttribute('aria-disabled', 'true')

        fireEvent.change(select, { target: { value: routineB } })
        expect(select).toHaveValue(routineA)

        release()
        await waitFor(async () => {
          expect(await db.templateRoutines.count()).toBe(1)
        })
        const templateRoutines = await db.templateRoutines.toArray()
        expect(templateRoutines[0]).toMatchObject({ timeBlockId: blockId, taskId: routineA })
      })

      it('un clic sur « Attacher » encore annoncé verrouillé n’écrit pas, même après libération du verrou par ref', async () => {
        // Fenêtre que le SEUL verrou par ref d'`attachRoutine` ne couvre pas :
        // entre la fin de l'écriture (le `finally` libère le ref) et le commit
        // React qui retire `aria-disabled`, le bouton est encore ANNONCÉ
        // verrouillé alors que le ref ne l'est plus. Sans le garde inline, un
        // clic dans cette fenêtre relance une attache avec la sélection périmée
        // — rejetée comme doublon, donc visible par son message d'erreur.
        await seedTemplateWithBlock()
        const routineA = await seedRoutineTask('Prendre médicaments')
        const release = holdAttachWrite()

        render(<ConfigurationView />)
        fireEvent.click(await screen.findByRole('button', { name: 'Télétravail' }))
        const blockRow = (await screen.findByText('09:00 – 10:00')).closest('.configuration-view__block')
        const select = within(blockRow).getByLabelText('Attacher une routine')
        const attachButton = within(blockRow).getByRole('button', { name: 'Attacher' })

        fireEvent.change(select, { target: { value: routineA } })
        fireEvent.click(attachButton)
        await waitFor(() => expect(attachButton).toHaveAttribute('aria-disabled', 'true'))

        release()
        await flushMicrotasks()

        // Mise en scène auto-vérifiée : la ligne est écrite (le verrou par ref
        // est donc libéré) mais le rendu annonce toujours le verrou. Si l'une de
        // ces deux assertions tombe, c'est le test qui est invalide, pas le code.
        expect(await db.templateRoutines.count()).toBe(1)
        expect(attachButton).toHaveAttribute('aria-disabled', 'true')

        // `dispatchEvent` brut, PAS `fireEvent.click` : ce dernier enveloppe le
        // clic dans `act()`, qui vide la file de rendu AVANT de dispatcher — le
        // gestionnaire appelé serait alors celui du rendu frais, et la fenêtre
        // que ce test vise n'existerait plus. Un clic réel d'utilisateur, lui,
        // n'attend pas React.
        attachButton.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))

        await waitFor(async () => {
          expect(await db.templateRoutines.count()).toBe(1)
        })
        // Aucune 2ᵈ attache n'a atteint la transaction : ni doublon rejeté, ni
        // aucun autre message d'erreur de routine dans cette Plage.
        expect(within(blockRow).queryByText(/déjà attachée/i)).not.toBeInTheDocument()
        expect(within(blockRow).queryByRole('alert')).not.toBeInTheDocument()
      })
    })
  })
})
