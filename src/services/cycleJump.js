import { UNASSIGNED_PLANNED_DAY_ID } from '../db'

// Seules les tâches "Reportables" et "Pas obligées" bénéficient de l'amnésie
// bienveillante — les "Non négociables" restent visibles sur le jour manqué,
// comme échec assumé plutôt que déplacé silencieusement.
const REPOSITIONABLE_PRIORITIES = new Set(['should', 'could'])

// Une tâche jamais triée (priority: null, cf. ProgressiveInput) peut pourtant
// être planifiée via glisser-déposer avant tout passage par TaskEnrichment.
// On la traite comme "could" (même convention que TaskEnrichment.jsx), plutôt
// que de la figer comme une tâche "must" qu'elle n'a jamais été désignée être.
function isRepositionable(priority) {
  return priority == null || REPOSITIONABLE_PRIORITIES.has(priority)
}

function sortByStartTime(a, b) {
  return a.startTime < b.startTime ? -1 : a.startTime > b.startTime ? 1 : 0
}

function sortByDate(a, b) {
  return a.date < b.date ? -1 : a.date > b.date ? 1 : 0
}

export async function executeCycleJump(db, currentDateISO) {
  try {
    await db.transaction('rw', db.tasks, db.plannedDays, db.timeBlocks, async () => {
      // Volontairement NON filtrée sur `archived` (Story 6.1) : une journée
      // passée supprimée est archivée, pas effacée, et une tâche non terminée
      // restée accrochée dessus doit malgré tout être récupérée. Filtrer ici
      // l'abandonnerait sur un jour révolu, invisible partout — l'inverse exact
      // de ce que le Saut de Cycle existe pour faire. C'est un FILET, pas une
      // correction d'un cas courant : les deux chemins d'archivage de l'app
      // (`performArchiveDayTemplate` et la duplication de semaine) remettent
      // déjà les tâches non terminées au Dépôt, donc l'état défendu ici ne
      // devrait pas naître d'un usage normal — il peut venir d'une sauvegarde
      // importée ou d'un archivage futur qui oublierait ce nettoyage.
      // Les journées CIBLES (futures), elles, sont bien filtrées plus bas : on
      // ne repose jamais une tâche sur une structure archivée.
      const pastPlannedDays = await db.plannedDays.where('date').below(currentDateISO).toArray()
      if (pastPlannedDays.length === 0) return

      const pastPlannedDayIds = pastPlannedDays.map((plannedDay) => plannedDay.id)
      const candidateTasks = (
        await db.tasks.where('plannedDayId').anyOf(pastPlannedDayIds).toArray()
      ).filter(
        (task) =>
          task.status !== 'completed' &&
          isRepositionable(task.priority) &&
          // Un clone de Routine (Story 6.2, décision produit du 2026-08-12) ne
          // doit jamais être déplacé ni renvoyé au Dépôt par le Saut de Cycle :
          // non coché en fin de plage, il reste visible à son emplacement
          // d'origine, aligné sur l'invariant de conservation d'historique de
          // l'Epic 7.
          !task.sourceRoutineId,
      )
      if (candidateTasks.length === 0) return

      // Une journée/plage archivée (Story 6.1 : suppression = archivage) ne
      // doit plus jamais recevoir de nouvelle tâche repositionnée — elle
      // n'est plus une cible de replanification valide, même si sa ligne
      // existe toujours pour préserver l'historique des tâches déjà là.
      const futurePlannedDays = (
        await db.plannedDays.where('date').aboveOrEqual(currentDateISO).toArray()
      )
        .filter((plannedDay) => !plannedDay.archived)
        .sort(sortByDate)

      const timeBlocksByDayTemplateId = (await db.timeBlocks.toArray())
        .filter((block) => !block.archived)
        .reduce((acc, block) => {
          if (!acc[block.dayTemplateId]) acc[block.dayTemplateId] = []
          acc[block.dayTemplateId].push(block)
          return acc
        }, {})
      for (const blocks of Object.values(timeBlocksByDayTemplateId)) {
        blocks.sort(sortByStartTime)
      }

      for (const task of candidateTasks) {
        let nextPlannedDayId = UNASSIGNED_PLANNED_DAY_ID
        let nextTimeBlockId = null

        for (const plannedDay of futurePlannedDays) {
          const matchingBlock = (timeBlocksByDayTemplateId[plannedDay.dayTemplateId] ?? []).find(
            (block) => block.categoryId === task.categoryId,
          )
          if (matchingBlock) {
            nextPlannedDayId = plannedDay.id
            nextTimeBlockId = matchingBlock.id
            break
          }
        }

        await db.tasks.update(task.id, { plannedDayId: nextPlannedDayId, timeBlockId: nextTimeBlockId })
      }
    })
  } catch (err) {
    console.error(err)
  }
}
