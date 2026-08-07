import { useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { db } from '../db'
import { useTodayISO } from '../hooks/useTodayISO'
import { addDays, getWeekRange, parseISODate } from '../services/weekRange'
import { TaskListItem } from './TaskListItem'
import './WeekView.css'

const WEEKDAY_FORMATTER = new Intl.DateTimeFormat('fr-FR', { weekday: 'long' })
const DAY_MONTH_FORMATTER = new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: '2-digit' })
// Horizon de planification à moyen terme (issue #4) : la navigation ne va jamais
// au-delà de S+4, ni jamais dans le passé (AD amnésie bienveillante).
const MAX_WEEKS_FORWARD = 4

function formatDayLabel(isoDate) {
  const date = parseISODate(isoDate)
  const weekday = WEEKDAY_FORMATTER.format(date)
  const capitalizedWeekday = weekday.charAt(0).toUpperCase() + weekday.slice(1)
  return `${capitalizedWeekday} ${DAY_MONTH_FORMATTER.format(date)}`
}

function sortByStartTime(a, b) {
  return a.startTime < b.startTime ? -1 : a.startTime > b.startTime ? 1 : 0
}

export function WeekView() {
  // Bornes de navigation : entièrement réactives à l'horloge réelle via
  // `useTodayISO` (se rafraîchit à minuit / reprise de visibilité, cf. le même
  // hook dans `TodayView`). La position affichée (`baseDateISO`), elle, reste un
  // état utilisateur figé jusqu'au prochain clic — c'est volontaire (AD-2 : on
  // ne réaffiche jamais la vue toute seule), mais cela veut dire que si minuit
  // passe pendant que l'utilisateur regarde « aujourd'hui », les bornes
  // avancent sans que la semaine affichée ne bouge d'elle-même.
  const todayISO = useTodayISO()
  const currentMondayISO = getWeekRange(todayISO).mondayISO
  const maxMondayISO = addDays(currentMondayISO, MAX_WEEKS_FORWARD * 7)

  // Semaine affichée : purement calculatoire (AD-2), jamais persistée. Naviguer
  // ne déclenche aucune écriture Dexie, seules les bornes de la useLiveQuery
  // changent pour re-lire ce qui existe déjà en base.
  const [baseDateISO, setBaseDateISO] = useState(todayISO)
  const { mondayISO, sundayISO, dates } = getWeekRange(baseDateISO)

  const isCurrentWeek = mondayISO === currentMondayISO
  const isMaxWeek = mondayISO === maxMondayISO
  // La vue Planification n'assigne que sur la semaine courante, plus S+1 via son
  // bouton de duplication : au-delà, y renvoyer l'utilisateur est une impasse.
  // L'assignation directe depuis cette vue arrive avec la story 5.3.
  const isPlannableFromPlanningView = isCurrentWeek || mondayISO === addDays(currentMondayISO, 7)

  // A11Y : un bouton désactivé perd le focus (rendu au <body>) dès que React
  // commite l'attribut `disabled`, avant même qu'un effet ne s'exécute. On capture
  // donc l'élément actif à l'instant du clic (dans le handler, pas dans l'updater
  // ni dans l'effet), puis on ne rapatrie le focus sur l'en-tête, une fois le
  // rendu commité, que si ce contrôle vient réellement de se désactiver — repéré
  // en comparant les bornes commitées d'un rendu à l'autre plutôt qu'en prédisant
  // l'effet d'un clic à l'avance.
  const headingRef = useRef(null)
  const previousButtonRef = useRef(null)
  const nextButtonRef = useRef(null)
  const todayButtonRef = useRef(null)
  const lastActiveElementRef = useRef(null)
  const previousBoundsRef = useRef({ isCurrentWeek, isMaxWeek })

  // Le clamp vit à l'intérieur du updater fonctionnel (relit `previous`, pas la
  // fermeture de rendu) : deux clics qui s'exécutent avant qu'un re-rendu ne
  // commite ne peuvent donc pas faire dériver `baseDateISO` au-delà des bornes.
  const goToPreviousWeek = () => {
    lastActiveElementRef.current = document.activeElement
    setBaseDateISO((previous) =>
      getWeekRange(previous).mondayISO === currentMondayISO ? previous : addDays(previous, -7),
    )
  }
  const goToNextWeek = () => {
    lastActiveElementRef.current = document.activeElement
    setBaseDateISO((previous) =>
      getWeekRange(previous).mondayISO === maxMondayISO ? previous : addDays(previous, 7),
    )
  }
  const goToToday = () => {
    lastActiveElementRef.current = document.activeElement
    setBaseDateISO((previous) => (getWeekRange(previous).mondayISO === currentMondayISO ? previous : todayISO))
  }

  useEffect(() => {
    const { isCurrentWeek: wasCurrentWeek, isMaxWeek: wasMaxWeek } = previousBoundsRef.current
    const activeElement = lastActiveElementRef.current
    const justDisabledPrevious =
      isCurrentWeek && !wasCurrentWeek && activeElement === previousButtonRef.current
    const justDisabledToday = isCurrentWeek && !wasCurrentWeek && activeElement === todayButtonRef.current
    const justDisabledNext = isMaxWeek && !wasMaxWeek && activeElement === nextButtonRef.current
    if (justDisabledPrevious || justDisabledToday || justDisabledNext) {
      headingRef.current?.focus()
    }
    previousBoundsRef.current = { isCurrentWeek, isMaxWeek }
  }, [isCurrentWeek, isMaxWeek])

  // Vue en lecture seule : on lit la semaine déjà stockée dans Dexie (AD-1).
  // La borne est inclusive des deux côtés (lundi → dimanche compris).
  const plannedDays = useLiveQuery(
    () => db.plannedDays.where('date').between(mondayISO, sundayISO, true, true).toArray(),
    [mondayISO, sundayISO],
  )
  const dayTemplates = useLiveQuery(() => db.dayTemplates.toArray(), [])
  const timeBlocks = useLiveQuery(() => db.timeBlocks.toArray(), [])
  const categories = useLiveQuery(() => db.categories.toArray(), [])
  // Bornée aux `plannedDayId` de la semaine affichée (pas tout l'historique des
  // tâches planifiées) : évite de charger en mémoire des tâches d'autres semaines
  // et de les re-filtrer à chaque bloc/jour rendu.
  const plannedTasks = useLiveQuery(() => {
    if (!plannedDays) return undefined
    const plannedDayIds = plannedDays.map((plannedDay) => plannedDay.id)
    return plannedDayIds.length === 0
      ? []
      : db.tasks.where('plannedDayId').anyOf(plannedDayIds).toArray()
  }, [plannedDays])

  const isLoading =
    plannedDays === undefined ||
    dayTemplates === undefined ||
    timeBlocks === undefined ||
    categories === undefined ||
    plannedTasks === undefined

  const dayTemplatesById = (dayTemplates ?? []).reduce((acc, template) => {
    acc[template.id] = template
    return acc
  }, {})
  const categoriesById = (categories ?? []).reduce((acc, category) => {
    acc[category.id] = category
    return acc
  }, {})
  const plannedDaysByDate = (plannedDays ?? []).reduce((acc, plannedDay) => {
    acc[plannedDay.date] = plannedDay
    return acc
  }, {})
  // Tâches groupées par jour planifié : chaque bloc ne filtre plus que sur les
  // tâches de SON jour (au lieu de la semaine entière) pour l'affectation aux blocs.
  const tasksByPlannedDayId = (plannedTasks ?? []).reduce((acc, task) => {
    ;(acc[task.plannedDayId] ??= []).push(task)
    return acc
  }, {})

  const hasAnyPlannedDay = (plannedDays ?? []).length > 0

  return (
    <div className="week-view">
      <div className="week-view__header">
        <div className="week-view__title-group">
          <button
            type="button"
            ref={previousButtonRef}
            className="week-view__nav-button"
            aria-label="Semaine précédente"
            disabled={isCurrentWeek}
            onClick={goToPreviousWeek}
          >
            <ChevronLeft size={20} aria-hidden="true" />
          </button>
          <h2 className="week-view__heading" ref={headingRef} tabIndex={-1}>
            Semaine du {DAY_MONTH_FORMATTER.format(parseISODate(mondayISO))} au{' '}
            {DAY_MONTH_FORMATTER.format(parseISODate(sundayISO))}
          </h2>
          <button
            type="button"
            ref={nextButtonRef}
            className="week-view__nav-button"
            aria-label="Semaine suivante"
            disabled={isMaxWeek}
            onClick={goToNextWeek}
          >
            <ChevronRight size={20} aria-hidden="true" />
          </button>
        </div>
        <div className="week-view__actions">
          <button
            type="button"
            ref={todayButtonRef}
            className="week-view__today-button"
            disabled={isCurrentWeek}
            onClick={goToToday}
          >
            Aujourd'hui
          </button>
          <button
            type="button"
            className="week-view__export"
            disabled={isLoading}
            onClick={() => window.print()}
          >
            Exporter
          </button>
        </div>
      </div>

      {isLoading && (
        <p className="week-view__loading" aria-live="polite">
          Chargement de votre semaine…
        </p>
      )}

      {!isLoading && !hasAnyPlannedDay && (
        <p className="week-view__empty" aria-live="polite">
          {isPlannableFromPlanningView
            ? "Aucune journée n'est planifiée cette semaine. Rendez-vous dans la Planification pour organiser vos journées."
            : "Aucune journée n'est planifiée cette semaine."}
        </p>
      )}

      {!isLoading && (
        <ol className="week-view__days">
          {dates.map((date) => {
            const plannedDay = plannedDaysByDate[date]
            const template = plannedDay ? dayTemplatesById[plannedDay.dayTemplateId] : null
            const dayBlocks = plannedDay
              ? [...timeBlocks]
                  .filter((block) => block.dayTemplateId === plannedDay.dayTemplateId)
                  .sort(sortByStartTime)
              : []
            const dayTasks = plannedDay ? (tasksByPlannedDayId[plannedDay.id] ?? []) : []
            const dayBlockIds = new Set(dayBlocks.map((block) => block.id))
            const orphanTasks = dayTasks.filter((task) => !dayBlockIds.has(task.timeBlockId))

            return (
              <li key={date} className="week-view__day">
                <h3 className="week-view__day-label">{formatDayLabel(date)}</h3>

                {!plannedDay && <p className="week-view__day-empty">Aucune journée planifiée</p>}

                {plannedDay && (
                  <div className="week-view__day-body">
                    <p className="week-view__day-template">
                      {template ? template.name : 'Modèle supprimé'}
                    </p>
                    {dayBlocks.length === 0 ? (
                      <p className="week-view__day-empty">Aucune plage horaire</p>
                    ) : (
                      <ul className="week-view__blocks">
                        {dayBlocks.map((block) => {
                          const category = categoriesById[block.categoryId]
                          const blockTasks = dayTasks.filter((task) => task.timeBlockId === block.id)
                          return (
                            <li key={block.id} className="week-view__block">
                              <div className="week-view__block-header">
                                <span className="week-view__block-time">
                                  {block.startTime} – {block.endTime}
                                </span>
                                {category && (
                                  <span className="week-view__block-category">{category.name}</span>
                                )}
                              </div>
                              {blockTasks.length > 0 && (
                                <ul className="week-view__block-tasks">
                                  {blockTasks.map((task) => (
                                    <TaskListItem key={task.id} task={task} />
                                  ))}
                                </ul>
                              )}
                            </li>
                          )
                        })}
                      </ul>
                    )}
                    {orphanTasks.length > 0 && (
                      <div className="week-view__day-orphaned">
                        <p className="week-view__day-orphaned-heading">Tâches sans plage horaire</p>
                        <ul className="week-view__block-tasks">
                          {orphanTasks.map((task) => (
                            <TaskListItem key={task.id} task={task} />
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}
              </li>
            )
          })}
        </ol>
      )}
    </div>
  )
}
