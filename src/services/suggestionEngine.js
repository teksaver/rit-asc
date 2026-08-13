// Moteur de suggestion (Story 4.2) : sélectionne et trie les tâches du dépôt les
// plus adaptées à une plage horaire donnée. Fonction pure, aucune dépendance à
// Dexie/React — la lecture des tâches "inbox" reste à la charge de l'appelant
// (voir TodayView, qui utilise déjà la requête composite [status+plannedDayId]).

import { getPriorityRank } from '../constants/priority'

export function isTaskReady(task) {
  return !task.checklist || task.checklist.length === 0 || task.checklist.every((item) => item.isCompleted)
}

export function suggestTasksForBlock(tasks, block) {
  if (!block) return []

  return tasks
    // `isRoutine` exclu (Story 6.2, AD-9) : une Routine séjourne par conception
    // au Dépôt avec `status:'inbox'` et sans `timeBlockId`, donc elle passait
    // tous les critères ci-dessous — mais elle ne quitte JAMAIS le Dépôt. La
    // proposer dans « Que pourrais-je faire ? » ne pouvait mener qu'au refus
    // d'assignation, la seule issue possible. Elle se planifie en l'attachant à
    // une Plage Horaire d'une Journée Type, pas en l'affectant à une plage.
    .filter((task) => task.status !== 'completed' && !task.timeBlockId && !task.isRoutine)
    .filter((task) => !block.categoryId || task.categoryId === block.categoryId)
    .sort((a, b) => {
      const priorityDiff = getPriorityRank(a.priority) - getPriorityRank(b.priority)
      if (priorityDiff !== 0) return priorityDiff

      const readinessDiff = Number(isTaskReady(b)) - Number(isTaskReady(a))
      if (readinessDiff !== 0) return readinessDiff

      const aCreatedAt = a.createdAt ?? ''
      const bCreatedAt = b.createdAt ?? ''
      return aCreatedAt < bCreatedAt ? -1 : aCreatedAt > bCreatedAt ? 1 : 0
    })
}
