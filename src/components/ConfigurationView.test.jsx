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

    it('renomme une journée type existante (archive+clone, jamais de mutation en place)', async () => {
      const dayTemplateId = crypto.randomUUID()
      await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })

      render(<ConfigurationView />)
      await screen.findByRole('button', { name: 'Télétravail' })

      fireEvent.click(screen.getByRole('button', { name: 'Modifier Télétravail' }))
      const input = screen.getByLabelText('Nouveau nom de la journée type')
      fireEvent.change(input, { target: { value: 'Bureau' } })
      fireEvent.submit(input.closest('form'))

      // La ligne d'origine n'est jamais mutée : elle est archivée avec son
      // nom d'origine intact (TodayView/WeekView résolvent le nom EN DIRECT
      // via `dayTemplateId` — muter réécrirait l'affichage des journées déjà
      // écoulées qui la référencent encore).
      await waitFor(async () => {
        const original = await db.dayTemplates.get(dayTemplateId)
        expect(original).toMatchObject({ archived: true, name: 'Télétravail' })
      })
      const allTemplates = await db.dayTemplates.toArray()
      expect(allTemplates).toHaveLength(2)
      const renamed = allTemplates.find((template) => template.id !== dayTemplateId)
      expect(renamed).toMatchObject({ name: 'Bureau' })
      expect(renamed.archived).toBeFalsy()

      expect(await screen.findByRole('button', { name: 'Bureau' })).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Télétravail' })).not.toBeInTheDocument()
      expect(screen.queryByLabelText('Nouveau nom de la journée type')).not.toBeInTheDocument()
    })

    it('un renommage vers un nom inchangé n’écrit rien et referme le formulaire (no-op)', async () => {
      const dayTemplateId = crypto.randomUUID()
      await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })
      const addSpy = vi.spyOn(db.dayTemplates, 'add')

      render(<ConfigurationView />)
      await screen.findByRole('button', { name: 'Télétravail' })

      fireEvent.click(screen.getByRole('button', { name: 'Modifier Télétravail' }))
      fireEvent.submit(screen.getByLabelText('Nouveau nom de la journée type').closest('form'))

      await waitFor(() =>
        expect(screen.queryByLabelText('Nouveau nom de la journée type')).not.toBeInTheDocument(),
      )
      // Rien à archiver ni à cloner : aucune nouvelle ligne n'est créée.
      expect(addSpy).not.toHaveBeenCalled()
      const allTemplates = await db.dayTemplates.toArray()
      expect(allTemplates).toHaveLength(1)
      expect(allTemplates[0]).toMatchObject({ id: dayTemplateId, name: 'Télétravail' })
      expect(allTemplates[0].archived).toBeFalsy()
    })

    it('autorise un renommage vers un nom laissé libre par un renommage précédent (ligne archivée)', async () => {
      const teletravailId = crypto.randomUUID()
      const bureauId = crypto.randomUUID()
      await db.dayTemplates.bulkAdd([
        { id: teletravailId, name: 'Télétravail' },
        { id: bureauId, name: 'Bureau' },
      ])

      render(<ConfigurationView />)
      await screen.findByRole('button', { name: 'Télétravail' })

      // "Télétravail" est renommé, son nom se libère (la ligne est archivée,
      // pas supprimée — l'index Dexie unique qui l'aurait bloqué a été retiré
      // en v11, cf. db.js).
      fireEvent.click(screen.getByRole('button', { name: 'Modifier Télétravail' }))
      fireEvent.change(screen.getByLabelText('Nouveau nom de la journée type'), { target: { value: 'Autre nom' } })
      fireEvent.submit(screen.getByLabelText('Nouveau nom de la journée type').closest('form'))
      await waitFor(async () => {
        const original = await db.dayTemplates.get(teletravailId)
        expect(original).toMatchObject({ archived: true })
      })

      // "Bureau" peut maintenant reprendre le nom "Télétravail".
      fireEvent.click(screen.getByRole('button', { name: 'Modifier Bureau' }))
      fireEvent.change(screen.getByLabelText('Nouveau nom de la journée type'), { target: { value: 'Télétravail' } })
      fireEvent.submit(screen.getByLabelText('Nouveau nom de la journée type').closest('form'))

      await waitFor(async () => {
        const activeNames = (await db.dayTemplates.toArray())
          .filter((template) => !template.archived)
          .map((template) => template.name)
          .sort()
        expect(activeNames).toEqual(['Autre nom', 'Télétravail'])
      })
      expect(screen.queryByText('Une journée type porte déjà ce nom.')).not.toBeInTheDocument()
    })

    it('empêche deux soumissions quasi simultanées (renommage + création) de faire coexister deux modèles actifs de même nom', async () => {
      // Preuve de la re-vérification ATOMIQUE à l'intérieur de la transaction
      // (pas seulement la lecture rapide pré-transaction, qui lit un
      // instantané pouvant être périmé) : les deux soumissions sont déclenchées
      // dans le même tick, avant qu'aucun re-rendu ne puisse mettre à jour
      // `dayTemplates` pour l'une au vu de l'écriture de l'autre. Sans la
      // re-vérification dans la transaction, les deux passeraient leur
      // vérification pré-transaction (aucune ne voit encore "Cible" comme nom
      // actif) et les deux écriraient — c'est exactement le regression que
      // l'index Dexie unique retiré en v11 empêchait structurellement.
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
      const addSpy = vi.spyOn(db.dayTemplates, 'add')

      render(<ConfigurationView />)
      await screen.findByRole('button', { name: 'Modèle A' })

      fireEvent.click(screen.getByRole('button', { name: 'Modifier Modèle A' }))
      fireEvent.change(screen.getByLabelText('Nouveau nom de la journée type'), { target: { value: 'Modèle B' } })
      fireEvent.submit(screen.getByLabelText('Nouveau nom de la journée type').closest('form'))

      expect(await screen.findByText('Une journée type porte déjà ce nom.')).toBeInTheDocument()
      expect(addSpy).not.toHaveBeenCalled()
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
        // Le mock retarde la transaction ENTIÈRE (archive+clone) SANS la
        // remplacer : `resolveTransaction` déclenche la vraie transaction une
        // fois appelé, pour prouver que la garde ne fait que retarder la
        // fermeture de l'IHM, jamais l'écriture elle-même. On retarde l'ENTRÉE
        // de la transaction, pas un appel Dexie à l'intérieur (`add`/`update`)
        // : celui-ci ne serait invoqué qu'après l'opération précédente déjà en
        // vol, un délai que le test ne contrôle pas.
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
        // Archive+clone : la ligne A d'origine est archivée avec son nom
        // d'origine intact, pas mutée en "A renommé".
        await waitFor(async () => {
          const originalA = await db.dayTemplates.get(templateAId)
          expect(originalA).toMatchObject({ archived: true, name: 'Modèle A' })
        })
        const renamedA = (await db.dayTemplates.toArray()).find((template) => template.name === 'A renommé')
        expect(renamedA).toBeDefined()
        expect(renamedA.archived).toBeFalsy()

        // Le formulaire ouvert doit rester celui de B, avec sa valeur intacte —
        // pas refermé par la fin (tardive) de la sauvegarde de A. `editingTemplateId`
        // pointait déjà vers B avant que la transaction de A n'aboutisse : ni la
        // fermeture nominale ni le suivi de clone ne s'appliquent à B.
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
        // `db.dayTemplates.update` ne conviendrait plus ici : ce n'est plus le
        // 1er appel Dexie de `submitRenameTemplate` (désormais `add`), donc il
        // ne serait invoqué qu'après un aller-retour réel sur `add` que ce
        // test ne contrôle pas.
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
        // Archive+clone : la ligne d'origine est archivée avec son nom
        // d'origine intact ; le nom "Bureau" est porté par le clone.
        await waitFor(async () => {
          const original = await db.dayTemplates.get(dayTemplateId)
          expect(original).toMatchObject({ archived: true, name: 'Télétravail' })
        })
        const activeTemplate = (await db.dayTemplates.toArray()).find((template) => !template.archived)
        expect(activeTemplate).toMatchObject({ name: 'Bureau' })

        // Le formulaire doit rester ouvert avec la saisie la plus récente,
        // pas se refermer et effacer "Bureau 2" au seul motif que le champ
        // porte toujours (via le suivi de clone, `editingTemplateId` a basculé
        // vers le clone) sur une ligne active.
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
      it('un 2e renommage après une frappe tardive clone à partir du clone, sans ligne orpheline', async () => {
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

        // La 1ʳᵉ transaction aboutit : elle crée le 1er clone ("A renommé"),
        // archive A, et repointe la plage + la journée planifiée actives.
        // Le garde de génération garde le formulaire ouvert et le fait suivre
        // le clone (sinon la ligne archivée disparaîtrait de la liste filtrée
        // et démonterait le formulaire sous l'utilisateur).
        resolveTransaction()
        await waitFor(async () => {
          const originalA = await db.dayTemplates.get(templateAId)
          expect(originalA).toMatchObject({ archived: true, name: 'Modèle A' })
        })
        expect(screen.getByLabelText('Nouveau nom de la journée type')).toHaveValue('A renommé encore')

        // 2e envoi : soumis maintenant que le formulaire suit le clone actif.
        fireEvent.submit(screen.getByLabelText('Nouveau nom de la journée type').closest('form'))

        await waitFor(() =>
          expect(screen.queryByLabelText('Nouveau nom de la journée type')).not.toBeInTheDocument(),
        )

        const allTemplates = await db.dayTemplates.toArray()
        // Deux lignes archivées (le modèle A d'origine, puis le 1er clone
        // "A renommé", lui-même remplacé par le 2e envoi) + une seule ligne
        // active au final, plus le modèle B jamais touché.
        const activeTemplates = allTemplates.filter((template) => !template.archived)
        expect(activeTemplates.map((template) => template.name).sort()).toEqual(['A renommé encore', 'Modèle B'])
        const finalTemplateId = activeTemplates.find((template) => template.name === 'A renommé encore').id

        // Aucune ligne orpheline : la plage et la journée planifiée actives
        // pointent toutes deux vers le DERNIER clone, pas vers le 1er
        // (intermédiaire, désormais archivé lui aussi).
        const activeBlocks = (await db.timeBlocks.toArray()).filter((block) => !block.archived)
        expect(activeBlocks).toHaveLength(1)
        expect(activeBlocks[0].dayTemplateId).toBe(finalTemplateId)

        const activePlannedDays = (await db.plannedDays.toArray()).filter((day) => !day.archived)
        expect(activePlannedDays).toHaveLength(1)
        expect(activePlannedDays[0].dayTemplateId).toBe(finalTemplateId)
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

      it('une édition de plage en vol pendant le renommage de son modèle parent clone vers le NOUVEL id, pas l’ancien', async () => {
        // Preuve que le nouveau clone de plage lit `dayTemplateId` DEPUIS
        // L'INTÉRIEUR de sa transaction (`db.timeBlocks.get(blockId)`), pas
        // une valeur figée à l'appel (`selectedDayTemplateId` ou même
        // `currentBlock.dayTemplateId` calculé avant l'attente — les deux
        // seraient tout aussi périmés l'un que l'autre si le renommage du
        // modèle parent aboutit PENDANT que cette édition de plage est
        // elle-même en vol) : sans cette relecture, le clone de plage
        // resterait rattaché à l'ancien id, désormais archivé et invisible.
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
        // que la 1ʳᵉ) : elle s'exécute réellement, archive l'ancien id, et
        // repointe la plage encore active (dayTemplateId inchangé jusqu'ici)
        // vers le nouveau modèle.
        fireEvent.click(screen.getByRole('button', { name: 'Modifier Télétravail' }))
        fireEvent.change(screen.getByLabelText('Nouveau nom de la journée type'), { target: { value: 'Bureau' } })
        fireEvent.submit(screen.getByLabelText('Nouveau nom de la journée type').closest('form'))

        await waitFor(async () => {
          const originalTemplate = await db.dayTemplates.get(dayTemplateId)
          expect(originalTemplate).toMatchObject({ archived: true })
        })
        const renamedTemplate = (await db.dayTemplates.toArray()).find(
          (template) => !template.archived && template.name === 'Bureau',
        )
        expect(renamedTemplate).toBeDefined()
        // La plage encore active suit déjà le nouveau modèle, avant même que
        // l'édition de plage (toujours en vol) n'ait écrit quoi que ce soit.
        const blockBeforeEditResolves = await db.timeBlocks.get(blockId)
        expect(blockBeforeEditResolves.dayTemplateId).toBe(renamedTemplate.id)

        // L'édition de plage aboutit maintenant, en retard.
        resolveBlockEditTransaction()
        await waitFor(() => expect(screen.getByText('08:00 – 10:00')).toBeInTheDocument())

        const activeBlocks = (await db.timeBlocks.toArray()).filter((block) => !block.archived)
        expect(activeBlocks).toHaveLength(1)
        // Le clone créé par l'édition de plage doit pointer vers le NOUVEAU
        // modèle (celui vu au moment où sa transaction s'exécute), pas vers
        // l'ancien id (archivé, invisible) capturé au moment de l'appel.
        expect(activeBlocks[0].dayTemplateId).toBe(renamedTemplate.id)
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

      it('replie le focus sur le titre de section après un renommage réussi (le bouton « Modifier » d’origine est démonté)', async () => {
        const dayTemplateId = crypto.randomUUID()
        await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })

        render(<ConfigurationView />)
        await screen.findByRole('button', { name: 'Télétravail' })

        fireEvent.click(screen.getByRole('button', { name: 'Modifier Télétravail' }))
        fireEvent.change(screen.getByLabelText('Nouveau nom de la journée type'), { target: { value: 'Bureau' } })
        fireEvent.submit(screen.getByLabelText('Nouveau nom de la journée type').closest('form'))

        // Archive+clone (spec-6-1-corrections-findings-revue-2.md) : le
        // renommage aboutit TOUJOURS sous un nouvel id, jamais en mutant la
        // ligne d'origine — le bouton "Modifier Télétravail" capturé plus
        // haut est donc irrémédiablement démonté au succès, jamais retrouvé
        // dans la Map, d'où le repli systématique sur le titre de section
        // (contrairement à un simple Annuler, cf. les tests ci-dessus).
        await waitFor(() => expect(screen.getByText('Journées types')).toHaveFocus())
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

      it('ne vole pas le focus vers le champ quand l’utilisateur a déjà quitté le formulaire avant qu’une sauvegarde tardive n’aboutisse', async () => {
        // Trouvé en revue adversarielle : le suivi de clone (spec -2) fait
        // passer `editingTemplateId` de non-null à non-null, une transition
        // que l'effet de focus ne distinguait pas d'une vraie ouverture —
        // volant le focus de l'utilisateur vers le champ de renommage au
        // moment où sa sauvegarde tardive aboutit enfin, même s'il avait
        // depuis déplacé son focus sur "Annuler". Le focus finit par retomber
        // sur <body> une fois le <li> remonté sous le nouvel id (le nœud
        // "Annuler" que l'utilisateur avait ciblé est alors détaché) — une
        // limitation résiduelle du même ordre que "Zombie Focus Fallback is
        // Fragile" (deferred-work.md), mais le bug précis testé ici — le vol
        // de focus VERS le champ — ne doit plus se produire.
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

        // La sauvegarde tardive aboutit enfin : le formulaire suit le clone.
        resolveTransaction()
        await waitFor(async () => {
          const original = await db.dayTemplates.get(dayTemplateId)
          expect(original).toMatchObject({ archived: true })
        })
        expect(screen.queryByLabelText('Nouveau nom de la journée type')).not.toHaveFocus()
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
          const original = await db.dayTemplates.get(dayTemplateId)
          expect(original).toMatchObject({ archived: true })
        })
        // Nouveau nœud DOM (le <li> a été remonté sous le nouvel id), mais
        // toujours le champ de renommage, avec la saisie préservée.
        const currentInput = screen.getByLabelText('Nouveau nom de la journée type')
        expect(currentInput).toHaveFocus()
        expect(currentInput).toHaveValue('Bureau 2')
      })
    })
  })
})
