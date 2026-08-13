import { db } from '../db'

// Message affiché quand l'utilisateur tente d'affecter manuellement une tâche
// `isRoutine:true` à une journée ou à une plage (glisser-déposer ou sélecteur) :
// l'action est refusée, une Routine ne quitte jamais le Dépôt (AD-9). Exporté
// depuis ce service plutôt que dupliqué dans WeekView.jsx et TodayView.jsx :
// les deux vues doivent dire exactement la même chose (précédent
// `INVALID_FILE_MSG` de backupService.js). Ton bienveillant, jamais punitif :
// on explique où l'attacher, on ne reproche rien.
export const ROUTINE_STAYS_IN_DEPOT_MSG =
  'Cette routine reste dans le Dépôt. Pour la planifier, attachez-la à une plage horaire d’une journée type depuis Configuration.'

function cloneKey(sourceRoutineId, timeBlockId) {
  return `${sourceRoutineId}::${timeBlockId}`
}

// Instancie, pour chaque Routine attachée à une Plage Horaire ACTIVE du modèle
// `dayTemplateId`, un clone `isRoutine:false` planifié sur `plannedDayId` — le
// cœur de la Story 6.2 (AD-9). Appelée aux 3 points d'écriture de `plannedDays`
// (WeekView.jsx `upsertPlannedDay`/`performDuplicate`, onboarding.js
// `ensureOnboarding`), toujours DANS la transaction `rw` déjà ouverte par
// l'appelant : Dexie sérialise les transactions qui se recoupent sur les mêmes
// tables, ce qui suffit à rendre l'idempotence ci-dessous fiable sans verrou
// applicatif supplémentaire — voir spec-6-2 Design Notes.
//
// Idempotence : un couple (`sourceRoutineId`, `timeBlockId`) déjà cloné sur CE
// `plannedDayId` n'est jamais recloné. Une Routine attachée à PLUSIEURS Plages
// du même modèle produit UN clone PAR Plage (décision produit du 2026-08-12,
// usage « plusieurs fois par jour » — ex. matin+soir) : c'est la paire qui fait
// foi, pas le seul `sourceRoutineId`.
export async function instantiateRoutineClones(dayTemplateId, plannedDayId) {
  const activeTimeBlocks = (
    await db.timeBlocks.where('dayTemplateId').equals(dayTemplateId).toArray()
  ).filter((block) => !block.archived)
  if (activeTimeBlocks.length === 0) return

  const timeBlockIds = activeTimeBlocks.map((block) => block.id)
  const templateRoutines = await db.templateRoutines.where('timeBlockId').anyOf(timeBlockIds).toArray()
  if (templateRoutines.length === 0) return

  // Bornée à CE `plannedDayId`, pas à toute la table : une réassignation à une
  // AUTRE date doit pouvoir recloner la même Routine, seule la répétition sur
  // la même date (même Plage) est interdite.
  const alreadyClonedKeys = new Set(
    (await db.tasks.where('plannedDayId').equals(plannedDayId).toArray())
      .filter((task) => task.sourceRoutineId)
      .map((task) => cloneKey(task.sourceRoutineId, task.timeBlockId)),
  )

  const routineTaskIds = [...new Set(templateRoutines.map((templateRoutine) => templateRoutine.taskId))]
  const routineTasksById = new Map(
    (await db.tasks.bulkGet(routineTaskIds)).filter(Boolean).map((task) => [task.id, task]),
  )

  for (const templateRoutine of templateRoutines) {
    const { taskId: sourceRoutineId, timeBlockId } = templateRoutine
    const key = cloneKey(sourceRoutineId, timeBlockId)
    if (alreadyClonedKeys.has(key)) continue
    const sourceTask = routineTasksById.get(sourceRoutineId)
    // La tâche source a pu être supprimée sans que son attachement ne le soit
    // (aucun nettoyage en cascade requis, cf. spec-6-2 Design Notes) : un
    // attachement orphelin est simplement ignoré, jamais une erreur.
    if (!sourceTask) continue

    await db.tasks.add({
      id: crypto.randomUUID(),
      title: sourceTask.title,
      status: 'inbox',
      createdAt: new Date().toISOString(),
      categoryId: sourceTask.categoryId ?? null,
      priority: sourceTask.priority ?? null,
      // Copie profonde superficielle des éléments, et `isCompleted` remis à
      // `false` sur chacun quel que soit son état côté source : un clone
      // repart toujours à zéro, il n'hérite jamais de la progression (ni même
      // de l'objet) de la Routine ou d'une instanciation précédente.
      checklist: (sourceTask.checklist ?? []).map((item) => ({ ...item, isCompleted: false })),
      plannedDayId,
      timeBlockId,
      isRoutine: false,
      sourceRoutineId,
    })
    // Empêche un second passage sur la MÊME paire (Routine, Plage) de la
    // recloner pour ce jour — une AUTRE Plage attachée à la même Routine, elle,
    // doit toujours produire son propre clone (cf. matrice I/O).
    alreadyClonedKeys.add(key)
  }
}
