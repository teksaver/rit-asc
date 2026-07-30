import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react'
import { WeekView } from './WeekView'
import { db } from '../db'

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
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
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
    expect(screen.getByText('Télétravail')).toBeInTheDocument()
    expect(screen.getByText(/10:00.*11:00/)).toBeInTheDocument()
    expect(screen.getByText('Deep Work')).toBeInTheDocument()
  })

  it('n’inclut que les journées de la semaine courante (borne Dexie between)', async () => {
    await seedPlannedDay({ date: '2026-07-08', templateName: 'DansLaSemaine' })
    await seedPlannedDay({ date: '2026-07-20', templateName: 'SemaineSuivante' })

    render(<WeekView />)

    expect(await screen.findByText('DansLaSemaine')).toBeInTheDocument()
    expect(screen.queryByText('SemaineSuivante')).not.toBeInTheDocument()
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
      const nextButton = screen.getByRole('button', { name: /semaine suivante/i })
      const todayButton = screen.getByRole('button', { name: /aujourd'hui/i })

      expect(previousButton).toBeDisabled()
      expect(nextButton).not.toBeDisabled()
      expect(todayButton).toBeDisabled()
    })

    it('calcule la semaine suivante à l’affichage sans écrire en base (AD-2)', async () => {
      render(<WeekView />)
      await screen.findByRole('heading', { name: 'Semaine du 06/07 au 12/07' })
      const countBefore = await db.plannedDays.count()

      fireEvent.click(screen.getByRole('button', { name: /semaine suivante/i }))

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
      const nextButton = screen.getByRole('button', { name: /semaine suivante/i })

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
      const nextButton = screen.getByRole('button', { name: /semaine suivante/i })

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

      fireEvent.click(screen.getByRole('button', { name: /semaine suivante/i }))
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

      fireEvent.click(screen.getByRole('button', { name: /semaine suivante/i }))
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

      fireEvent.click(screen.getByRole('button', { name: /semaine suivante/i }))
      const todayButton = await screen.findByRole('button', { name: /aujourd'hui/i })
      todayButton.focus()

      fireEvent.click(todayButton)

      const heading = await screen.findByRole('heading', { name: 'Semaine du 06/07 au 12/07' })
      expect(heading).toHaveFocus()
    })

    it('déplace le focus sur l\'en-tête quand « Semaine précédente » redevient désactivé', async () => {
      render(<WeekView />)
      await screen.findByRole('heading', { name: 'Semaine du 06/07 au 12/07' })

      fireEvent.click(screen.getByRole('button', { name: /semaine suivante/i }))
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
      const nextButton = screen.getByRole('button', { name: /semaine suivante/i })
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
})
