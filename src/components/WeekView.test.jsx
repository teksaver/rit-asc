import { describe, it, expect, beforeAll, beforeEach, afterEach, vi } from 'vitest'
import { render, screen, fireEvent, waitFor, within, act } from '@testing-library/react'
import { WeekView } from './WeekView'
import { db, UNASSIGNED_PLANNED_DAY_ID } from '../db'

beforeAll(() => {
  window.HTMLElement.prototype.setPointerCapture = () => {}
  window.HTMLElement.prototype.releasePointerCapture = () => {}
  window.HTMLElement.prototype.hasPointerCapture = () => true
  // jsdom doesn't implement elementFromPoint at all (throws "not a function"); the
  // drag & drop hit-testing needs a stub, overridden per test for drop scenarios.
  document.elementFromPoint = () => null
})

async function seedInboxTask(title) {
  const taskId = crypto.randomUUID()
  await db.tasks.add({
    id: taskId,
    title,
    status: 'inbox',
    createdAt: new Date().toISOString(),
    category: null,
    priority: null,
    categoryId: null,
    plannedDayId: UNASSIGNED_PLANNED_DAY_ID,
    timeBlockId: null,
    checklist: [],
  })
  return taskId
}

// Semaine de référence : mercredi 2026-07-08 → semaine du lundi 2026-07-06 au
// dimanche 2026-07-12.
async function seedPlannedDay({ date, templateName, block, taskTitle, categoryName }) {
  const dayTemplateId = crypto.randomUUID()
  await db.dayTemplates.add({ id: dayTemplateId, name: templateName })
  let categoryId
  if (categoryName) {
    categoryId = crypto.randomUUID()
    await db.categories.add({ id: categoryId, name: categoryName, color: '#BFDBFE' })
  }
  let timeBlockId
  if (block) {
    timeBlockId = crypto.randomUUID()
    await db.timeBlocks.add({
      id: timeBlockId,
      dayTemplateId,
      categoryId,
      startTime: block.startTime,
      endTime: block.endTime,
    })
  }
  const plannedDayId = crypto.randomUUID()
  await db.plannedDays.add({ id: plannedDayId, date, dayTemplateId })
  if (taskTitle) {
    await db.tasks.add({
      id: crypto.randomUUID(),
      title: taskTitle,
      status: 'planned',
      createdAt: new Date().toISOString(),
      plannedDayId,
      timeBlockId,
    })
  }
  return { dayTemplateId, plannedDayId, timeBlockId, categoryId }
}

describe('WeekView', () => {
  beforeEach(async () => {
    vi.setSystemTime(new Date('2026-07-08T10:00:00'))
    await db.tasks.clear()
    await db.categories.clear()
    await db.dayTemplates.clear()
    await db.timeBlocks.clear()
    await db.plannedDays.clear()
    await db.templateRoutines.clear()
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
    document.elementFromPoint = () => null
  })

  it('affiche les 7 jours du lundi au dimanche de la semaine courante', async () => {
    render(<WeekView />)

    expect(await screen.findByText('Lundi 06/07')).toBeInTheDocument()
    expect(screen.getByText('Mercredi 08/07')).toBeInTheDocument()
    expect(screen.getByText('Dimanche 12/07')).toBeInTheDocument()
  })

  it("affiche les bornes de la semaine dans l'en-tête", async () => {
    render(<WeekView />)

    expect(await screen.findByRole('heading', { name: 'Semaine du 06/07 au 12/07' })).toBeInTheDocument()
  })

  it('gère élégamment une semaine sans aucune journée planifiée', async () => {
    render(<WeekView />)

    expect(await screen.findByText(/aucune journée.*planifiée cette semaine/i)).toBeInTheDocument()
  })

  it('affiche la synthèse d’une journée planifiée (modèle, plage, catégorie, tâche)', async () => {
    await seedPlannedDay({
      date: '2026-07-08',
      templateName: 'Télétravail',
      block: { startTime: '10:00', endTime: '11:00' },
      categoryName: 'Deep Work',
      taskTitle: 'Rédiger le rapport',
    })

    render(<WeekView />)

    // La tâche provient d'une useLiveQuery distincte qui résout après le modèle :
    // on l'attend explicitement pour éviter toute course.
    expect(await screen.findByText('Rédiger le rapport')).toBeInTheDocument()
    expect(screen.getByText('Télétravail', { selector: '.week-view__day-template' })).toBeInTheDocument()
    expect(screen.getByText(/10:00.*11:00/)).toBeInTheDocument()
    expect(screen.getByText('Deep Work')).toBeInTheDocument()
  })

  it('n’inclut que les journées de la semaine courante (borne Dexie between)', async () => {
    await seedPlannedDay({ date: '2026-07-08', templateName: 'DansLaSemaine' })
    await seedPlannedDay({ date: '2026-07-20', templateName: 'SemaineSuivante' })

    render(<WeekView />)

    expect(
      await screen.findByText('DansLaSemaine', { selector: '.week-view__day-template' }),
    ).toBeInTheDocument()
    expect(
      screen.queryByText('SemaineSuivante', { selector: '.week-view__day-template' }),
    ).not.toBeInTheDocument()
  })

  it('déclenche l’impression système au clic sur « Exporter »', async () => {
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {})
    render(<WeekView />)

    const exportButton = await screen.findByRole('button', { name: /exporter/i })
    await waitFor(() => expect(exportButton).not.toBeDisabled())
    fireEvent.click(exportButton)

    expect(printSpy).toHaveBeenCalledTimes(1)
  })

  it('désactive le bouton « Exporter » tant que la semaine charge', async () => {
    render(<WeekView />)

    expect(screen.getByRole('button', { name: /exporter/i })).toBeDisabled()

    await waitFor(() => expect(screen.getByRole('button', { name: /exporter/i })).not.toBeDisabled())
  })

  it('affiche les tâches planifiées sans plage horaire au lieu de les masquer', async () => {
    const { plannedDayId } = await seedPlannedDay({
      date: '2026-07-08',
      templateName: 'Télétravail',
      block: { startTime: '10:00', endTime: '11:00' },
    })
    await db.tasks.add({
      id: crypto.randomUUID(),
      title: 'Tâche sans bloc',
      status: 'planned',
      createdAt: new Date().toISOString(),
      plannedDayId,
      timeBlockId: null,
    })

    render(<WeekView />)

    expect(await screen.findByText('Tâche sans bloc')).toBeInTheDocument()
    expect(screen.getByText('Tâches sans plage horaire')).toBeInTheDocument()
  })

  it('traite une tâche dont la plage horaire appartient à un autre modèle comme sans plage', async () => {
    const { timeBlockId: foreignBlockId } = await seedPlannedDay({
      date: '2026-07-07',
      templateName: 'Modèle du mardi',
      block: { startTime: '08:00', endTime: '09:00' },
    })
    const { plannedDayId } = await seedPlannedDay({
      date: '2026-07-08',
      templateName: 'Modèle du mercredi',
      block: { startTime: '10:00', endTime: '11:00' },
    })
    await db.tasks.add({
      id: crypto.randomUUID(),
      title: 'Tâche mal aiguillée',
      status: 'planned',
      createdAt: new Date().toISOString(),
      plannedDayId,
      timeBlockId: foreignBlockId,
    })

    render(<WeekView />)

    const taskEl = await screen.findByText('Tâche mal aiguillée')
    const wednesdayCell = taskEl.closest('li.week-view__day')
    expect(within(wednesdayCell).getByText('Tâches sans plage horaire')).toBeInTheDocument()
  })

  it('rattache chaque tâche à sa journée dans la grille', async () => {
    await seedPlannedDay({
      date: '2026-07-06',
      templateName: 'Lundi type',
      block: { startTime: '09:00', endTime: '10:00' },
      taskTitle: 'Tâche du lundi',
    })

    render(<WeekView />)

    // Attendre le rendu asynchrone de la tâche avant de vérifier son rattachement.
    const taskEl = await screen.findByText('Tâche du lundi')
    const mondayCell = taskEl.closest('li.week-view__day')
    expect(within(mondayCell).getByText('Lundi 06/07')).toBeInTheDocument()
  })

  describe('Navigation temporelle (Story 5.1)', () => {
    it('désactive « Semaine précédente » et « Aujourd\'hui » sur la semaine courante', async () => {
      render(<WeekView />)

      const previousButton = await screen.findByRole('button', { name: /semaine précédente/i })
      const nextButton = screen.getByRole('button', { name: 'Semaine suivante' })
      const todayButton = screen.getByRole('button', { name: /aujourd'hui/i })

      expect(previousButton).toBeDisabled()
      expect(nextButton).not.toBeDisabled()
      expect(todayButton).toBeDisabled()
    })

    it('calcule la semaine suivante à l’affichage sans écrire en base (AD-2)', async () => {
      render(<WeekView />)
      await screen.findByRole('heading', { name: 'Semaine du 06/07 au 12/07' })
      const countBefore = await db.plannedDays.count()

      fireEvent.click(screen.getByRole('button', { name: 'Semaine suivante' }))

      expect(
        await screen.findByRole('heading', { name: 'Semaine du 13/07 au 19/07' }),
      ).toBeInTheDocument()
      expect(screen.getByRole('button', { name: /semaine précédente/i })).not.toBeDisabled()
      expect(await db.plannedDays.count()).toBe(countBefore)
      // Un jour sans PlannedDay reste vide : aucune génération automatique.
      expect(await screen.findByText(/aucune journée.*planifiée cette semaine/i)).toBeInTheDocument()
    })

    it('bloque la navigation au-delà de S+4', async () => {
      render(<WeekView />)
      await screen.findByRole('heading', { name: 'Semaine du 06/07 au 12/07' })
      const nextButton = screen.getByRole('button', { name: 'Semaine suivante' })

      fireEvent.click(nextButton)
      fireEvent.click(nextButton)
      fireEvent.click(nextButton)
      fireEvent.click(nextButton)

      expect(
        await screen.findByRole('heading', { name: 'Semaine du 03/08 au 09/08' }),
      ).toBeInTheDocument()
      expect(nextButton).toBeDisabled()

      fireEvent.click(nextButton)
      expect(screen.getByRole('heading', { name: 'Semaine du 03/08 au 09/08' })).toBeInTheDocument()
    })

    it('empêche de remonter avant la semaine courante même en cliquant après désactivation', async () => {
      render(<WeekView />)
      const previousButton = await screen.findByRole('button', { name: /semaine précédente/i })

      fireEvent.click(previousButton)

      expect(screen.getByRole('heading', { name: 'Semaine du 06/07 au 12/07' })).toBeInTheDocument()
    })

    it('un clic sur « Aujourd\'hui » déjà désactivé n\'a aucun effet, y compris sur la navigation suivante', async () => {
      render(<WeekView />)
      const todayButton = await screen.findByRole('button', { name: /aujourd'hui/i })
      const nextButton = screen.getByRole('button', { name: 'Semaine suivante' })

      // Sur la semaine courante, le bouton est désactivé : un clic direct (jsdom
      // ne bloque pas nativement les boutons disabled comme un vrai navigateur)
      // ne doit ni changer la semaine affichée ni laisser un état résiduel qui
      // perturberait la navigation suivante.
      fireEvent.click(todayButton)
      expect(screen.getByRole('heading', { name: 'Semaine du 06/07 au 12/07' })).toBeInTheDocument()

      nextButton.focus()
      fireEvent.click(nextButton)

      expect(
        await screen.findByRole('heading', { name: 'Semaine du 13/07 au 19/07' }),
      ).toBeInTheDocument()
      // Le focus doit rester sur « Semaine suivante » (encore actif), pas être
      // rapatrié sur l'en-tête à cause d'un état de désactivation resté « collé ».
      expect(nextButton).toHaveFocus()
    })

    it('revient à la semaine courante via le bouton « Aujourd\'hui »', async () => {
      render(<WeekView />)
      await screen.findByRole('heading', { name: 'Semaine du 06/07 au 12/07' })

      fireEvent.click(screen.getByRole('button', { name: 'Semaine suivante' }))
      await screen.findByRole('heading', { name: 'Semaine du 13/07 au 19/07' })

      fireEvent.click(screen.getByRole('button', { name: /aujourd'hui/i }))

      expect(
        await screen.findByRole('heading', { name: 'Semaine du 06/07 au 12/07' }),
      ).toBeInTheDocument()
      expect(screen.getByRole('button', { name: /semaine précédente/i })).toBeDisabled()
    })

    it('imprime la semaine actuellement affichée après navigation', async () => {
      const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {})
      render(<WeekView />)

      const exportButton = await screen.findByRole('button', { name: /exporter/i })
      await waitFor(() => expect(exportButton).not.toBeDisabled())

      fireEvent.click(screen.getByRole('button', { name: 'Semaine suivante' }))
      expect(
        await screen.findByRole('heading', { name: 'Semaine du 13/07 au 19/07' }),
      ).toBeInTheDocument()

      fireEvent.click(exportButton)

      expect(printSpy).toHaveBeenCalledTimes(1)
      expect(screen.getByRole('heading', { name: 'Semaine du 13/07 au 19/07' })).toBeInTheDocument()
    })

    it('déplace le focus sur l\'en-tête quand « Aujourd\'hui » devient désactivé', async () => {
      render(<WeekView />)
      await screen.findByRole('heading', { name: 'Semaine du 06/07 au 12/07' })

      fireEvent.click(screen.getByRole('button', { name: 'Semaine suivante' }))
      const todayButton = await screen.findByRole('button', { name: /aujourd'hui/i })
      todayButton.focus()

      fireEvent.click(todayButton)

      const heading = await screen.findByRole('heading', { name: 'Semaine du 06/07 au 12/07' })
      expect(heading).toHaveFocus()
    })

    it('déplace le focus sur l\'en-tête quand « Semaine précédente » redevient désactivé', async () => {
      render(<WeekView />)
      await screen.findByRole('heading', { name: 'Semaine du 06/07 au 12/07' })

      fireEvent.click(screen.getByRole('button', { name: 'Semaine suivante' }))
      const previousButton = await screen.findByRole('button', { name: /semaine précédente/i })
      previousButton.focus()

      fireEvent.click(previousButton)

      const heading = await screen.findByRole('heading', { name: 'Semaine du 06/07 au 12/07' })
      expect(heading).toHaveFocus()
      expect(previousButton).toBeDisabled()
    })

    it('déplace le focus sur l\'en-tête quand « Semaine suivante » atteint S+4', async () => {
      render(<WeekView />)
      await screen.findByRole('heading', { name: 'Semaine du 06/07 au 12/07' })
      const nextButton = screen.getByRole('button', { name: 'Semaine suivante' })
      nextButton.focus()

      fireEvent.click(nextButton)
      fireEvent.click(nextButton)
      fireEvent.click(nextButton)
      fireEvent.click(nextButton)

      const heading = await screen.findByRole('heading', { name: 'Semaine du 03/08 au 09/08' })
      expect(heading).toHaveFocus()
      expect(nextButton).toBeDisabled()
    })

    it('actualise la borne « aujourd\'hui » au passage de minuit (poste laissé ouvert)', async () => {
      vi.useFakeTimers()
      vi.setSystemTime(new Date('2026-07-12T23:59:58'))

      render(<WeekView />)
      await vi.waitFor(() =>
        expect(screen.getByRole('heading', { name: 'Semaine du 06/07 au 12/07' })).toBeInTheDocument(),
      )
      expect(screen.getByRole('button', { name: /semaine précédente/i })).toBeDisabled()

      // Minuit passe : la semaine du 06/07 au 12/07 devient une semaine passée
      // (invariant amnésie bienveillante), « Semaine précédente » doit donc
      // rester joignable via le bouton « Aujourd'hui » de la nouvelle semaine.
      await vi.advanceTimersByTimeAsync(10_000)

      await vi.waitFor(() =>
        expect(screen.getByRole('button', { name: /semaine précédente/i })).not.toBeDisabled(),
      )

      vi.useRealTimers()
    })
  })

  describe('Dépôt et Drag & Drop (Story 5.2)', () => {
    it('affiche le Dépôt avec les tâches non affectées, sans dialogue bloquant', async () => {
      await seedInboxTask('Préparer le rapport')

      render(<WeekView />)

      expect(await screen.findByText('Préparer le rapport')).toBeInTheDocument()
      const dialog = document.querySelector('dialog')
      expect(dialog.open).toBe(false)
    })

    it("gère élégamment un Dépôt vide", async () => {
      render(<WeekView />)

      expect(await screen.findByText(/dépôt est vide|aucune tâche à affecter/i)).toBeInTheDocument()
    })

    it('permet d’affecter une tâche du Dépôt à une plage horaire via le sélecteur accessible', async () => {
      const { plannedDayId, timeBlockId } = await seedPlannedDay({
        date: '2026-07-06',
        templateName: 'Lundi type',
        block: { startTime: '09:00', endTime: '10:00' },
      })
      const taskId = await seedInboxTask('Préparer le rapport')

      render(<WeekView />)

      const taskRow = (await screen.findByText('Préparer le rapport')).closest('.task-card')
      fireEvent.change(within(taskRow).getByLabelText('Affecter à'), {
        target: { value: `${plannedDayId}::${timeBlockId}` },
      })

      await waitFor(async () => {
        const task = await db.tasks.get(taskId)
        expect(task).toMatchObject({ plannedDayId, timeBlockId })
      })
      const blockRow = (
        await screen.findByText(/09:00.*10:00/, { selector: '.week-view__block-time' })
      ).closest('[data-time-block]')
      expect(await within(blockRow).findByText('Préparer le rapport')).toBeInTheDocument()
    })

    it('permet d’affecter une tâche du Dépôt à une plage horaire via glisser-déposer', async () => {
      const { plannedDayId, timeBlockId } = await seedPlannedDay({
        date: '2026-07-06',
        templateName: 'Lundi type',
        block: { startTime: '09:00', endTime: '10:00' },
      })
      const taskId = await seedInboxTask('Préparer le rapport')

      render(<WeekView />)

      const blockRow = (
        await screen.findByText(/09:00.*10:00/, { selector: '.week-view__block-time' })
      ).closest('[data-time-block]')
      document.elementFromPoint = () => blockRow

      const taskCard = (await screen.findByText('Préparer le rapport')).closest('.task-card')
      fireEvent.pointerDown(taskCard, { clientX: 0, clientY: 0, pointerId: 1, isPrimary: true })
      fireEvent.pointerMove(taskCard, { clientX: 5, clientY: 120, pointerId: 1, isPrimary: true })
      expect(blockRow.className).toContain('week-view__block--drag-over')

      fireEvent.pointerUp(taskCard, { clientX: 5, clientY: 120, pointerId: 1, isPrimary: true })

      await waitFor(async () => {
        const task = await db.tasks.get(taskId)
        expect(task).toMatchObject({ plannedDayId, timeBlockId })
      })
      expect(blockRow.className).not.toContain('week-view__block--drag-over')
      expect(await within(blockRow).findByText('Préparer le rapport')).toBeInTheDocument()
    })

    it('permet d’affecter une tâche du Dépôt directement à un jour sans viser une plage précise', async () => {
      const { plannedDayId } = await seedPlannedDay({
        date: '2026-07-06',
        templateName: 'Jour libre',
      })
      const taskId = await seedInboxTask('Faire une pause')

      render(<WeekView />)

      const dayRow = (await screen.findByText('Lundi 06/07')).closest('[data-time-block]')
      document.elementFromPoint = () => dayRow

      const taskCard = (await screen.findByText('Faire une pause')).closest('.task-card')
      fireEvent.pointerDown(taskCard, { clientX: 0, clientY: 0, pointerId: 1, isPrimary: true })
      fireEvent.pointerMove(taskCard, { clientX: 5, clientY: 120, pointerId: 1, isPrimary: true })
      fireEvent.pointerUp(taskCard, { clientX: 5, clientY: 120, pointerId: 1, isPrimary: true })

      await waitFor(async () => {
        const task = await db.tasks.get(taskId)
        expect(task).toMatchObject({ plannedDayId, timeBlockId: null })
      })
      expect(await within(dayRow).findByText('Tâches sans plage horaire')).toBeInTheDocument()
    })

    it('ouvre et ferme le tiroir Dépôt mobile via le bouton flottant', async () => {
      await seedInboxTask('Préparer le rapport')

      render(<WeekView />)
      await screen.findByText('Préparer le rapport')

      const dialog = document.querySelector('dialog')
      expect(dialog.open).toBe(false)

      fireEvent.click(screen.getByRole('button', { name: /ouvrir le dépôt/i }))
      expect(dialog.open).toBe(true)

      fireEvent.click(within(dialog).getByRole('button', { name: /fermer le dépôt/i }))
      expect(dialog.open).toBe(false)
    })

    it('propose une option "jour entier" dans le sélecteur accessible pour un jour sans plage horaire', async () => {
      const { plannedDayId } = await seedPlannedDay({ date: '2026-07-06', templateName: 'Jour libre' })
      const taskId = await seedInboxTask('Faire une pause')

      render(<WeekView />)

      const taskRow = (await screen.findByText('Faire une pause')).closest('.task-card')
      const select = within(taskRow).getByLabelText('Affecter à')
      const dayOption = within(select).getByText(/jour entier/i)

      fireEvent.change(select, { target: { value: dayOption.getAttribute('value') } })

      await waitFor(async () => {
        const task = await db.tasks.get(taskId)
        expect(task).toMatchObject({ plannedDayId, timeBlockId: null })
      })
    })

    it("affiche le message d'erreur à l'intérieur du tiroir mobile plutôt que caché derrière lui", async () => {
      const { plannedDayId, timeBlockId } = await seedPlannedDay({
        date: '2026-07-06',
        templateName: 'Lundi type',
        block: { startTime: '09:00', endTime: '10:00' },
      })
      await seedInboxTask('Préparer le rapport')
      vi.spyOn(db.tasks, 'update').mockRejectedValueOnce(new Error('boom'))

      render(<WeekView />)
      const dialog = document.querySelector('dialog')
      fireEvent.click(screen.getByRole('button', { name: /ouvrir le dépôt/i }))

      const taskRow = (await within(dialog).findByText('Préparer le rapport')).closest('.task-card')
      fireEvent.change(within(taskRow).getByLabelText('Affecter à'), {
        target: { value: `${plannedDayId}::${timeBlockId}` },
      })

      const alert = await within(dialog).findByRole('alert')
      expect(alert).toHaveTextContent(/impossible d.affecter/i)
      // Une seule instance à la fois (mobile ou desktop), jamais les deux, pour
      // ne pas annoncer l'alerte deux fois aux lecteurs d'écran.
      expect(screen.getAllByRole('alert')).toHaveLength(1)
    })

    it('propose l\'option "jour entier" avant les plages horaires pour un jour qui a aussi une plage', async () => {
      const { plannedDayId, timeBlockId } = await seedPlannedDay({
        date: '2026-07-06',
        templateName: 'Lundi type',
        block: { startTime: '09:00', endTime: '10:00' },
      })
      await seedInboxTask('Faire une pause')

      render(<WeekView />)

      const taskRow = (await screen.findByText('Faire une pause')).closest('.task-card')
      const select = within(taskRow).getByLabelText('Affecter à')
      const options = select.querySelectorAll('option')

      // options[0] est le placeholder désactivé ; l'option "jour entier" doit
      // précéder l'option de plage horaire du même jour, pas l'inverse — le
      // glisser-déposer permet de déposer sur le jour sans viser une plage
      // précise, le sélecteur clavier doit offrir la même possibilité en premier.
      expect(options[1]).toHaveTextContent(/jour entier/i)
      expect(options[1].value).toBe(`${plannedDayId}::`)
      expect(options[2]).toHaveTextContent('09:00')
      expect(options[2].value).toBe(`${plannedDayId}::${timeBlockId}`)
    })

    it("n'appelle showModal qu'une seule fois lors d'un double-clic rapide sur le bouton Dépôt", async () => {
      await seedInboxTask('Préparer le rapport')
      const showModalSpy = vi.spyOn(HTMLDialogElement.prototype, 'showModal')

      render(<WeekView />)
      await screen.findByText('Préparer le rapport')

      const toggle = screen.getByRole('button', { name: /ouvrir le dépôt/i })
      fireEvent.click(toggle)
      fireEvent.click(toggle)

      expect(showModalSpy).toHaveBeenCalledTimes(1)
      expect(document.querySelector('dialog').open).toBe(true)
    })

    it('ferme le tiroir Dépôt si la fenêtre franchit le seuil desktop pendant qu’il est ouvert', async () => {
      await seedInboxTask('Préparer le rapport')

      let changeHandler
      const mediaQueryList = {
        matches: false,
        addEventListener: (eventName, handler) => {
          if (eventName === 'change') changeHandler = handler
        },
        removeEventListener: () => {},
      }
      // `vi.spyOn` plutôt qu'une réaffectation de `window.matchMedia` : le mock
      // global de setupTests.js reste en place sous le espion et `mockRestore`
      // le rétablit à l'identique. Une réaffectation, elle, le jette
      // définitivement et laisse la restauration à la charge du test.
      const matchMediaSpy = vi.spyOn(window, 'matchMedia').mockReturnValue(mediaQueryList)

      try {
        render(<WeekView />)
        await screen.findByText('Préparer le rapport')

        const dialog = document.querySelector('dialog')
        fireEvent.click(screen.getByRole('button', { name: /ouvrir le dépôt/i }))
        expect(dialog.open).toBe(true)

        // Simule le passage en largeur desktop (>= 720px) pendant que le tiroir
        // mobile est ouvert : sans garde, il resterait ouvert (modal fantôme)
        // par-dessus le panneau desktop nouvellement affiché.
        mediaQueryList.matches = true
        act(() => changeHandler({ matches: true }))

        await waitFor(() => expect(dialog.open).toBe(false))
        // Fermer le tiroir sans révéler le panneau desktop laisserait le Dépôt
        // entièrement inaccessible : le panneau côte-à-côte doit bien prendre
        // le relais, pas seulement le tiroir se fermer dans le vide.
        const asideDepot = screen.getByRole('complementary', { name: 'Dépôt' })
        expect(within(asideDepot).getByText('Préparer le rapport')).toBeInTheDocument()
      } finally {
        matchMediaSpy.mockRestore()
      }
    })
  })

  describe('Compatibilité multi-écrans — branche desktop (Story 5.6)', () => {
    // `matchMedia` n'est pas simulé nativement par jsdom (mock par défaut de
    // src/setupTests.js : toujours `false`), donc `isDesktopDepot` vaut
    // toujours `false` dans le reste de la suite. Cette branche (panneau
    // Dépôt latéral au lieu du tiroir mobile) n'était exercée par aucun test
    // avant cette story (cf. deferred-work.md).
    // Surcharge par espion et non par réaffectation de `window.matchMedia` :
    // le mock global de setupTests.js survit sous l'espion et `mockRestore` le
    // rétablit à l'identique, y compris si l'assertion lève.
    // Le point d'arrêt est reproduit à l'identique et non « toujours vrai » :
    // un mock qui renvoie `matches: true` pour n'importe quelle requête
    // laisserait passer une dérive entre le point d'arrêt JS (useMediaQuery) et
    // celui du CSS (@media dans WeekView.css) — précisément la panne que ces
    // tests existent pour attraper, jsdom ne calculant aucune mise en page.
    const DESKTOP_QUERY = '(min-width: 720px)'

    function mockDesktopMatchMedia() {
      const matchMediaSpy = vi.spyOn(window, 'matchMedia').mockImplementation((query) => ({
        matches: query === DESKTOP_QUERY,
        media: query,
        onchange: null,
        addEventListener: () => {},
        removeEventListener: () => {},
        dispatchEvent: () => false,
      }))
      return () => matchMediaSpy.mockRestore()
    }

    it('affiche le Dépôt dans le panneau latéral desktop plutôt que dans le tiroir mobile', async () => {
      const restoreMatchMedia = mockDesktopMatchMedia()
      try {
        await seedInboxTask('Préparer le rapport')

        render(<WeekView />)

        const asideDepot = screen.getByRole('complementary', { name: 'Dépôt' })
        expect(await within(asideDepot).findByText('Préparer le rapport')).toBeInTheDocument()
        // Le tiroir mobile (<dialog>) ne doit jamais monter le même contenu en
        // parallèle : deux <TaskCard> du même id dupliqueraient les id de
        // <select>, invalidant le HTML.
        const dialog = document.querySelector('dialog.week-view__depot-dialog')
        expect(within(dialog).queryByText('Préparer le rapport')).not.toBeInTheDocument()
      } finally {
        restoreMatchMedia()
      }
    })

    it("affiche le message d'erreur dans le panneau latéral desktop plutôt que dans le tiroir mobile", async () => {
      const restoreMatchMedia = mockDesktopMatchMedia()
      try {
        const { plannedDayId, timeBlockId } = await seedPlannedDay({
          date: '2026-07-06',
          templateName: 'Lundi type',
          block: { startTime: '09:00', endTime: '10:00' },
        })
        await seedInboxTask('Préparer le rapport')
        vi.spyOn(db.tasks, 'update').mockRejectedValueOnce(new Error('boom'))

        render(<WeekView />)

        const asideDepot = screen.getByRole('complementary', { name: 'Dépôt' })
        const taskRow = (await within(asideDepot).findByText('Préparer le rapport')).closest('.task-card')
        fireEvent.change(within(taskRow).getByLabelText('Affecter à'), {
          target: { value: `${plannedDayId}::${timeBlockId}` },
        })

        // La bannière desktop est un frère du panneau latéral (rendue avant
        // `week-view__body` dans WeekView.jsx), pas un enfant de l'`<aside>`.
        const alert = await screen.findByRole('alert')
        expect(alert).toHaveTextContent(/impossible d.affecter/i)
        // Requêtes DOM brutes et non `*ByRole` : le tiroir est fermé, or jsdom
        // lui applique `display: none`, et `*ByRole` ignore tout ce qui est
        // masqué. Une bannière dupliquée dans le tiroir échapperait donc à
        // `queryByRole` comme à `getAllByRole`, rendant les deux assertions
        // incapables d'échouer.
        const dialog = document.querySelector('dialog.week-view__depot-dialog')
        expect(dialog.querySelector('[role="alert"]')).toBeNull()
        // Une seule instance à la fois (mobile ou desktop), jamais les deux.
        expect(document.querySelectorAll('[role="alert"]')).toHaveLength(1)
      } finally {
        restoreMatchMedia()
      }
    })
  })

  describe('Assainissement des états asynchrones (Story 5.3)', () => {
    it("n'applique aria-busy et ne désactive que la tâche en cours d'affectation, pas les autres tâches du Dépôt", async () => {
      const { plannedDayId, timeBlockId } = await seedPlannedDay({
        date: '2026-07-06',
        templateName: 'Lundi type',
        block: { startTime: '09:00', endTime: '10:00' },
      })
      await seedInboxTask('Tâche A')
      await seedInboxTask('Tâche B')
      let resolveUpdate
      const updateSpy = vi.spyOn(db.tasks, 'update').mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveUpdate = resolve
          }),
      )

      render(<WeekView />)

      const taskACard = (await screen.findByText('Tâche A')).closest('.task-card')
      const taskBCard = (await screen.findByText('Tâche B')).closest('.task-card')
      fireEvent.change(within(taskACard).getByLabelText('Affecter à'), {
        target: { value: `${plannedDayId}::${timeBlockId}` },
      })

      expect(taskACard).toHaveAttribute('aria-busy', 'true')
      expect(within(taskACard).getByLabelText('Affecter à')).toHaveAttribute('aria-disabled', 'true')
      expect(taskBCard).not.toHaveAttribute('aria-busy', 'true')
      expect(within(taskBCard).getByLabelText('Affecter à')).not.toHaveAttribute('aria-disabled', 'true')

      // `update` n'est plus appelé de façon synchrone depuis la garde Routine
      // (Story 6.2, revue round 2) : la transaction relit d'abord la tâche
      // pour vérifier `isRoutine` avant d'écrire.
      await waitFor(() => expect(updateSpy).toHaveBeenCalled())
      resolveUpdate()
      await waitFor(() => expect(taskACard).not.toHaveAttribute('aria-busy', 'true'))
    })

    it("permet d'effacer le message d'erreur via un bouton dédié", async () => {
      const { plannedDayId, timeBlockId } = await seedPlannedDay({
        date: '2026-07-06',
        templateName: 'Lundi type',
        block: { startTime: '09:00', endTime: '10:00' },
      })
      await seedInboxTask('Préparer le rapport')
      vi.spyOn(db.tasks, 'update').mockRejectedValueOnce(new Error('boom'))

      render(<WeekView />)
      const dialog = document.querySelector('dialog')
      fireEvent.click(screen.getByRole('button', { name: /ouvrir le dépôt/i }))

      const taskRow = (await within(dialog).findByText('Préparer le rapport')).closest('.task-card')
      fireEvent.change(within(taskRow).getByLabelText('Affecter à'), {
        target: { value: `${plannedDayId}::${timeBlockId}` },
      })

      const alert = await within(dialog).findByRole('alert')
      expect(alert).toHaveTextContent(/impossible d.affecter/i)

      fireEvent.click(within(dialog).getByRole('button', { name: /effacer le message d'erreur/i }))

      expect(within(dialog).queryByRole('alert')).not.toBeInTheDocument()
    })

    it("ne tente pas de mettre à jour le state après démontage pendant une affectation en cours", async () => {
      const { plannedDayId, timeBlockId } = await seedPlannedDay({
        date: '2026-07-06',
        templateName: 'Lundi type',
        block: { startTime: '09:00', endTime: '10:00' },
      })
      await seedInboxTask('Préparer le rapport')
      let resolveUpdate
      const updateSpy = vi.spyOn(db.tasks, 'update').mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveUpdate = resolve
          }),
      )
      const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

      const { unmount } = render(<WeekView />)
      const taskRow = (await screen.findByText('Préparer le rapport')).closest('.task-card')
      fireEvent.change(within(taskRow).getByLabelText('Affecter à'), {
        target: { value: `${plannedDayId}::${timeBlockId}` },
      })

      // Cf. le test précédent : `update` est désormais appelé depuis
      // l'intérieur de la transaction, après la lecture de garde Routine.
      await waitFor(() => expect(updateSpy).toHaveBeenCalled())
      unmount()
      resolveUpdate()
      await act(async () => {
        await Promise.resolve()
        await Promise.resolve()
      })

      const hasActWarning = consoleErrorSpy.mock.calls.some(([message]) =>
        typeof message === 'string' && message.includes('not wrapped in act'),
      )
      expect(hasActWarning).toBe(false)
    })

    it("libère le verrou et réactive la carte quand l'affectation échoue", async () => {
      const { plannedDayId, timeBlockId } = await seedPlannedDay({
        date: '2026-07-06',
        templateName: 'Lundi type',
        block: { startTime: '09:00', endTime: '10:00' },
      })
      await seedInboxTask('Préparer le rapport')
      vi.spyOn(console, 'error').mockImplementation(() => {})
      let rejectUpdate
      const updateSpy = vi.spyOn(db.tasks, 'update').mockImplementationOnce(
        () =>
          new Promise((unusedResolve, reject) => {
            rejectUpdate = reject
          }),
      )

      render(<WeekView />)
      const dialog = document.querySelector('dialog')
      fireEvent.click(screen.getByRole('button', { name: /ouvrir le dépôt/i }))

      const taskCard = (await within(dialog).findByText('Préparer le rapport')).closest('.task-card')
      fireEvent.change(within(taskCard).getByLabelText('Affecter à'), {
        target: { value: `${plannedDayId}::${timeBlockId}` },
      })

      // Le verrou doit d'abord être posé : sans cette assertion, la libération
      // vérifiée plus bas passerait aussi si `busy`/`disabled` n'étaient pas
      // câblés du tout.
      expect(taskCard).toHaveAttribute('aria-busy', 'true')
      expect(within(taskCard).getByLabelText('Affecter à')).toHaveAttribute('aria-disabled', 'true')

      // Cf. tests précédents : `update` est désormais appelé depuis l'intérieur
      // de la transaction, après la lecture de garde Routine.
      await waitFor(() => expect(updateSpy).toHaveBeenCalled())
      await act(async () => {
        rejectUpdate(new Error('boom'))
        await Promise.resolve()
      })

      expect(await within(dialog).findByRole('alert')).toHaveTextContent(/impossible d.affecter/i)
      expect(taskCard).not.toHaveAttribute('aria-busy', 'true')
      expect(within(taskCard).getByLabelText('Affecter à')).not.toHaveAttribute('aria-disabled', 'true')
    })

    it("remonte le nœud d'alerte quand deux affectations échouent avec le même message", async () => {
      const { plannedDayId, timeBlockId } = await seedPlannedDay({
        date: '2026-07-06',
        templateName: 'Lundi type',
        block: { startTime: '09:00', endTime: '10:00' },
      })
      await seedInboxTask('Tâche A')
      await seedInboxTask('Tâche B')
      vi.spyOn(console, 'error').mockImplementation(() => {})
      let rejectA
      let rejectB
      const updateSpy = vi
        .spyOn(db.tasks, 'update')
        .mockImplementationOnce(
          () =>
            new Promise((unusedResolve, reject) => {
              rejectA = reject
            }),
        )
        .mockImplementationOnce(
          () =>
            new Promise((unusedResolve, reject) => {
              rejectB = reject
            }),
        )

      render(<WeekView />)
      const dialog = document.querySelector('dialog')
      fireEvent.click(screen.getByRole('button', { name: /ouvrir le dépôt/i }))

      const cardA = (await within(dialog).findByText('Tâche A')).closest('.task-card')
      const cardB = (await within(dialog).findByText('Tâche B')).closest('.task-card')
      const dropValue = `${plannedDayId}::${timeBlockId}`
      fireEvent.change(within(cardA).getByLabelText('Affecter à'), { target: { value: dropValue } })
      fireEvent.change(within(cardB).getByLabelText('Affecter à'), { target: { value: dropValue } })

      // Cf. tests précédents : `update` est désormais appelé depuis l'intérieur
      // de la transaction, après la lecture de garde Routine — les DEUX appels
      // doivent avoir atteint ce point avant de rejeter, sinon `rejectB` n'est
      // pas encore assigné.
      await waitFor(() => expect(updateSpy).toHaveBeenCalledTimes(2))
      await act(async () => {
        rejectA(new Error('boom'))
        await Promise.resolve()
      })
      const firstAlert = await within(dialog).findByRole('alert')
      const firstText = firstAlert.textContent

      // Le second échec porte exactement le même libellé : sans identité propre
      // sur l'erreur, React réutiliserait le nœud et rien ne serait réannoncé.
      await act(async () => {
        rejectB(new Error('boom'))
        await Promise.resolve()
      })

      await waitFor(() => expect(within(dialog).getByRole('alert')).not.toBe(firstAlert))
      // Sans cette égalité, le test ne prouverait pas qu'il exerce bien le cas
      // « même message » — un libellé différent expliquerait aussi le remontage.
      expect(within(dialog).getByRole('alert')).toHaveTextContent(firstText)
    })
  })

  describe('Gestion du focus et robustesse du verrou (Story 5.3, round 2)', () => {
    async function openDepotWithFailedAssignment() {
      const { plannedDayId, timeBlockId } = await seedPlannedDay({
        date: '2026-07-06',
        templateName: 'Lundi type',
        block: { startTime: '09:00', endTime: '10:00' },
      })
      await seedInboxTask('Préparer le rapport')
      vi.spyOn(console, 'error').mockImplementation(() => {})
      vi.spyOn(db.tasks, 'update').mockRejectedValueOnce(new Error('boom'))

      render(<WeekView />)
      const dialog = document.querySelector('dialog')
      fireEvent.click(screen.getByRole('button', { name: /ouvrir le dépôt/i }))

      const taskCard = (await within(dialog).findByText('Préparer le rapport')).closest('.task-card')
      fireEvent.change(within(taskCard).getByLabelText('Affecter à'), {
        target: { value: `${plannedDayId}::${timeBlockId}` },
      })
      await within(dialog).findByRole('alert')
      return dialog
    }

    it("replace le focus dans le tiroir quand le message d'erreur est effacé", async () => {
      const dialog = await openDepotWithFailedAssignment()

      const dismissButton = within(dialog).getByRole('button', {
        name: /effacer le message d'erreur/i,
      })
      dismissButton.focus()
      expect(document.activeElement).toBe(dismissButton)

      fireEvent.click(dismissButton)

      // Le bouton cliqué disparaît avec la bannière : sans cible de repli, le
      // focus retomberait sur <body>. Le tiroir étant un <dialog> modal, la
      // cible doit vivre dedans — et ce doit être le titre, non actionnable, et
      // non « Fermer le Dépôt » : une Entrée réflexe après l'annonce fermerait
      // tout le tiroir.
      expect(within(dialog).queryByRole('alert')).not.toBeInTheDocument()
      expect(document.activeElement).toBe(
        within(dialog).getByRole('heading', { name: 'Dépôt' }),
      )
      expect(document.activeElement).not.toBe(document.body)
    })

    it("ne déplace pas le focus si l'utilisateur travaillait hors de la bannière", async () => {
      const dialog = await openDepotWithFailedAssignment()

      // Safari et Firefox sous macOS ne focalisent pas un <button> au clic :
      // l'utilisateur souris garde son focus clavier ailleurs. Le sauvetage ne
      // doit alors surtout pas le lui arracher.
      const select = within(dialog).getByLabelText('Affecter à')
      select.focus()

      fireEvent.click(within(dialog).getByRole('button', { name: /effacer le message d'erreur/i }))

      expect(within(dialog).queryByRole('alert')).not.toBeInTheDocument()
      expect(document.activeElement).toBe(select)
    })

    it("conserve le focus sur le sélecteur d'affectation pendant l'écriture", async () => {
      const { plannedDayId, timeBlockId } = await seedPlannedDay({
        date: '2026-07-06',
        templateName: 'Lundi type',
        block: { startTime: '09:00', endTime: '10:00' },
      })
      await seedInboxTask('Préparer le rapport')
      vi.spyOn(db.tasks, 'update').mockImplementationOnce(() => new Promise(() => {}))

      render(<WeekView />)
      const dialog = document.querySelector('dialog')
      fireEvent.click(screen.getByRole('button', { name: /ouvrir le dépôt/i }))

      const taskCard = (await within(dialog).findByText('Préparer le rapport')).closest('.task-card')
      const select = within(taskCard).getByLabelText('Affecter à')
      select.focus()
      fireEvent.change(select, { target: { value: `${plannedDayId}::${timeBlockId}` } })

      // Ce sont les DEUX premières assertions qui discriminent. L'assertion de
      // focus, elle, ne prouve rien sous jsdom : celui-ci n'implémente pas la
      // « focus fixup rule », un élément focalisé qui devient `disabled` y garde
      // document.activeElement. Elle est conservée comme documentation de
      // l'intention, pas comme garde-fou — la vraie garde est `not disabled`.
      expect(select).toHaveAttribute('aria-disabled', 'true')
      expect(select).not.toHaveAttribute('disabled')
      expect(document.activeElement).toBe(select)
      expect(taskCard).toHaveAttribute('aria-busy', 'true')
    })

    // Pas de test pour la garde `pendingTaskIdsRef`. Tentative faite et
    // vérifiée en échec : deux `fireEvent.change` groupés dans un `act` unique
    // passent aussi bien avec la garde sur l'état, parce que React vide les
    // événements discrets de façon synchrone — le second handler ne voit donc
    // jamais de fermeture périmée. Le ref reste requis (AD-7) mais aucun test
    // écrit à ce niveau ne le discrimine.
  })

  describe('Assignation de Journée Type depuis la vue Semaine (Story 5.4)', () => {
    function getAssignDialog() {
      return document.querySelector('.week-view__assign-dialog')
    }

    it('affiche un sélecteur de journée type et un bouton Assigner pour chaque jour', async () => {
      await db.dayTemplates.add({ id: crypto.randomUUID(), name: 'Télétravail' })

      render(<WeekView />)

      const mondayRow = (await screen.findByText('Lundi 06/07')).closest('li.week-view__day')
      expect(within(mondayRow).getByLabelText('Journée type')).toBeInTheDocument()
      expect(within(mondayRow).getByRole('button', { name: 'Assigner' })).toBeInTheDocument()
    })

    it('assigne une journée type à un jour sans planification existante', async () => {
      const dayTemplateId = crypto.randomUUID()
      await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })

      render(<WeekView />)

      const mondayRow = (await screen.findByText('Lundi 06/07')).closest('li.week-view__day')
      fireEvent.change(within(mondayRow).getByLabelText('Journée type'), {
        target: { value: dayTemplateId },
      })
      fireEvent.click(within(mondayRow).getByRole('button', { name: 'Assigner' }))

      await waitFor(async () => {
        const plannedDays = await db.plannedDays.toArray()
        expect(plannedDays).toHaveLength(1)
        expect(plannedDays[0]).toMatchObject({ date: '2026-07-06', dayTemplateId })
      })
      expect(await within(mondayRow).findByText('Télétravail', { selector: '.week-view__day-template' })).toBeInTheDocument()
    })

    it('permet d’assigner une journée type sur une semaine future atteinte via la navigation (Story 5.1)', async () => {
      const dayTemplateId = crypto.randomUUID()
      await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })

      render(<WeekView />)
      await screen.findByRole('heading', { name: 'Semaine du 06/07 au 12/07' })
      fireEvent.click(screen.getByRole('button', { name: 'Semaine suivante' }))
      await screen.findByRole('heading', { name: 'Semaine du 13/07 au 19/07' })

      const mondayRow = (await screen.findByText('Lundi 13/07')).closest('li.week-view__day')
      fireEvent.change(within(mondayRow).getByLabelText('Journée type'), {
        target: { value: dayTemplateId },
      })
      fireEvent.click(within(mondayRow).getByRole('button', { name: 'Assigner' }))

      await waitFor(async () => {
        const plannedDays = await db.plannedDays.toArray()
        expect(plannedDays).toHaveLength(1)
        expect(plannedDays[0]).toMatchObject({ date: '2026-07-13', dayTemplateId })
      })
    })

    it("affiche un message d'erreur si on clique sur Assigner sans avoir choisi de modèle", async () => {
      await db.dayTemplates.add({ id: crypto.randomUUID(), name: 'Télétravail' })

      render(<WeekView />)

      const mondayRow = (await screen.findByText('Lundi 06/07')).closest('li.week-view__day')
      fireEvent.click(within(mondayRow).getByRole('button', { name: 'Assigner' }))

      expect(await screen.findByRole('alert')).toHaveTextContent(/choisissez une journée type/i)
      expect(await db.plannedDays.count()).toBe(0)
    })

    it('demande confirmation avant d’écraser une journée déjà planifiée, puis applique le changement', async () => {
      const teletravailId = crypto.randomUUID()
      const weekendId = crypto.randomUUID()
      await db.dayTemplates.add({ id: teletravailId, name: 'Télétravail' })
      await db.dayTemplates.add({ id: weekendId, name: 'Week-end' })
      await db.plannedDays.add({ id: crypto.randomUUID(), date: '2026-07-06', dayTemplateId: teletravailId })

      render(<WeekView />)

      const mondayRow = (await screen.findByText('Lundi 06/07')).closest('li.week-view__day')
      await within(mondayRow).findByText('Télétravail', { selector: '.week-view__day-template' })
      fireEvent.change(within(mondayRow).getByLabelText('Journée type'), { target: { value: weekendId } })
      fireEvent.click(within(mondayRow).getByRole('button', { name: 'Assigner' }))

      const dialog = getAssignDialog()
      expect(within(dialog).getByRole('button', { name: 'Confirmer' })).toBeInTheDocument()

      let plannedDays = await db.plannedDays.toArray()
      expect(plannedDays[0].dayTemplateId).toBe(teletravailId)

      fireEvent.click(within(dialog).getByRole('button', { name: 'Confirmer' }))

      await waitFor(async () => {
        plannedDays = await db.plannedDays.toArray()
        expect(plannedDays).toHaveLength(1)
        expect(plannedDays[0].dayTemplateId).toBe(weekendId)
      })
    })

    it('ignore une seconde tentative d’assignation pendant qu’une confirmation est en attente (anti mitraillette)', async () => {
      const teletravailId = crypto.randomUUID()
      const weekendId = crypto.randomUUID()
      await db.dayTemplates.add({ id: teletravailId, name: 'Télétravail' })
      await db.dayTemplates.add({ id: weekendId, name: 'Week-end' })
      await db.plannedDays.add({ id: crypto.randomUUID(), date: '2026-07-06', dayTemplateId: teletravailId })
      await db.plannedDays.add({ id: crypto.randomUUID(), date: '2026-07-07', dayTemplateId: teletravailId })

      render(<WeekView />)

      const mondayRow = (await screen.findByText('Lundi 06/07')).closest('li.week-view__day')
      const tuesdayRow = (await screen.findByText('Mardi 07/07')).closest('li.week-view__day')
      await within(mondayRow).findByText('Télétravail', { selector: '.week-view__day-template' })
      await within(tuesdayRow).findByText('Télétravail', { selector: '.week-view__day-template' })

      fireEvent.change(within(mondayRow).getByLabelText('Journée type'), { target: { value: weekendId } })
      fireEvent.click(within(mondayRow).getByRole('button', { name: 'Assigner' }))
      const dialog = getAssignDialog()
      expect(within(dialog).getByRole('button', { name: 'Confirmer' })).toBeInTheDocument()

      // Pendant que la confirmation du lundi est en attente, une tentative sur
      // mardi doit être un no-op (verrou global, cf. AD-7).
      fireEvent.change(within(tuesdayRow).getByLabelText('Journée type'), { target: { value: weekendId } })
      fireEvent.click(within(tuesdayRow).getByRole('button', { name: 'Assigner' }))

      fireEvent.click(within(dialog).getByRole('button', { name: 'Confirmer' }))

      await waitFor(async () => {
        const plannedDays = await db.plannedDays.toArray()
        const monday = plannedDays.find((p) => p.date === '2026-07-06')
        const tuesday = plannedDays.find((p) => p.date === '2026-07-07')
        expect(monday.dayTemplateId).toBe(weekendId)
        expect(tuesday.dayTemplateId).toBe(teletravailId)
      })
    })

    it('annule une confirmation sans modifier la journée existante et restitue le focus au bouton Assigner', async () => {
      const teletravailId = crypto.randomUUID()
      const weekendId = crypto.randomUUID()
      await db.dayTemplates.add({ id: teletravailId, name: 'Télétravail' })
      await db.dayTemplates.add({ id: weekendId, name: 'Week-end' })
      await db.plannedDays.add({ id: crypto.randomUUID(), date: '2026-07-06', dayTemplateId: teletravailId })

      render(<WeekView />)

      const mondayRow = (await screen.findByText('Lundi 06/07')).closest('li.week-view__day')
      await within(mondayRow).findByText('Télétravail', { selector: '.week-view__day-template' })
      fireEvent.change(within(mondayRow).getByLabelText('Journée type'), { target: { value: weekendId } })
      const assignButton = within(mondayRow).getByRole('button', { name: 'Assigner' })
      fireEvent.click(assignButton)

      const dialog = getAssignDialog()
      fireEvent.click(within(dialog).getByRole('button', { name: 'Annuler' }))

      const plannedDays = await db.plannedDays.toArray()
      expect(plannedDays).toHaveLength(1)
      expect(plannedDays[0].dayTemplateId).toBe(teletravailId)
      expect(document.activeElement).toBe(assignButton)
    })

    it("affiche aria-busy sur le bouton Assigner pendant l'écriture Dexie", async () => {
      const dayTemplateId = crypto.randomUUID()
      await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })
      let resolvePut
      const putSpy = vi.spyOn(db.plannedDays, 'put').mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolvePut = resolve
          }),
      )

      render(<WeekView />)
      const mondayRow = (await screen.findByText('Lundi 06/07')).closest('li.week-view__day')
      fireEvent.change(within(mondayRow).getByLabelText('Journée type'), {
        target: { value: dayTemplateId },
      })
      const assignButton = within(mondayRow).getByRole('button', { name: 'Assigner' })
      fireEvent.click(assignButton)

      expect(assignButton).toHaveAttribute('aria-busy', 'true')

      // `put` n'est plus appelé de façon synchrone : la transaction relit
      // d'abord la date pour résoudre l'id cible.
      await waitFor(() => expect(putSpy).toHaveBeenCalled())
      resolvePut()
      await waitFor(() => expect(assignButton).not.toHaveAttribute('aria-busy', 'true'))
    })

    it('duplique la semaine affichée sur la semaine suivante', async () => {
      const dayTemplateId = crypto.randomUUID()
      await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })
      await db.plannedDays.add({ id: crypto.randomUUID(), date: '2026-07-06', dayTemplateId })
      await db.plannedDays.add({ id: crypto.randomUUID(), date: '2026-07-08', dayTemplateId })

      render(<WeekView />)
      await screen.findByText('Lundi 06/07')
      fireEvent.click(screen.getByRole('button', { name: 'Dupliquer sur la semaine suivante' }))

      await waitFor(async () => {
        const plannedDays = await db.plannedDays.toArray()
        expect(plannedDays).toHaveLength(4)
        const nextMonday = plannedDays.find((p) => p.date === '2026-07-13')
        const nextWednesday = plannedDays.find((p) => p.date === '2026-07-15')
        expect(nextMonday).toMatchObject({ dayTemplateId })
        expect(nextWednesday).toMatchObject({ dayTemplateId })
      })
    })

    it('affiche une erreur si on tente de dupliquer une semaine sans aucune journée planifiée', async () => {
      render(<WeekView />)
      const duplicateButton = await screen.findByRole('button', { name: 'Dupliquer sur la semaine suivante' })
      await waitFor(() => expect(duplicateButton).not.toBeDisabled())

      fireEvent.click(duplicateButton)

      expect(await screen.findByRole('alert')).toHaveTextContent(
        /aucune journée planifiée cette semaine à dupliquer/i,
      )
    })

    it('demande confirmation avant de dupliquer par-dessus une semaine suivante déjà planifiée (mirroir exact)', async () => {
      const dayTemplateId = crypto.randomUUID()
      const otherId = crypto.randomUUID()
      await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })
      await db.dayTemplates.add({ id: otherId, name: 'Week-end' })
      await db.plannedDays.add({ id: crypto.randomUUID(), date: '2026-07-06', dayTemplateId })
      const existingNextMondayId = crypto.randomUUID()
      await db.plannedDays.add({ id: existingNextMondayId, date: '2026-07-13', dayTemplateId: otherId })

      render(<WeekView />)
      await screen.findByText('Lundi 06/07')

      fireEvent.click(screen.getByRole('button', { name: 'Dupliquer sur la semaine suivante' }))

      const dialog = getAssignDialog()
      fireEvent.click(within(dialog).getByRole('button', { name: 'Confirmer' }))

      await waitFor(async () => {
        const nextMonday = await db.plannedDays.get(existingNextMondayId)
        expect(nextMonday).toMatchObject({ dayTemplateId })
      })
    })

    it('archive (au lieu de supprimer) une journée de la semaine cible que la duplication vide, sans orpheliner les tâches qui la référencent', async () => {
      const dayTemplateId = crypto.randomUUID()
      const otherId = crypto.randomUUID()
      await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })
      await db.dayTemplates.add({ id: otherId, name: 'Week-end' })
      // La semaine source n'est pas vide (mercredi porte une affectation) mais
      // le LUNDI, lui, n'a rien : c'est cette absence spécifique, mirrorée sur
      // le lundi suivant déjà planifié, qui déclenche la branche à corriger.
      await db.plannedDays.add({ id: crypto.randomUUID(), date: '2026-07-08', dayTemplateId })
      const existingNextMondayId = crypto.randomUUID()
      await db.plannedDays.add({ id: existingNextMondayId, date: '2026-07-13', dayTemplateId: otherId })
      const completedTaskId = crypto.randomUUID()
      await db.tasks.add({
        id: completedTaskId,
        title: 'Déjà fait',
        status: 'completed',
        createdAt: new Date().toISOString(),
        plannedDayId: existingNextMondayId,
        timeBlockId: null,
      })
      const pendingTaskId = crypto.randomUUID()
      await db.tasks.add({
        id: pendingTaskId,
        title: 'Encore à faire',
        status: 'planned',
        createdAt: new Date().toISOString(),
        plannedDayId: existingNextMondayId,
        timeBlockId: null,
      })

      render(<WeekView />)
      await screen.findByText('Lundi 06/07')

      fireEvent.click(screen.getByRole('button', { name: 'Dupliquer sur la semaine suivante' }))
      const dialog = getAssignDialog()
      fireEvent.click(within(dialog).getByRole('button', { name: 'Confirmer' }))

      await waitFor(async () => {
        const nextMonday = await db.plannedDays.get(existingNextMondayId)
        expect(nextMonday).toMatchObject({ archived: true })
      })
      // La tâche déjà terminée garde sa référence exacte — jamais réécrite.
      expect(await db.tasks.get(completedTaskId)).toMatchObject({
        plannedDayId: existingNextMondayId,
        status: 'completed',
      })
      // La tâche encore en attente revient au Dépôt (résorbe l'orphelin
      // plannedDayId pré-existant, action item Epic 3 / deferred-work.md).
      expect(await db.tasks.get(pendingTaskId)).toMatchObject({
        plannedDayId: UNASSIGNED_PLANNED_DAY_ID,
        timeBlockId: null,
      })
    })

    it("affiche aria-busy sur le bouton de duplication pendant l'écriture Dexie", async () => {
      const dayTemplateId = crypto.randomUUID()
      await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })
      await db.plannedDays.add({ id: crypto.randomUUID(), date: '2026-07-06', dayTemplateId })
      let resolvePut
      vi.spyOn(db.plannedDays, 'put').mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolvePut = resolve
          }),
      )

      render(<WeekView />)
      await screen.findByText('Lundi 06/07')
      const duplicateButton = screen.getByRole('button', { name: 'Dupliquer sur la semaine suivante' })
      fireEvent.click(duplicateButton)

      expect(duplicateButton).toHaveAttribute('aria-busy', 'true')
      // `performDuplicate` passe par `db.transaction(...)`, qui n'atteint le
      // `put` mocké qu'après quelques microtasks internes à Dexie : attendre
      // que `resolvePut` soit posé plutôt que de l'appeler juste après le clic.
      await waitFor(() => expect(resolvePut).toBeInstanceOf(Function))

      resolvePut()
      await waitFor(() => expect(duplicateButton).not.toHaveAttribute('aria-busy', 'true'))
    })

    describe('Findings de revue (verrou synchrone, focus, lecture transactionnelle)', () => {
      // Les deux clics vivent dans le MÊME `act` : React ne commite rien entre
      // eux, donc les deux handlers lisent la même fermeture de rendu. C'est
      // précisément la fenêtre qu'une garde sur état React laisse ouverte.
      async function doubleClick(element) {
        await act(async () => {
          element.click()
          element.click()
        })
      }

      it('ne crée qu’une seule journée planifiée sur un double clic synchrone sur Assigner', async () => {
        const dayTemplateId = crypto.randomUUID()
        await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })
        const putSpy = vi.spyOn(db.plannedDays, 'put')

        render(<WeekView />)
        const mondayRow = (await screen.findByText('Lundi 06/07')).closest('li.week-view__day')
        fireEvent.change(within(mondayRow).getByLabelText('Journée type'), {
          target: { value: dayTemplateId },
        })

        await doubleClick(within(mondayRow).getByRole('button', { name: 'Assigner' }))

        await waitFor(async () => {
          expect(await db.plannedDays.toArray()).toHaveLength(1)
        })
        // Le compte d'écritures est l'assertion qui mord : `toHaveLength(1)`
        // seul serait satisfait dès la première écriture, sans rien dire d'une
        // seconde encore en vol. On purge les microtâches pour lui laisser le
        // temps d'atterrir avant de compter.
        await act(async () => {})
        expect(putSpy).toHaveBeenCalledTimes(1)
        // `plannedDays.date` est unique : sans verrou, la seconde écriture
        // partirait avec un autre UUID et lèverait une ConstraintError.
        expect(screen.queryByRole('alert')).toBeNull()
      })

      it('rend le verrou après une annulation : le bouton Assigner redevient actif', async () => {
        const teletravailId = crypto.randomUUID()
        const weekendId = crypto.randomUUID()
        await db.dayTemplates.add({ id: teletravailId, name: 'Télétravail' })
        await db.dayTemplates.add({ id: weekendId, name: 'Week-end' })
        await db.plannedDays.add({ id: crypto.randomUUID(), date: '2026-07-06', dayTemplateId: teletravailId })

        render(<WeekView />)
        const mondayRow = (await screen.findByText('Lundi 06/07')).closest('li.week-view__day')
        await within(mondayRow).findByText('Télétravail', { selector: '.week-view__day-template' })
        fireEvent.change(within(mondayRow).getByLabelText('Journée type'), {
          target: { value: weekendId },
        })
        const assignButton = within(mondayRow).getByRole('button', { name: 'Assigner' })
        fireEvent.click(assignButton)
        fireEvent.click(within(getAssignDialog()).getByRole('button', { name: 'Annuler' }))

        // Un verrou en ref ne s'auto-répare pas : s'il n'est pas rendu ici, la
        // planification reste inerte sans le moindre indice à l'écran.
        await waitFor(() => expect(assignButton).not.toHaveAttribute('aria-disabled'))
        // La journée existe toujours : le second clic doit rouvrir la
        // confirmation, preuve que le chemin complet est de nouveau ouvert.
        fireEvent.click(assignButton)
        fireEvent.click(within(getAssignDialog()).getByRole('button', { name: 'Confirmer' }))

        await waitFor(async () => {
          const monday = await db.plannedDays.where('date').equals('2026-07-06').first()
          expect(monday).toMatchObject({ dayTemplateId: weekendId })
        })
      })

      it('rend le verrou après une écriture échouée', async () => {
        const dayTemplateId = crypto.randomUUID()
        await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })
        vi.spyOn(console, 'error').mockImplementation(() => {})
        vi.spyOn(db.plannedDays, 'put').mockRejectedValueOnce(new Error('boom'))

        render(<WeekView />)
        const mondayRow = (await screen.findByText('Lundi 06/07')).closest('li.week-view__day')
        fireEvent.change(within(mondayRow).getByLabelText('Journée type'), {
          target: { value: dayTemplateId },
        })
        const assignButton = within(mondayRow).getByRole('button', { name: 'Assigner' })
        fireEvent.click(assignButton)

        expect(await screen.findByRole('alert')).toHaveTextContent(/impossible d.assigner/i)
        await waitFor(() => expect(assignButton).not.toHaveAttribute('aria-disabled'))

        // Le verrou rendu, une seconde tentative doit réellement aboutir.
        fireEvent.click(assignButton)
        await waitFor(async () => {
          expect(await db.plannedDays.toArray()).toHaveLength(1)
        })
      })

      it('ne supprime pas la semaine cible quand la semaine source est vide en base', async () => {
        const dayTemplateId = crypto.randomUUID()
        await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })
        const sourceId = crypto.randomUUID()
        await db.plannedDays.add({ id: sourceId, date: '2026-07-06', dayTemplateId })
        const targetId = crypto.randomUUID()
        await db.plannedDays.add({ id: targetId, date: '2026-07-13', dayTemplateId })

        render(<WeekView />)
        await screen.findByText('Lundi 06/07')
        const duplicateButton = screen.getByRole('button', { name: 'Dupliquer sur la semaine suivante' })
        await waitFor(() => expect(duplicateButton).not.toBeDisabled())

        // La semaine source se vide en base après le rendu. Sans revérification
        // de l'invariant dans la transaction, la boucle ne ferait que dérouler
        // sa branche `delete` : la « duplication » effacerait la semaine cible.
        await db.plannedDays.delete(sourceId)
        fireEvent.click(duplicateButton)
        fireEvent.click(within(getAssignDialog()).getByRole('button', { name: 'Confirmer' }))

        await waitFor(() => expect(duplicateButton).not.toHaveAttribute('aria-disabled'))
        expect(await db.plannedDays.get(targetId)).toMatchObject({ date: '2026-07-13' })
      })

      it('n’écrit qu’une seule fois sur un double clic synchrone sur Confirmer', async () => {
        const teletravailId = crypto.randomUUID()
        const weekendId = crypto.randomUUID()
        await db.dayTemplates.add({ id: teletravailId, name: 'Télétravail' })
        await db.dayTemplates.add({ id: weekendId, name: 'Week-end' })
        await db.plannedDays.add({ id: crypto.randomUUID(), date: '2026-07-06', dayTemplateId: teletravailId })

        render(<WeekView />)
        const mondayRow = (await screen.findByText('Lundi 06/07')).closest('li.week-view__day')
        await within(mondayRow).findByText('Télétravail', { selector: '.week-view__day-template' })
        fireEvent.change(within(mondayRow).getByLabelText('Journée type'), {
          target: { value: weekendId },
        })
        fireEvent.click(within(mondayRow).getByRole('button', { name: 'Assigner' }))

        const putSpy = vi.spyOn(db.plannedDays, 'put')
        const dialog = getAssignDialog()
        await doubleClick(within(dialog).getByRole('button', { name: 'Confirmer' }))

        await waitFor(async () => {
          const plannedDays = await db.plannedDays.toArray()
          expect(plannedDays[0]).toMatchObject({ dayTemplateId: weekendId })
        })
        expect(putSpy).toHaveBeenCalledTimes(1)
      })

      it('conserve le focus clavier sur le bouton Assigner pendant une assignation directe', async () => {
        const dayTemplateId = crypto.randomUUID()
        await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })

        render(<WeekView />)
        const mondayRow = (await screen.findByText('Lundi 06/07')).closest('li.week-view__day')
        fireEvent.change(within(mondayRow).getByLabelText('Journée type'), {
          target: { value: dayTemplateId },
        })

        const assignButton = within(mondayRow).getByRole('button', { name: 'Assigner' })
        assignButton.focus()
        fireEvent.click(assignButton)

        // Un `disabled` commité sortirait le bouton de l'arbre d'accessibilité
        // et renverrait le focus sur <body> ; `aria-disabled` le laisse en place.
        // jsdom ne simulant pas ce blur, c'est l'absence de `disabled` qui porte
        // la valeur discriminante du test.
        expect(document.activeElement).toBe(assignButton)
        expect(assignButton).not.toBeDisabled()
        expect(assignButton).toHaveAttribute('aria-disabled', 'true')

        await waitFor(async () => {
          expect(await db.plannedDays.toArray()).toHaveLength(1)
        })
        expect(document.activeElement).toBe(assignButton)
      })

      it('conserve le focus clavier sur le bouton Dupliquer pendant une duplication directe', async () => {
        const dayTemplateId = crypto.randomUUID()
        await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })
        await db.plannedDays.add({ id: crypto.randomUUID(), date: '2026-07-06', dayTemplateId })

        render(<WeekView />)
        await screen.findByText('Lundi 06/07')
        const duplicateButton = screen.getByRole('button', { name: 'Dupliquer sur la semaine suivante' })
        await waitFor(() => expect(duplicateButton).not.toBeDisabled())

        duplicateButton.focus()
        fireEvent.click(duplicateButton)

        expect(document.activeElement).toBe(duplicateButton)
        // Assertion discriminante : jsdom ne reproduit pas la perte de focus
        // d'un élément passé en `disabled`, contrairement aux navigateurs. Ce
        // qui se teste ici, c'est donc que le bouton n'est jamais désactivé.
        expect(duplicateButton).not.toBeDisabled()
        expect(duplicateButton).toHaveAttribute('aria-disabled', 'true')

        await waitFor(async () => {
          expect(await db.plannedDays.toArray()).toHaveLength(2)
        })
        expect(document.activeElement).toBe(duplicateButton)
      })

      it('résout l’id en base au moment d’écrire, pas à l’ouverture de la confirmation', async () => {
        const teletravailId = crypto.randomUUID()
        const weekendId = crypto.randomUUID()
        await db.dayTemplates.add({ id: teletravailId, name: 'Télétravail' })
        await db.dayTemplates.add({ id: weekendId, name: 'Week-end' })
        const staleId = crypto.randomUUID()
        await db.plannedDays.add({ id: staleId, date: '2026-07-06', dayTemplateId: teletravailId })

        render(<WeekView />)
        const mondayRow = (await screen.findByText('Lundi 06/07')).closest('li.week-view__day')
        await within(mondayRow).findByText('Télétravail', { selector: '.week-view__day-template' })
        fireEvent.change(within(mondayRow).getByLabelText('Journée type'), {
          target: { value: weekendId },
        })
        fireEvent.click(within(mondayRow).getByRole('button', { name: 'Assigner' }))

        // Modale ouverte : un second onglet remplace la ligne. `pendingPlanAction`
        // vit dans un état React qu'aucun rafraîchissement de `useLiveQuery` ne
        // met à jour — un id transporté là y resterait périmé indéfiniment.
        await db.plannedDays.delete(staleId)
        const freshId = crypto.randomUUID()
        await db.plannedDays.add({ id: freshId, date: '2026-07-06', dayTemplateId: teletravailId })

        const dialog = getAssignDialog()
        fireEvent.click(within(dialog).getByRole('button', { name: 'Confirmer' }))

        await waitFor(async () => {
          const monday = await db.plannedDays.where('date').equals('2026-07-06').first()
          expect(monday).toMatchObject({ id: freshId, dayTemplateId: weekendId })
        })
        expect(screen.queryByRole('alert')).toBeNull()
        expect(await db.plannedDays.toArray()).toHaveLength(1)
      })

      it('réutilise l’id réellement présent en base pour la semaine cible d’une duplication', async () => {
        const dayTemplateId = crypto.randomUUID()
        await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })
        await db.plannedDays.add({ id: crypto.randomUUID(), date: '2026-07-06', dayTemplateId })

        render(<WeekView />)
        await screen.findByText('Lundi 06/07')
        const duplicateButton = screen.getByRole('button', { name: 'Dupliquer sur la semaine suivante' })
        await waitFor(() => expect(duplicateButton).not.toBeDisabled())

        // Garde-fou de non-régression, pas une preuve du correctif : la semaine
        // cible se garnit après le rendu, mais `useLiveQuery` rafraîchit son
        // snapshot avant le clic dans un même processus. La staleness réelle que
        // corrige la lecture transactionnelle est inter-onglets, hors de portée
        // de jsdom ; c'est le test de la modale ci-dessus qui la démontre.
        const unseenId = crypto.randomUUID()
        await db.plannedDays.add({ id: unseenId, date: '2026-07-13', dayTemplateId })

        fireEvent.click(duplicateButton)

        await waitFor(async () => {
          const nextMonday = await db.plannedDays.where('date').equals('2026-07-13').first()
          expect(nextMonday).toMatchObject({ id: unseenId, dayTemplateId })
        })
        expect(screen.queryByRole('alert')).toBeNull()
        expect(await db.plannedDays.toArray()).toHaveLength(2)
      })
    })
  })

  describe('Instanciation des clones de Routine (Story 6.2)', () => {
    async function seedRoutineTemplate({ startTime = '09:00', endTime = '10:00' } = {}) {
      const dayTemplateId = crypto.randomUUID()
      await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })
      const timeBlockId = crypto.randomUUID()
      await db.timeBlocks.add({ id: timeBlockId, dayTemplateId, categoryId: null, startTime, endTime })
      const routineTaskId = crypto.randomUUID()
      await db.tasks.add({
        id: routineTaskId,
        title: 'Prendre médicaments',
        status: 'inbox',
        createdAt: new Date().toISOString(),
        categoryId: null,
        priority: 'must',
        checklist: [],
        plannedDayId: UNASSIGNED_PLANNED_DAY_ID,
        timeBlockId: null,
        isRoutine: true,
      })
      await db.templateRoutines.add({ id: crypto.randomUUID(), timeBlockId, taskId: routineTaskId })
      return { dayTemplateId, timeBlockId, routineTaskId }
    }

    it('instancie un clone de Routine lors de l’assignation directe d’un modèle à une date', async () => {
      const { dayTemplateId, timeBlockId, routineTaskId } = await seedRoutineTemplate()

      render(<WeekView />)
      const mondayRow = (await screen.findByText('Lundi 06/07')).closest('li.week-view__day')
      fireEvent.change(within(mondayRow).getByLabelText('Journée type'), { target: { value: dayTemplateId } })
      fireEvent.click(within(mondayRow).getByRole('button', { name: 'Assigner' }))

      await waitFor(async () => {
        const plannedDay = await db.plannedDays.where('date').equals('2026-07-06').first()
        const clones = await db.tasks.where('plannedDayId').equals(plannedDay.id).toArray()
        expect(clones).toHaveLength(1)
        expect(clones[0]).toMatchObject({
          title: 'Prendre médicaments',
          isRoutine: false,
          sourceRoutineId: routineTaskId,
          timeBlockId,
          status: 'inbox',
        })
      })
      // La Routine source reste au Dépôt, jamais consommée par l'instanciation.
      expect(await db.tasks.get(routineTaskId)).toMatchObject({ isRoutine: true })
    })

    it('n’instancie pas de second clone quand la même date est réassignée au même modèle (idempotence)', async () => {
      const { dayTemplateId } = await seedRoutineTemplate()
      const plannedDayId = crypto.randomUUID()
      await db.plannedDays.add({ id: plannedDayId, date: '2026-07-06', dayTemplateId })

      render(<WeekView />)
      const mondayRow = (await screen.findByText('Lundi 06/07')).closest('li.week-view__day')
      fireEvent.change(within(mondayRow).getByLabelText('Journée type'), { target: { value: dayTemplateId } })
      fireEvent.click(within(mondayRow).getByRole('button', { name: 'Assigner' }))

      // Une journée est déjà planifiée à cette date : confirmation demandée.
      const dialog = document.querySelector('.week-view__assign-dialog')
      await waitFor(() => expect(within(dialog).getByRole('button', { name: 'Confirmer' })).toBeInTheDocument())
      fireEvent.click(within(dialog).getByRole('button', { name: 'Confirmer' }))

      await waitFor(async () => {
        const clones = await db.tasks.where('plannedDayId').equals(plannedDayId).toArray()
        expect(clones).toHaveLength(1)
      })
    })

    it('instancie un clone pour chaque date dupliquée sur la semaine suivante', async () => {
      const { dayTemplateId, timeBlockId, routineTaskId } = await seedRoutineTemplate()
      await db.plannedDays.add({ id: crypto.randomUUID(), date: '2026-07-06', dayTemplateId })

      render(<WeekView />)
      await screen.findByText('Lundi 06/07')
      fireEvent.click(screen.getByRole('button', { name: 'Dupliquer sur la semaine suivante' }))

      await waitFor(async () => {
        const nextMonday = await db.plannedDays.where('date').equals('2026-07-13').first()
        expect(nextMonday).toBeDefined()
        const clones = await db.tasks.where('plannedDayId').equals(nextMonday.id).toArray()
        expect(clones).toHaveLength(1)
        expect(clones[0]).toMatchObject({ sourceRoutineId: routineTaskId, timeBlockId, isRoutine: false })
      })
    })

    it('n’instancie pas de Routine attachée à une Plage archivée (Story 6.1, soft delete)', async () => {
      const dayTemplateId = crypto.randomUUID()
      await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })
      const timeBlockId = crypto.randomUUID()
      await db.timeBlocks.add({
        id: timeBlockId,
        dayTemplateId,
        categoryId: null,
        startTime: '09:00',
        endTime: '10:00',
        archived: true,
      })
      const routineTaskId = crypto.randomUUID()
      await db.tasks.add({
        id: routineTaskId,
        title: 'Prendre médicaments',
        status: 'inbox',
        createdAt: new Date().toISOString(),
        isRoutine: true,
        plannedDayId: UNASSIGNED_PLANNED_DAY_ID,
        timeBlockId: null,
        checklist: [],
      })
      await db.templateRoutines.add({ id: crypto.randomUUID(), timeBlockId, taskId: routineTaskId })

      render(<WeekView />)
      const mondayRow = (await screen.findByText('Lundi 06/07')).closest('li.week-view__day')
      fireEvent.change(within(mondayRow).getByLabelText('Journée type'), { target: { value: dayTemplateId } })
      fireEvent.click(within(mondayRow).getByRole('button', { name: 'Assigner' }))

      await waitFor(async () => {
        const plannedDay = await db.plannedDays.where('date').equals('2026-07-06').first()
        expect(plannedDay).toBeDefined()
      })
      const plannedDay = await db.plannedDays.where('date').equals('2026-07-06').first()
      expect(await db.tasks.where('plannedDayId').equals(plannedDay.id).count()).toBe(0)
    })

    it("un clone (sourceRoutineId défini) n'est jamais renvoyé au Dépôt par la branche existingNext de performDuplicate (revue du 2026-08-12)", async () => {
      const dayTemplateId = crypto.randomUUID()
      const otherId = crypto.randomUUID()
      await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })
      await db.dayTemplates.add({ id: otherId, name: 'Week-end' })
      // Lundi de la semaine SOURCE vide : la duplication va donc ARCHIVER le
      // lundi de la semaine CIBLE (déjà planifié), déclenchant la branche
      // `existingNext` — mercredi porte une affectation pour que la semaine
      // source ne soit pas jugée totalement vide.
      await db.plannedDays.add({ id: crypto.randomUUID(), date: '2026-07-08', dayTemplateId })
      const existingNextMondayId = crypto.randomUUID()
      await db.plannedDays.add({ id: existingNextMondayId, date: '2026-07-13', dayTemplateId: otherId })
      const cloneId = crypto.randomUUID()
      await db.tasks.add({
        id: cloneId,
        title: 'Prendre médicaments',
        status: 'inbox',
        createdAt: new Date().toISOString(),
        isRoutine: false,
        sourceRoutineId: crypto.randomUUID(),
        plannedDayId: existingNextMondayId,
        timeBlockId: null,
        checklist: [],
      })

      render(<WeekView />)
      await screen.findByText('Lundi 06/07')
      fireEvent.click(screen.getByRole('button', { name: 'Dupliquer sur la semaine suivante' }))
      const dialog = document.querySelector('.week-view__assign-dialog')
      fireEvent.click(within(dialog).getByRole('button', { name: 'Confirmer' }))

      await waitFor(async () => {
        expect(await db.plannedDays.get(existingNextMondayId)).toMatchObject({ archived: true })
      })
      // Le clone reste attaché au PlannedDay archivé, à son emplacement
      // d'origine — jamais renvoyé au Dépôt comme le serait une tâche normale.
      expect(await db.tasks.get(cloneId)).toMatchObject({
        plannedDayId: existingNextMondayId,
        timeBlockId: null,
      })
    })
  })

  describe('Une Routine ne quitte jamais le Dépôt (Story 6.2, revue round 2)', () => {
    async function seedRoutineInboxTask(title = 'Prendre médicaments') {
      const taskId = crypto.randomUUID()
      await db.tasks.add({
        id: taskId,
        title,
        status: 'inbox',
        createdAt: new Date().toISOString(),
        category: null,
        priority: null,
        categoryId: null,
        plannedDayId: UNASSIGNED_PLANNED_DAY_ID,
        timeBlockId: null,
        checklist: [],
        isRoutine: true,
      })
      return taskId
    }

    it('refuse l’assignation manuelle d’une Routine via le sélecteur accessible', async () => {
      const { plannedDayId, timeBlockId } = await seedPlannedDay({
        date: '2026-07-06',
        templateName: 'Lundi type',
        block: { startTime: '09:00', endTime: '10:00' },
      })
      const taskId = await seedRoutineInboxTask()

      render(<WeekView />)

      const taskRow = (await screen.findByText('Prendre médicaments')).closest('.task-card')
      fireEvent.change(within(taskRow).getByLabelText('Affecter à'), {
        target: { value: `${plannedDayId}::${timeBlockId}` },
      })

      // Laisse le temps à une éventuelle écriture asynchrone de se produire.
      await new Promise((resolve) => setTimeout(resolve, 0))
      const task = await db.tasks.get(taskId)
      expect(task).toMatchObject({ plannedDayId: UNASSIGNED_PLANNED_DAY_ID, timeBlockId: null })
      // Toujours visible dans le Dépôt, jamais dans la plage ciblée.
      expect(await screen.findByText('Prendre médicaments')).toBeInTheDocument()
      // Le refus s'explique : sans message, rien ne le distinguerait d'un
      // succès côté IHM (revue du 2026-08-13).
      expect(await screen.findByText(/cette routine reste dans le dépôt/i)).toBeInTheDocument()
    })

    it('refuse l’assignation manuelle d’une Routine par glisser-déposer', async () => {
      const { plannedDayId } = await seedPlannedDay({
        date: '2026-07-06',
        templateName: 'Lundi type',
        block: { startTime: '09:00', endTime: '10:00' },
      })
      const taskId = await seedRoutineInboxTask()

      render(<WeekView />)

      const blockRow = (
        await screen.findByText(/09:00.*10:00/, { selector: '.week-view__block-time' })
      ).closest('[data-time-block]')
      document.elementFromPoint = () => blockRow

      const taskCard = (await screen.findByText('Prendre médicaments')).closest('.task-card')
      fireEvent.pointerDown(taskCard, { clientX: 0, clientY: 0, pointerId: 1, isPrimary: true })
      fireEvent.pointerMove(taskCard, { clientX: 5, clientY: 120, pointerId: 1, isPrimary: true })
      fireEvent.pointerUp(taskCard, { clientX: 5, clientY: 120, pointerId: 1, isPrimary: true })

      await new Promise((resolve) => setTimeout(resolve, 0))
      const task = await db.tasks.get(taskId)
      expect(task).toMatchObject({ plannedDayId: UNASSIGNED_PLANNED_DAY_ID, timeBlockId: null })
      expect(plannedDayId).toBeTruthy()
      expect(await screen.findByText(/cette routine reste dans le dépôt/i)).toBeInTheDocument()
    })

    it('n’affiche AUCUN message de refus quand la tâche affectée n’est pas une Routine (le message ne vaut que pour un refus)', async () => {
      const { plannedDayId, timeBlockId } = await seedPlannedDay({
        date: '2026-07-06',
        templateName: 'Lundi type',
        block: { startTime: '09:00', endTime: '10:00' },
      })
      const taskId = crypto.randomUUID()
      await db.tasks.add({
        id: taskId,
        title: 'Tâche normale',
        status: 'inbox',
        createdAt: new Date().toISOString(),
        categoryId: null,
        priority: null,
        plannedDayId: UNASSIGNED_PLANNED_DAY_ID,
        timeBlockId: null,
        checklist: [],
        isRoutine: false,
      })

      render(<WeekView />)

      const taskRow = (await screen.findByText('Tâche normale')).closest('.task-card')
      fireEvent.change(within(taskRow).getByLabelText('Affecter à'), {
        target: { value: `${plannedDayId}::${timeBlockId}` },
      })

      await waitFor(async () => {
        expect(await db.tasks.get(taskId)).toMatchObject({ plannedDayId, timeBlockId })
      })
      expect(screen.queryByText(/cette routine reste dans le dépôt/i)).not.toBeInTheDocument()
    })
  })

  describe('Retrait accessible et réaffectation depuis la Vue Semaine (Story 6.1)', () => {
    it('affiche un bouton « Retirer » fonctionnel pour une tâche « Jour entier » (timeBlockId null)', async () => {
      const { plannedDayId } = await seedPlannedDay({ date: '2026-07-06', templateName: 'Jour libre' })
      const taskId = crypto.randomUUID()
      await db.tasks.add({
        id: taskId,
        title: 'Tâche jour entier',
        status: 'planned',
        createdAt: new Date().toISOString(),
        plannedDayId,
        timeBlockId: null,
      })

      render(<WeekView />)

      const taskCard = (await screen.findByText('Tâche jour entier')).closest('.task-card')
      fireEvent.click(within(taskCard).getByRole('button', { name: 'Retirer' }))

      await waitFor(async () => {
        const task = await db.tasks.get(taskId)
        expect(task).toMatchObject({ plannedDayId: UNASSIGNED_PLANNED_DAY_ID, timeBlockId: null })
      })
    })

    it('propose aussi le sélecteur de réaffectation à côté du bouton « Retirer » pour une tâche « Jour entier »', async () => {
      const { plannedDayId, timeBlockId } = await seedPlannedDay({
        date: '2026-07-06',
        templateName: 'Lundi type',
        block: { startTime: '09:00', endTime: '10:00' },
      })
      const taskId = crypto.randomUUID()
      await db.tasks.add({
        id: taskId,
        title: 'Tâche jour entier',
        status: 'planned',
        createdAt: new Date().toISOString(),
        plannedDayId,
        timeBlockId: null,
      })

      render(<WeekView />)

      const taskCard = (await screen.findByText('Tâche jour entier')).closest('.task-card')
      expect(within(taskCard).getByRole('button', { name: 'Retirer' })).toBeInTheDocument()

      fireEvent.change(within(taskCard).getByLabelText('Affecter à'), {
        target: { value: `${plannedDayId}::${timeBlockId}` },
      })

      await waitFor(async () => {
        const task = await db.tasks.get(taskId)
        expect(task).toMatchObject({ plannedDayId, timeBlockId })
      })
    })

    it('ne propose aucun bouton « Retirer » pour une tâche affectée à une plage précise dans la section « Tâches sans plage horaire »', async () => {
      // Cas de la tâche "mal aiguillée" (plage d'un autre modèle) : elle a un
      // timeBlockId réel, donc `isAssignedToBlock` est vrai — pas de sélecteur,
      // mais elle reste retirable puisque son plannedDayId, lui, est réel.
      const { timeBlockId: foreignBlockId } = await seedPlannedDay({
        date: '2026-07-07',
        templateName: 'Modèle du mardi',
        block: { startTime: '08:00', endTime: '09:00' },
      })
      const { plannedDayId } = await seedPlannedDay({
        date: '2026-07-08',
        templateName: 'Modèle du mercredi',
        block: { startTime: '10:00', endTime: '11:00' },
      })
      await db.tasks.add({
        id: crypto.randomUUID(),
        title: 'Tâche mal aiguillée',
        status: 'planned',
        createdAt: new Date().toISOString(),
        plannedDayId,
        timeBlockId: foreignBlockId,
      })

      render(<WeekView />)

      const taskCard = (await screen.findByText('Tâche mal aiguillée')).closest('.task-card')
      expect(within(taskCard).getByRole('button', { name: 'Retirer' })).toBeInTheDocument()
      expect(within(taskCard).queryByLabelText('Affecter à')).not.toBeInTheDocument()
    })

    it("n'applique aria-busy et ne désactive que la tâche en cours de retrait, pas les autres tâches sans plage horaire", async () => {
      const { plannedDayId } = await seedPlannedDay({ date: '2026-07-06', templateName: 'Jour libre' })
      const taskAId = crypto.randomUUID()
      const taskBId = crypto.randomUUID()
      await db.tasks.bulkAdd([
        {
          id: taskAId,
          title: 'Tâche A',
          status: 'planned',
          createdAt: new Date().toISOString(),
          plannedDayId,
          timeBlockId: null,
        },
        {
          id: taskBId,
          title: 'Tâche B',
          status: 'planned',
          createdAt: new Date().toISOString(),
          plannedDayId,
          timeBlockId: null,
        },
      ])
      let resolveUpdate
      vi.spyOn(db.tasks, 'update').mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveUpdate = resolve
          }),
      )

      render(<WeekView />)

      const taskACard = (await screen.findByText('Tâche A')).closest('.task-card')
      const taskBCard = (await screen.findByText('Tâche B')).closest('.task-card')
      fireEvent.click(within(taskACard).getByRole('button', { name: 'Retirer' }))

      expect(taskACard).toHaveAttribute('aria-busy', 'true')
      expect(taskBCard).not.toHaveAttribute('aria-busy', 'true')
      expect(within(taskBCard).getByRole('button', { name: 'Retirer' })).not.toHaveAttribute(
        'aria-disabled',
        'true',
      )

      resolveUpdate()
      await waitFor(() => expect(taskACard).not.toHaveAttribute('aria-busy', 'true'))
    })

    it('affiche un message d’erreur si le retrait échoue et relâche le verrou', async () => {
      const { plannedDayId } = await seedPlannedDay({ date: '2026-07-06', templateName: 'Jour libre' })
      await db.tasks.add({
        id: crypto.randomUUID(),
        title: 'Tâche jour entier',
        status: 'planned',
        createdAt: new Date().toISOString(),
        plannedDayId,
        timeBlockId: null,
      })
      vi.spyOn(db.tasks, 'update').mockRejectedValueOnce(new Error('boom'))

      render(<WeekView />)

      const taskCard = (await screen.findByText('Tâche jour entier')).closest('.task-card')
      fireEvent.click(within(taskCard).getByRole('button', { name: 'Retirer' }))

      expect(await screen.findByRole('alert')).toHaveTextContent(/impossible de retirer/i)
      expect(taskCard).not.toHaveAttribute('aria-busy', 'true')
      expect(within(taskCard).getByRole('button', { name: 'Retirer' })).not.toHaveAttribute(
        'aria-disabled',
        'true',
      )
    })
  })

  describe('Soft delete des Journées Types et Plages Horaires (Story 6.1)', () => {
    it('n’offre plus une journée type archivée dans le sélecteur d’assignation', async () => {
      const activeId = crypto.randomUUID()
      const archivedId = crypto.randomUUID()
      await db.dayTemplates.bulkAdd([
        { id: activeId, name: 'Télétravail' },
        { id: archivedId, name: 'Ancien modèle', archived: true },
      ])

      render(<WeekView />)
      const mondayRow = (await screen.findByText('Lundi 06/07')).closest('li.week-view__day')
      const select = within(mondayRow).getByLabelText('Journée type')

      expect(within(select).getByText('Télétravail')).toBeInTheDocument()
      expect(within(select).queryByText('Ancien modèle')).not.toBeInTheDocument()
    })

    it('affiche une journée dont le plannedDay est archivé comme non planifiée', async () => {
      const dayTemplateId = crypto.randomUUID()
      await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })
      await db.plannedDays.add({ id: crypto.randomUUID(), date: '2026-07-06', dayTemplateId, archived: true })

      render(<WeekView />)

      const mondayRow = (await screen.findByText('Lundi 06/07')).closest('li.week-view__day')
      expect(await within(mondayRow).findByText('Aucune journée planifiée')).toBeInTheDocument()
      // Le modèle reste proposable dans le sélecteur d'assignation de CE jour
      // (il n'est pas lui-même archivé) — seul l'affichage "jour planifié"
      // doit avoir disparu.
      expect(
        within(mondayRow).queryByText('Télétravail', { selector: '.week-view__day-template' }),
      ).not.toBeInTheDocument()
    })

    it('n’offre plus une plage horaire archivée dans le sélecteur accessible, mais garde les autres plages du même jour', async () => {
      const dayTemplateId = crypto.randomUUID()
      await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })
      const activeBlockId = crypto.randomUUID()
      const archivedBlockId = crypto.randomUUID()
      await db.timeBlocks.bulkAdd([
        { id: activeBlockId, dayTemplateId, categoryId: null, startTime: '09:00', endTime: '10:00' },
        { id: archivedBlockId, dayTemplateId, categoryId: null, startTime: '14:00', endTime: '15:00', archived: true },
      ])
      await db.plannedDays.add({ id: crypto.randomUUID(), date: '2026-07-06', dayTemplateId })
      const taskId = await seedInboxTask('Tâche à affecter')

      render(<WeekView />)
      const taskCard = (await screen.findByText('Tâche à affecter')).closest('.task-card')
      const select = within(taskCard).getByLabelText('Affecter à')

      expect(within(select).getByText(/09:00.*10:00/)).toBeInTheDocument()
      expect(within(select).queryByText(/14:00.*15:00/)).not.toBeInTheDocument()

      fireEvent.change(select, {
        target: { value: within(select).getByText(/09:00.*10:00/).getAttribute('value') },
      })
      await waitFor(async () => {
        const task = await db.tasks.get(taskId)
        expect(task).toMatchObject({ timeBlockId: activeBlockId })
      })
    })

    it('replanifie une date dont la journée est archivée en créant une NOUVELLE ligne active', async () => {
      const teletravailId = crypto.randomUUID()
      const weekendId = crypto.randomUUID()
      await db.dayTemplates.bulkAdd([
        { id: teletravailId, name: 'Télétravail' },
        { id: weekendId, name: 'Week-end' },
      ])
      const archivedId = crypto.randomUUID()
      await db.plannedDays.add({
        id: archivedId,
        date: '2026-07-06',
        dayTemplateId: teletravailId,
        archived: true,
      })

      render(<WeekView />)
      const mondayRow = (await screen.findByText('Lundi 06/07')).closest('li.week-view__day')
      // Une ligne archivée ne compte pas comme une planification : aucune
      // confirmation d'écrasement n'est demandée, l'assignation est directe.
      await within(mondayRow).findByText('Aucune journée planifiée')
      fireEvent.change(within(mondayRow).getByLabelText('Journée type'), {
        target: { value: weekendId },
      })
      fireEvent.click(within(mondayRow).getByRole('button', { name: 'Assigner' }))

      await waitFor(async () => {
        const rows = await db.plannedDays.where('date').equals('2026-07-06').toArray()
        expect(rows).toHaveLength(2)
      })
      // La ligne archivée garde son id, son `archived` ET son `dayTemplateId` :
      // le `.put()` non filtré la ressuscitait silencieusement en écrasant les
      // deux derniers, détruisant l'historique qu'elle existe pour préserver.
      expect(await db.plannedDays.get(archivedId)).toMatchObject({
        archived: true,
        dayTemplateId: teletravailId,
      })
      const active = (await db.plannedDays.toArray()).find((row) => !row.archived)
      expect(active).toMatchObject({ date: '2026-07-06', dayTemplateId: weekendId })
      expect(active.id).not.toBe(archivedId)
      expect(
        await within(mondayRow).findByText('Week-end', { selector: '.week-view__day-template' }),
      ).toBeInTheDocument()
    })

    it('ne laisse jamais deux journées ACTIVES sur une même date, malgré la perte de l’index unique', async () => {
      // C'est l'invariant que `&date` garantissait au niveau du schéma jusqu'en
      // v11 et que la v12 confie à l'applicatif : la lecture d'`upsertPlannedDay`
      // se fait DANS sa transaction et réutilise l'id de la ligne active
      // existante. Rien d'autre ne pinne cet invariant depuis que le test
      // `rejects a second plannedDay for a date that is already planned` a été
      // inversé dans db.test.js.
      const teletravailId = crypto.randomUUID()
      const weekendId = crypto.randomUUID()
      await db.dayTemplates.bulkAdd([
        { id: teletravailId, name: 'Télétravail' },
        { id: weekendId, name: 'Week-end' },
      ])
      const initialId = crypto.randomUUID()
      await db.plannedDays.add({ id: initialId, date: '2026-07-06', dayTemplateId: teletravailId })

      render(<WeekView />)
      const mondayRow = (await screen.findByText('Lundi 06/07')).closest('li.week-view__day')
      await within(mondayRow).findByText('Télétravail', { selector: '.week-view__day-template' })

      // Réassignation sur une date DÉJÀ planifiée : une confirmation d'écrasement
      // est demandée, contrairement au cas de la ligne archivée ci-dessus.
      fireEvent.change(within(mondayRow).getByLabelText('Journée type'), {
        target: { value: weekendId },
      })
      fireEvent.click(within(mondayRow).getByRole('button', { name: 'Assigner' }))
      fireEvent.click(await screen.findByRole('button', { name: 'Confirmer' }))

      await waitFor(async () => {
        const rows = await db.plannedDays.where('date').equals('2026-07-06').toArray()
        const actives = rows.filter((row) => !row.archived)
        expect(actives).toHaveLength(1)
        // La ligne active est RÉUTILISÉE, pas doublée : même id, modèle mis à jour.
        expect(actives[0]).toMatchObject({ id: initialId, dayTemplateId: weekendId })
      })
      expect(await db.plannedDays.count()).toBe(1)
    })

    it('traite une semaine source entièrement archivée comme vide, sans recopier ses modèles en avant', async () => {
      const dayTemplateId = crypto.randomUUID()
      await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })
      await db.plannedDays.bulkAdd([
        { id: crypto.randomUUID(), date: '2026-07-06', dayTemplateId },
        { id: crypto.randomUUID(), date: '2026-07-08', dayTemplateId },
      ])

      render(<WeekView />)
      await screen.findByText('Lundi 06/07')
      const duplicateButton = screen.getByRole('button', { name: 'Dupliquer sur la semaine suivante' })
      await waitFor(() => expect(duplicateButton).not.toBeDisabled())

      // Les deux journées sont supprimées (archivées) juste avant le clic, donc
      // après le dernier rendu : le snapshot `useLiveQuery` que lit la garde
      // d'IHM les croit encore actives — même situation qu'un second onglet qui
      // aurait vidé la semaine entre-temps. C'est donc la relecture DANS la
      // transaction qui doit trancher.
      await db.plannedDays.toCollection().modify({ archived: true })
      fireEvent.click(duplicateButton)

      expect(await screen.findByRole('alert')).toHaveTextContent(
        /aucune journée planifiée cette semaine à dupliquer/i,
      )
      // Aucune ligne créée sur la semaine suivante : sans le filtre, le
      // `dayTemplateId` de lignes archivées y était recopié en ligne ACTIVE.
      const rows = await db.plannedDays.toArray()
      expect(rows).toHaveLength(2)
      expect(rows.every((row) => row.archived)).toBe(true)
    })

    it('renvoie une tâche déjà terminée d’une plage archivée vers « Tâches sans plage horaire », sans toucher à son timeBlockId', async () => {
      const dayTemplateId = crypto.randomUUID()
      await db.dayTemplates.add({ id: dayTemplateId, name: 'Télétravail' })
      const archivedBlockId = crypto.randomUUID()
      await db.timeBlocks.add({
        id: archivedBlockId,
        dayTemplateId,
        categoryId: null,
        startTime: '09:00',
        endTime: '10:00',
        archived: true,
      })
      const plannedDayId = crypto.randomUUID()
      await db.plannedDays.add({ id: plannedDayId, date: '2026-07-06', dayTemplateId })
      const completedTaskId = crypto.randomUUID()
      await db.tasks.add({
        id: completedTaskId,
        title: 'Rapport déjà rendu',
        status: 'completed',
        createdAt: new Date().toISOString(),
        plannedDayId,
        timeBlockId: archivedBlockId,
      })

      render(<WeekView />)
      const taskEl = await screen.findByText('Rapport déjà rendu')
      const mondayRow = taskEl.closest('li.week-view__day')
      expect(within(mondayRow).getByText('Tâches sans plage horaire')).toBeInTheDocument()

      const task = await db.tasks.get(completedTaskId)
      expect(task).toMatchObject({ plannedDayId, timeBlockId: archivedBlockId, status: 'completed' })
    })
  })
})
