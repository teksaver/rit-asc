import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import { db, UNASSIGNED_PLANNED_DAY_ID } from '../db'
import { useIsMounted } from '../hooks/useIsMounted'
import { useMediaQuery } from '../hooks/useMediaQuery'
import { useTodayISO } from '../hooks/useTodayISO'
import { instantiateRoutineClones, ROUTINE_STAYS_IN_DEPOT_MSG } from '../services/routines'
import { addDays, getWeekRange, parseISODate } from '../services/weekRange'
import { TaskCard } from './TaskCard'
import { TaskListItem } from './TaskListItem'
import './WeekView.css'

// Clé composite `${plannedDayId}::${timeBlockId}` posée sur chaque cible de
// dépose (jour et bloc). Nécessaire car les blocs appartiennent à un
// dayTemplate, pas à un jour précis : le même `timeBlockId` peut apparaître
// plusieurs fois dans la semaine (même modèle utilisé sur plusieurs jours).
// Le suffixe vide (`${plannedDayId}::`) désigne une dépose sur le jour lui-même
// (pas de plage horaire précise) ; `closest('[data-time-block]')` remonte au
// jour uniquement quand la dépose n'a touché aucun bloc imbriqué.
function dropKeyFor(plannedDayId, timeBlockId = '') {
  return `${plannedDayId}::${timeBlockId}`
}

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
  // Un seul rendu du Dépôt à la fois (panneau desktop OU tiroir mobile) :
  // jamais les deux, pour ne pas dupliquer les id de <select> de TaskCard.
  const isDesktopDepot = useMediaQuery('(min-width: 720px)')
  const currentMondayISO = getWeekRange(todayISO).mondayISO
  const maxMondayISO = addDays(currentMondayISO, MAX_WEEKS_FORWARD * 7)

  // Semaine affichée : purement calculatoire (AD-2), jamais persistée. Naviguer
  // ne déclenche aucune écriture Dexie, seules les bornes de la useLiveQuery
  // changent pour re-lire ce qui existe déjà en base.
  const [baseDateISO, setBaseDateISO] = useState(todayISO)
  const { mondayISO, sundayISO, dates } = getWeekRange(baseDateISO)

  const isCurrentWeek = mondayISO === currentMondayISO
  const isMaxWeek = mondayISO === maxMondayISO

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
  const depotDialogRef = useRef(null)
  const depotHeadingRef = useRef(null)
  const errorBannerRef = useRef(null)

  // Dépôt (Story 5.2) : affectation d'une tâche à un jour/plage de la semaine
  // affichée, par glisser-déposer ou via le sélecteur accessible de TaskCard.
  // Le verrou est scopé par taskId (Story 5.3) : affecter une tâche ne bloque
  // plus les autres cartes du Dépôt pendant que sa propre écriture Dexie est
  // en vol.
  const [pendingTaskIds, setPendingTaskIds] = useState(() => new Set())
  const pendingTaskIdsRef = useRef(new Set())
  // L'erreur porte une identité (`key`) et non seulement son libellé : deux
  // affectations concurrentes peuvent maintenant échouer avec le même texte, et
  // React court-circuiterait le re-rendu — le nœud role="alert" ne serait pas
  // remonté, donc pas réannoncé aux lecteurs d'écran.
  const [error, setError] = useState(null)
  const errorSeqRef = useRef(0)
  const [hoveredDropKey, setHoveredDropKey] = useState(null)
  const isMountedRef = useIsMounted()
  // Reflète l'état réel (ouvert/fermé) du tiroir mobile, pour placer la
  // bannière d'erreur (Story 6.1) : les tâches sans plage horaire de la grille
  // peuvent désormais déclencher assignTask/unassignTask depuis EN DEHORS du
  // Dépôt (contrairement aux cartes du Dépôt lui-même, dont l'unique point
  // d'entrée mobile est ce tiroir). `isDesktopDepot` seul ne suffit donc plus :
  // sur mobile, tant que le tiroir est fermé, la bannière doit rester dans le
  // flux principal, sous peine de rester invisible dans un <dialog> fermé.
  const [isDepotOpen, setIsDepotOpen] = useState(false)

  // Assignation de Journée Type et duplication de semaine (Story 5.4, reprend
  // la logique de l'ex-PlanningView). Verrou volontairement global (pas scopé
  // par date comme le Dépôt) : une seule mutation de structure de semaine à la
  // fois, conformément à AD-7. Le verrou est porté par un ref lu
  // synchroniquement et signalé par `aria-disabled`, non par `disabled` : un
  // contrôle réellement désactivé perd le focus clavier au commit.
  const [templateSelections, setTemplateSelections] = useState({})
  const [isAssigning, setIsAssigning] = useState(false)
  const [assigningDate, setAssigningDate] = useState(null)
  const [isDuplicating, setIsDuplicating] = useState(false)
  const [pendingPlanAction, setPendingPlanAction] = useState(null)
  const [planError, setPlanError] = useState(null)
  const planErrorSeqRef = useRef(0)
  const assignDialogRef = useRef(null)
  const assignTriggerRef = useRef(null)
  // Même règle que `pendingTaskIdsRef` plus haut : les gardes de concurrence
  // lisent le ref, jamais l'état. `isPlanBusy` vient de la fermeture de rendu et
  // reste à `false` tant que React n'a pas re-rendu, donc deux clics synchrones
  // passeraient tous les deux, et la seconde écriture doublerait la journée.
  // Ce verrou est d'autant plus indispensable que `plannedDays.date` n'a plus
  // d'index unique depuis la v12 (incompatible avec le soft delete, cf. db.js) :
  // c'est lui, avec la lecture transactionnelle d'`upsertPlannedDay`, qui tient
  // l'unicité de date. L'état ne sert plus qu'à l'affichage (`aria-disabled`,
  // `aria-busy`).
  const isPlanBusyRef = useRef(false)
  const pendingPlanActionRef = useRef(null)
  const isPlanBusy = isAssigning || isDuplicating || pendingPlanAction !== null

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
  // Requête dédiée à la semaine N+1 : la grille affichée ne charge que la
  // semaine courante (ligne ci-dessus), mais la duplication (Story 5.4) doit
  // savoir si la semaine cible porte déjà des affectations, pour proposer la
  // confirmation d'écrasement. Elle ne sert QUE de détection de conflit côté
  // IHM : les `id` écrits sont relus dans la transaction, pas pris ici.
  const nextWeekMondayISO = addDays(mondayISO, 7)
  const nextWeekSundayISO = addDays(sundayISO, 7)
  const nextWeekPlannedDays = useLiveQuery(
    () => db.plannedDays.where('date').between(nextWeekMondayISO, nextWeekSundayISO, true, true).toArray(),
    [nextWeekMondayISO, nextWeekSundayISO],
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
  const inboxTasks = useLiveQuery(
    () => db.tasks.where('[status+plannedDayId]').equals(['inbox', UNASSIGNED_PLANNED_DAY_ID]).toArray(),
    [],
    [],
  )

  const sortedInboxTasks = useMemo(
    () =>
      [...inboxTasks].sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0)),
    [inboxTasks],
  )

  // Le nœud qui portait le focus disparaît avec la bannière : sans cible de
  // repli, le focus retombe sur <body>. Deux précautions :
  // - on ne déplace le focus QUE s'il vivait dans la bannière. Safari et Firefox
  //   sous macOS ne focalisent pas un <button> au clic : sans ce test, un
  //   utilisateur souris travaillant ailleurs se ferait arracher son focus.
  // - la cible mobile est le titre du tiroir (non actionnable) et non le bouton
  //   « Fermer le Dépôt » : après l'annonce, une Entrée réflexe sur un contrôle
  //   destructif fermerait tout le tiroir. Le tiroir étant un <dialog> modal, la
  //   cible doit de toute façon vivre dedans.
  // `isDepotOpen`, pas `isDesktopDepot` : la bannière suit désormais l'état
  // réel du tiroir (Story 6.1), pas seulement le point de rupture d'écran —
  // se replier sur le titre du tiroir alors qu'il est fermé viserait un nœud
  // inerte et invisible.
  const rescueFocusFromBanner = () => {
    if (!errorBannerRef.current?.contains(document.activeElement)) return
    const fallback = isDepotOpen ? depotHeadingRef.current : headingRef.current
    // Focalisé avant le retrait du nœud : React ne déplace pas le focus en
    // supprimant un élément qui ne l'a plus.
    fallback?.focus()
  }

  const assignTask = async (taskId, dropKey) => {
    // La garde lit le ref, pas l'état : `pendingTaskIds` vient de la fermeture
    // de rendu et reste périmé tant que React n'a pas re-rendu, donc deux
    // invocations synchrones (double dépose, double changement) passeraient
    // toutes deux. Le ref porte la vérité, l'état n'en est que le miroir.
    if (pendingTaskIdsRef.current.has(taskId) || !dropKey) return
    const [plannedDayId, timeBlockId] = dropKey.split('::')
    if (!plannedDayId) return
    pendingTaskIdsRef.current.add(taskId)
    setPendingTaskIds(new Set(pendingTaskIdsRef.current))
    // Ce `setError(null)` détruit la bannière au même titre que le bouton
    // d'effacement : même sauvetage du focus.
    rescueFocusFromBanner()
    setError(null)
    try {
      // Le refus de la garde Routine remonte HORS de la transaction plutôt que
      // d'y rester muet : sans ce sentinelle, rien ne distinguerait côté IHM un
      // refus d'un succès (la tâche reste simplement dans le Dépôt), alors que
      // tous les autres gardes de la Story 6.2 s'expliquent. Le cas « tâche
      // introuvable » est distingué du refus : il n'a rien à dire à
      // l'utilisateur (la carte a disparu du rendu, elle n'existe plus).
      const outcome = await db.transaction('rw', db.tasks, async () => {
        // Une Routine (`isRoutine:true`) ne quitte jamais le Dépôt, y compris
        // par assignation manuelle (glisser-déposer ou sélecteur) — Story 6.2,
        // AC déjà approuvée. Re-vérifiée ici plutôt que sur un instantané de
        // rendu périmé, même précaution que le garde d'attache de
        // ConfigurationView.jsx (AD-7).
        const currentTask = await db.tasks.get(taskId)
        if (!currentTask) return 'missing'
        if (currentTask.isRoutine) return 'refused-routine'
        await db.tasks.update(taskId, { plannedDayId, timeBlockId: timeBlockId || null })
        return 'assigned'
      })
      if (outcome === 'refused-routine' && isMountedRef.current) {
        errorSeqRef.current += 1
        setError({ text: ROUTINE_STAYS_IN_DEPOT_MSG, key: errorSeqRef.current })
      }
    } catch (err) {
      console.error(err)
      if (isMountedRef.current) {
        errorSeqRef.current += 1
        setError({
          text: "Impossible d'affecter cette tâche pour le moment.",
          key: errorSeqRef.current,
        })
      }
    } finally {
      pendingTaskIdsRef.current.delete(taskId)
      if (isMountedRef.current) setPendingTaskIds(new Set(pendingTaskIdsRef.current))
    }
  }

  // Miroir de `unassignTask` dans TodayView.jsx : mêmes verrou et écriture,
  // scopés par taskId (cf. pendingTaskIdsRef ci-dessus) comme assignTask.
  const unassignTask = async (taskId) => {
    if (pendingTaskIdsRef.current.has(taskId)) return
    pendingTaskIdsRef.current.add(taskId)
    setPendingTaskIds(new Set(pendingTaskIdsRef.current))
    rescueFocusFromBanner()
    setError(null)
    try {
      await db.tasks.update(taskId, { plannedDayId: UNASSIGNED_PLANNED_DAY_ID, timeBlockId: null })
    } catch (err) {
      console.error(err)
      if (isMountedRef.current) {
        errorSeqRef.current += 1
        setError({
          text: 'Impossible de retirer cette tâche pour le moment.',
          key: errorSeqRef.current,
        })
      }
    } finally {
      pendingTaskIdsRef.current.delete(taskId)
      if (isMountedRef.current) setPendingTaskIds(new Set(pendingTaskIdsRef.current))
    }
  }

  const clearError = () => {
    rescueFocusFromBanner()
    setError(null)
  }

  const reportPlanError = (text) => {
    if (!isMountedRef.current) return
    planErrorSeqRef.current += 1
    setPlanError({ text, key: planErrorSeqRef.current })
  }

  // L'`id` cible est résolu DANS la transaction, pas lu dans les snapshots
  // `useLiveQuery` du rendu : ceux-ci peuvent être périmés (second onglet, ou
  // modale de confirmation restée ouverte un moment), donc écrire un id périmé
  // ferait diverger la date de sa ligne. Lecture et écriture partageant la
  // transaction, la date ne peut pas changer de main entre les deux.
  //
  // La lecture ne considère QUE les lignes actives, et c'est elle qui porte
  // désormais l'unicité de date : `plannedDays.date` a perdu son index unique
  // en v12 (cf. db.js), parce qu'un index Dexie couvre aussi les lignes
  // archivées et interdisait donc de replanifier une date supprimée. Deux
  // conséquences concrètes ici : une ligne archivée n'est jamais réutilisée
  // comme cible (le `.put()` effacerait son `archived` et écraserait son
  // `dayTemplateId` — exactement l'historique que le soft delete existe pour
  // préserver), et une seconde ligne ACTIVE ne peut pas naître sur une date
  // qui en a déjà une, puisque son id est réutilisé.
  const upsertPlannedDay = (date, dayTemplateId) =>
    db.transaction('rw', db.plannedDays, db.tasks, db.timeBlocks, db.templateRoutines, async () => {
      const existingActive = await db.plannedDays
        .where('date')
        .equals(date)
        .and((plannedDay) => !plannedDay.archived)
        .first()
      const plannedDayId = existingActive?.id ?? crypto.randomUUID()
      await db.plannedDays.put({ id: plannedDayId, date, dayTemplateId })
      // Instanciation des clones de Routine (Story 6.2, AD-9) : action
      // utilisateur explicite (assignation), jamais en tâche de fond (AD-2).
      await instantiateRoutineClones(dayTemplateId, plannedDayId)
    })

  const openPlanConfirm = (action, triggerElement) => {
    // showModal() lève InvalidStateError sur un <dialog> déjà ouvert — même
    // garde qu'`openDepot` plus bas. Elle passe AVANT la prise du verrou :
    // celui-ci vit dans un ref, il ne s'auto-répare donc pas comme l'état
    // dérivé qu'il remplace. Une exception après l'avoir posé figerait toute la
    // planification jusqu'au rechargement de la page.
    const dialog = assignDialogRef.current
    if (!dialog || dialog.open) return
    dialog.showModal()
    // Le verrou couvre toute la fenêtre modale : tant que la confirmation est
    // en attente, aucune autre mutation de structure de semaine ne démarre.
    isPlanBusyRef.current = true
    pendingPlanActionRef.current = action
    assignTriggerRef.current = triggerElement
    setPendingPlanAction(action)
  }

  // Le rapatriement du focus est délégué à l'effet ci-dessous plutôt qu'appelé
  // ici : le déclencheur n'est certes plus `disabled`, mais il est encore dans
  // le top-layer du <dialog> au moment du clic sur "Annuler"/"Confirmer". On
  // attend donc que la fermeture soit commitée — même stratégie que le
  // rapatriement de focus de la navigation temporelle plus haut.
  const closePlanConfirm = () => {
    // Le verrou n'est rendu que si l'action en attente n'a jamais démarré
    // (Échap, "Annuler", clic sur le fond). Sur le chemin de confirmation,
    // `confirmPendingPlanAction` a déjà vidé ce ref et c'est le `finally` de
    // l'écriture qui rendra le verrou : le relâcher ici laisserait une seconde
    // mutation démarrer alors que la première est encore en vol — la modale
    // reste fermable par Échap pendant toute la durée de l'écriture.
    if (pendingPlanActionRef.current !== null) isPlanBusyRef.current = false
    pendingPlanActionRef.current = null
    assignDialogRef.current?.close()
    if (isMountedRef.current) setPendingPlanAction(null)
  }

  useEffect(() => {
    if (pendingPlanAction === null && assignTriggerRef.current) {
      assignTriggerRef.current.focus()
      assignTriggerRef.current = null
    }
  }, [pendingPlanAction])

  const performAssign = async (date, dayTemplateId) => {
    setIsAssigning(true)
    setAssigningDate(date)
    setPlanError(null)
    try {
      await upsertPlannedDay(date, dayTemplateId)
    } catch (err) {
      console.error(err)
      reportPlanError("Impossible d'assigner cette journée type.")
    } finally {
      isPlanBusyRef.current = false
      if (isMountedRef.current) {
        setIsAssigning(false)
        setAssigningDate(null)
      }
    }
  }

  const assignTemplate = (date, triggerElement) => {
    if (isPlanBusyRef.current) return
    const dayTemplateId = templateSelections[date]
    if (!dayTemplateId) {
      reportPlanError('Choisissez une journée type avant de l’assigner.')
      return
    }

    // Détection de conflit : c'est bien le snapshot du rendu qui décide s'il faut
    // demander confirmation (question d'IHM). Seule l'écriture, elle, relit la
    // base — l'`id` de cette ligne n'est volontairement pas transporté.
    if (plannedDaysByDate[date]) {
      openPlanConfirm({ kind: 'assign', date, dayTemplateId }, triggerElement)
      return
    }

    isPlanBusyRef.current = true
    performAssign(date, dayTemplateId)
  }

  const performDuplicate = async () => {
    setIsDuplicating(true)
    setPlanError(null)
    let sourceWeekWasEmpty = false
    try {
      await db.transaction('rw', db.plannedDays, db.tasks, db.timeBlocks, db.templateRoutines, async () => {
        // Les deux semaines sont relues ici, et non reprises des snapshots
        // `useLiveQuery` : même raison que dans `upsertPlannedDay`. On écrit en
        // direct plutôt que de repasser par `upsertPlannedDay`, qui relirait la
        // base date par date là où deux lectures bornées suffisent — d'où le
        // même filtre `!archived` que lui sur les DEUX lectures.
        const currentRows = await db.plannedDays
          .where('date')
          .between(mondayISO, sundayISO, true, true)
          .and((plannedDay) => !plannedDay.archived)
          .toArray()
        // `duplicateWeek` a déjà refusé de dupliquer une semaine vide, mais sur
        // la foi du snapshot de rendu. On revérifie l'invariant sur la base :
        // sans cela, une semaine source vidée entre-temps ne déclencherait que
        // la branche d'archivage ci-dessous — la "duplication" viderait purement
        // et simplement la semaine cible. Une semaine dont TOUTES les journées
        // ont été supprimées (donc archivées) compte bien comme vide : sans le
        // filtre ci-dessus, elle passait pour pleine et recopiait en avant le
        // `dayTemplateId` de lignes archivées, sous forme de lignes actives.
        if (currentRows.length === 0) {
          sourceWeekWasEmpty = true
          return
        }

        const nextRows = await db.plannedDays
          .where('date')
          .between(nextWeekMondayISO, nextWeekSundayISO, true, true)
          .and((plannedDay) => !plannedDay.archived)
          .toArray()
        const currentRowsByDate = Object.fromEntries(currentRows.map((row) => [row.date, row]))
        const nextRowsByDate = Object.fromEntries(nextRows.map((row) => [row.date, row]))

        for (const date of dates) {
          const nextDate = addDays(date, 7)
          const current = currentRowsByDate[date]
          const existingNext = nextRowsByDate[nextDate]
          if (current) {
            const nextPlannedDayId = existingNext?.id ?? crypto.randomUUID()
            await db.plannedDays.put({
              id: nextPlannedDayId,
              date: nextDate,
              dayTemplateId: current.dayTemplateId,
            })
            // Même instanciation que l'assignation directe (Story 6.2, AD-9) :
            // la duplication de semaine est un des 3 points d'écriture de
            // `plannedDays` où une Routine attachée doit se replanifier.
            await instantiateRoutineClones(current.dayTemplateId, nextPlannedDayId)
          } else if (existingNext) {
            // Archivé plutôt que supprimé : une tâche déjà terminée qui
            // référence ce `plannedDay` garde sa référence intacte. Les
            // tâches non terminées reviennent au Dépôt — corrige l'orphelin
            // `plannedDayId` pré-existant (action item Epic 3, absorbé ici
            // avec le reste du soft delete de la Story 6.1).
            await db.plannedDays.update(existingNext.id, { archived: true })
            await db.tasks
              .where('plannedDayId')
              .equals(existingNext.id)
              .and((task) => task.status !== 'completed' && !task.sourceRoutineId)
              // Un clone de Routine (Story 6.2, `sourceRoutineId` défini) n'est
              // jamais renvoyé au Dépôt par ce mécanisme, au même titre que
              // `cycleJump.js` et `performArchiveDayTemplate`
              // (ConfigurationView.jsx) : les 3 seuls mécanismes existants qui
              // renvoient une tâche au Dépôt ou la déplacent l'excluent tous.
              .modify({ plannedDayId: UNASSIGNED_PLANNED_DAY_ID, timeBlockId: null })
          }
        }
      })
      if (sourceWeekWasEmpty) reportPlanError('Aucune journée planifiée cette semaine à dupliquer.')
    } catch (err) {
      console.error(err)
      reportPlanError('Impossible de dupliquer la semaine.')
    } finally {
      isPlanBusyRef.current = false
      if (isMountedRef.current) setIsDuplicating(false)
    }
  }

  const duplicateWeek = (triggerElement) => {
    if (isPlanBusyRef.current) return

    const hasCurrentAssignment = dates.some((date) => plannedDaysByDate[date])
    if (!hasCurrentAssignment) {
      reportPlanError('Aucune journée planifiée cette semaine à dupliquer.')
      return
    }

    const nextWeekHasExisting = dates.some((date) => nextWeekPlannedDaysByDate[addDays(date, 7)])
    if (nextWeekHasExisting) {
      openPlanConfirm({ kind: 'duplicate' }, triggerElement)
      return
    }

    isPlanBusyRef.current = true
    performDuplicate()
  }

  // Le verrou est déjà pris par `openPlanConfirm`, il ne peut donc pas servir de
  // garde ici : c'est le ref de l'action en attente qui joue ce rôle. Un second
  // clic synchrone sur "Confirmer" le trouve déjà vidé et repart, là où
  // `pendingPlanAction` (l'état) serait encore renseigné jusqu'au prochain commit.
  const confirmPendingPlanAction = async () => {
    const action = pendingPlanActionRef.current
    if (!action) return
    pendingPlanActionRef.current = null
    // `finally` : les deux `perform*` avalent déjà leurs erreurs, mais un `kind`
    // inattendu ou une exception future laisserait sinon la modale ouverte, le
    // focus jamais rendu et le verrou pris.
    try {
      if (action.kind === 'assign') {
        await performAssign(action.date, action.dayTemplateId)
      } else if (action.kind === 'duplicate') {
        await performDuplicate()
      }
    } finally {
      isPlanBusyRef.current = false
      closePlanConfirm()
    }
  }

  // showModal() lève InvalidStateError si le <dialog> est déjà ouvert (spec
  // native) : un double-clic rapide sur le bouton flottant sans cette garde
  // fait planter le gestionnaire de clic.
  const openDepot = () => {
    if (depotDialogRef.current && !depotDialogRef.current.open) depotDialogRef.current.showModal()
    setIsDepotOpen(true)
  }
  const closeDepot = () => {
    depotDialogRef.current?.close()
    setIsDepotOpen(false)
  }

  // Si le tiroir mobile est ouvert et que la fenêtre franchit le seuil desktop
  // (rotation, redimensionnement), le <dialog> resterait ouvert par-dessus le
  // panneau côte-à-côte nouvellement affiché : un "modal fantôme" bloquant le
  // reste de la page (le <dialog> rend le contenu hors de lui inerte) alors
  // que son propre contenu (depotList) ne s'y rend plus (`!isDesktopDepot`).
  // useLayoutEffect (pas useEffect) : le <dialog> natif reste ouvert tant que
  // l'effet n'a pas tourné, donc un effet passif laisserait peindre une frame
  // avec le tiroir encore visible (header seul, contenu déjà démonté) avant de
  // le fermer au tick suivant.
  useLayoutEffect(() => {
    if (isDesktopDepot && depotDialogRef.current?.open) {
      depotDialogRef.current.close()
      setIsDepotOpen(false)
    }
  }, [isDesktopDepot])

  const isLoading =
    plannedDays === undefined ||
    nextWeekPlannedDays === undefined ||
    dayTemplates === undefined ||
    timeBlocks === undefined ||
    categories === undefined ||
    plannedTasks === undefined

  // Résolution de référence (nom d'un modèle déjà assigné à un jour) : ne
  // filtre PAS les modèles archivés. Un `plannedDay` non archivé ne pointe
  // jamais vers un `dayTemplateId` archivé (les deux s'archivent ensemble,
  // atomiquement, dans `performArchiveDayTemplate` — ConfigurationView.jsx),
  // et l'affichage d'une semaine passée doit continuer à résoudre le nom
  // même après archivage.
  const dayTemplatesById = (dayTemplates ?? []).reduce((acc, template) => {
    acc[template.id] = template
    return acc
  }, {})
  const categoriesById = (categories ?? []).reduce((acc, category) => {
    acc[category.id] = category
    return acc
  }, {})
  // Sélection ("pick-list") : les modèles archivés ne doivent plus pouvoir
  // être choisis pour une nouvelle assignation.
  const activeDayTemplates = (dayTemplates ?? []).filter((template) => !template.archived)
  // Un `plannedDay` archivé doit s'afficher comme non planifié — c'est
  // exactement le rôle qu'il jouait avant le soft delete, quand la ligne
  // était supprimée plutôt qu'archivée (Story 6.1).
  const activePlannedDays = (plannedDays ?? []).filter((plannedDay) => !plannedDay.archived)
  const activeNextWeekPlannedDays = (nextWeekPlannedDays ?? []).filter((plannedDay) => !plannedDay.archived)
  const plannedDaysByDate = activePlannedDays.reduce((acc, plannedDay) => {
    acc[plannedDay.date] = plannedDay
    return acc
  }, {})
  const nextWeekPlannedDaysByDate = activeNextWeekPlannedDays.reduce((acc, plannedDay) => {
    acc[plannedDay.date] = plannedDay
    return acc
  }, {})
  // Tâches groupées par jour planifié : chaque bloc ne filtre plus que sur les
  // tâches de SON jour (au lieu de la semaine entière) pour l'affectation aux blocs.
  const tasksByPlannedDayId = (plannedTasks ?? []).reduce((acc, task) => {
    ;(acc[task.plannedDayId] ??= []).push(task)
    return acc
  }, {})

  const hasAnyPlannedDay = activePlannedDays.length > 0

  // Alternative accessible au glisser-déposer (clavier/lecteur d'écran) :
  // toutes les plages de la semaine affichée, tous jours confondus. Inclut
  // aussi une option "jour entier" par jour planifié (dropKeyFor sans bloc) :
  // le glisser-déposer permet de déposer sur un jour sans viser une plage
  // précise (cf. hasAnyPlannedDay plus haut), le sélecteur clavier doit offrir
  // la même possibilité pour ne pas être une simple version dégradée du D&D.
  const assignOptions = dates.flatMap((date) => {
    const plannedDay = plannedDaysByDate[date]
    if (!plannedDay) return []
    const dayLabel = formatDayLabel(date)
    const blockOptions = [...(timeBlocks ?? [])]
      .filter((block) => block.dayTemplateId === plannedDay.dayTemplateId && !block.archived)
      .sort(sortByStartTime)
      .map((block) => ({
        id: dropKeyFor(plannedDay.id, block.id),
        label: `${dayLabel} · ${block.startTime} – ${block.endTime}`,
      }))
    return [{ id: dropKeyFor(plannedDay.id), label: `${dayLabel} · Jour entier` }, ...blockOptions]
  })

  // Un <dialog> ouvert via showModal() vit dans le top layer natif : rien de
  // ce qui est rendu en dehors de lui ne peut apparaître visuellement
  // au-dessus (même avec z-index), donc l'erreur doit être rendue DANS le
  // tiroir quand il est actif (`isDepotOpen`), sinon elle reste invisible
  // derrière le fond occultant. Hors de ce cas (tiroir fermé, ou desktop où
  // il n'existe pas), elle reste dans le flux principal : depuis la Story
  // 6.1, une tâche « Jour entier » de la grille peut déclencher assignTask/
  // unassignTask sans jamais passer par le tiroir. Une seule instance à la
  // fois pour ne pas annoncer l'alerte deux fois aux lecteurs d'écran.
  // La `key` force le remontage du nœud à chaque nouvelle erreur, y compris
  // quand le libellé est identique au précédent : c'est l'insertion du nœud
  // role="alert" qui déclenche l'annonce vocale. Elle est portée par le seul
  // nœud de texte, pas par la bannière entière : le bouton d'effacement n'est
  // ainsi jamais détruit et ne perd pas le focus clavier si une seconde erreur
  // survient pendant que l'utilisateur l'a sous le doigt.
  const errorBanner = error ? (
    <div className="week-view__error" ref={errorBannerRef}>
      <span key={error.key} role="alert">
        {error.text}
      </span>
      <button
        type="button"
        className="week-view__error-dismiss"
        aria-label="Effacer le message d'erreur"
        onClick={clearError}
      >
        <X size={16} aria-hidden="true" />
      </button>
    </div>
  ) : null

  const depotList =
    sortedInboxTasks.length === 0 ? (
      <p className="week-view__no-task">Aucune tâche à affecter pour le moment.</p>
    ) : (
      <ul className="week-view__depot-list">
        {sortedInboxTasks.map((task) => {
          const isPending = pendingTaskIds.has(task.id)
          return (
            <TaskCard
              key={task.id}
              task={task}
              categoriesMap={categoriesById}
              draggable={hasAnyPlannedDay}
              onDrop={assignTask}
              onDragOver={setHoveredDropKey}
              assignOptions={assignOptions}
              onAssign={assignTask}
              disabled={isPending}
              busy={isPending}
            />
          )
        })}
      </ul>
    )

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
          <button
            type="button"
            className="week-view__duplicate"
            disabled={isLoading}
            aria-disabled={isPlanBusy ? 'true' : undefined}
            aria-busy={isDuplicating}
            onClick={(event) => duplicateWeek(event.currentTarget)}
          >
            Dupliquer sur la semaine suivante
          </button>
        </div>
      </div>

      {!isDepotOpen && errorBanner}

      {planError && (
        <div className="week-view__plan-error" role="alert" key={planError.key}>
          {planError.text}
        </div>
      )}

      {isLoading && (
        <p className="week-view__loading" aria-live="polite">
          Chargement de votre semaine…
        </p>
      )}

      {!isLoading && !hasAnyPlannedDay && (
        <p className="week-view__empty" aria-live="polite">
          Aucune journée n'est planifiée cette semaine.
        </p>
      )}

      <div className="week-view__body">
        {!isLoading && (
          <ol className="week-view__days">
            {dates.map((date) => {
              const plannedDay = plannedDaysByDate[date]
              const template = plannedDay ? dayTemplatesById[plannedDay.dayTemplateId] : null
              const dayBlocks = plannedDay
                ? [...timeBlocks]
                    .filter((block) => block.dayTemplateId === plannedDay.dayTemplateId && !block.archived)
                    .sort(sortByStartTime)
                : []
              const dayTasks = plannedDay ? (tasksByPlannedDayId[plannedDay.id] ?? []) : []
              const dayBlockIds = new Set(dayBlocks.map((block) => block.id))
              const orphanTasks = dayTasks.filter((task) => !dayBlockIds.has(task.timeBlockId))
              const dayDropKey = plannedDay ? dropKeyFor(plannedDay.id) : undefined
              const isDayDropTarget = Boolean(plannedDay) && hoveredDropKey === dayDropKey

              return (
                <li
                  key={date}
                  className={`week-view__day${isDayDropTarget ? ' week-view__day--drag-over' : ''}`}
                  data-time-block={dayDropKey}
                >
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
                            const blockDropKey = dropKeyFor(plannedDay.id, block.id)
                            const isBlockDropTarget = hoveredDropKey === blockDropKey
                            return (
                              <li
                                key={block.id}
                                className={`week-view__block${
                                  isBlockDropTarget ? ' week-view__block--drag-over' : ''
                                }`}
                                data-time-block={blockDropKey}
                              >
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
                          <ul className="week-view__day-orphaned-tasks">
                            {orphanTasks.map((task) => {
                              const isPending = pendingTaskIds.has(task.id)
                              return (
                                <TaskCard
                                  key={task.id}
                                  task={task}
                                  categoriesMap={categoriesById}
                                  onUnassign={unassignTask}
                                  assignOptions={assignOptions}
                                  onAssign={assignTask}
                                  disabled={isPending}
                                  busy={isPending}
                                />
                              )
                            })}
                          </ul>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="week-view__day-assign">
                    <label className="week-view__day-assign-field">
                      Journée type
                      {/* Pas de `disabled` ici : changer une sélection n'écrit
                          rien en base, et neutraliser les sept sélecteurs de la
                          semaine pendant l'assignation d'un seul jour
                          recréerait le verrouillage d'écran global qu'on évite. */}
                      <select
                        value={templateSelections[date] ?? ''}
                        onChange={(event) =>
                          setTemplateSelections((current) => ({ ...current, [date]: event.target.value }))
                        }
                      >
                        <option value="">Choisir…</option>
                        {activeDayTemplates.map((dayTemplate) => (
                          <option key={dayTemplate.id} value={dayTemplate.id}>
                            {dayTemplate.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <button
                      type="button"
                      // `aria-disabled` et non `disabled` : un contrôle réellement
                      // désactivé sort de l'arbre d'accessibilité et le focus
                      // clavier retombe sur <body> dès le commit. La garde
                      // synchrone de `assignTemplate` protège déjà l'écriture.
                      className="week-view__day-assign-button"
                      aria-disabled={isPlanBusy ? 'true' : undefined}
                      aria-busy={assigningDate === date}
                      onClick={(event) => assignTemplate(date, event.currentTarget)}
                    >
                      Assigner
                    </button>
                  </div>
                </li>
              )
            })}
          </ol>
        )}

        <aside className="week-view__depot-panel" aria-label="Dépôt">
          <h3 className="week-view__depot-heading">Dépôt</h3>
          {isDesktopDepot && depotList}
        </aside>
      </div>

      <button type="button" className="week-view__depot-toggle" onClick={openDepot}>
        Ouvrir le Dépôt{sortedInboxTasks.length > 0 ? ` (${sortedInboxTasks.length})` : ''}
      </button>

      <dialog
        ref={depotDialogRef}
        className="week-view__depot-dialog"
        aria-label="Dépôt"
        // Seule voie de fermeture non couverte par `closeDepot` (Échap, entre
        // autres) : sans ce filet, `isDepotOpen` resterait bloqué à `true` et la
        // bannière d'erreur resterait piégée dans un tiroir désormais fermé et
        // invisible.
        onClose={() => setIsDepotOpen(false)}
      >
        <div className="week-view__depot-dialog-header">
          <h3 className="week-view__depot-heading" ref={depotHeadingRef} tabIndex={-1}>
            Dépôt
          </h3>
          <button
            type="button"
            className="week-view__depot-close"
            aria-label="Fermer le Dépôt"
            onClick={closeDepot}
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>
        {isDepotOpen && errorBanner}
        {!isDesktopDepot && depotList}
      </dialog>

      <dialog
        ref={assignDialogRef}
        className="week-view__assign-dialog"
        aria-label="Confirmation"
        // `onClose` en plus d'`onCancel` : c'est l'événement que TOUTE voie de
        // fermeture déclenche. Le verrou vivant dans un ref ne s'auto-répare
        // pas — une fermeture par un chemin non prévu le laisserait pris et
        // rendrait la planification inerte sans le moindre indice à l'écran.
        onClose={closePlanConfirm}
        onCancel={closePlanConfirm}
        onClick={(event) => {
          if (event.target === assignDialogRef.current) closePlanConfirm()
        }}
      >
        <p>
          {pendingPlanAction?.kind === 'duplicate'
            ? 'Des journées sont déjà planifiées la semaine prochaine. Voulez-vous les écraser ?'
            : 'Une journée est déjà planifiée à cette date. Voulez-vous l’écraser ?'}
        </p>
        <div className="week-view__assign-dialog-actions">
          <button type="button" onClick={closePlanConfirm}>
            Annuler
          </button>
          <button type="button" className="week-view__assign-dialog-confirm" onClick={confirmPendingPlanAction}>
            Confirmer
          </button>
        </div>
      </dialog>
    </div>
  )
}
