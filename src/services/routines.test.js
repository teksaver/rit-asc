import { describe, it, expect, beforeEach } from 'vitest'
import { db } from '../db'
import { instantiateRoutineClones } from './routines'

async function makeDayTemplate(name = 'Journée Standard') {
  const id = crypto.randomUUID()
  await db.dayTemplates.add({ id, name })
  return id
}

async function makeTimeBlock({ dayTemplateId, startTime = '09:00', endTime = '10:00', archived = false }) {
  const id = crypto.randomUUID()
  await db.timeBlocks.add({ id, dayTemplateId, categoryId: null, startTime, endTime, archived })
  return id
}

async function makeRoutineTask(overrides = {}) {
  const id = crypto.randomUUID()
  await db.tasks.add({
    id,
    title: 'Prendre médicaments',
    status: 'inbox',
    createdAt: new Date().toISOString(),
    categoryId: null,
    priority: 'must',
    checklist: [],
    plannedDayId: '',
    timeBlockId: null,
    isRoutine: true,
    ...overrides,
  })
  return id
}

async function attach(timeBlockId, taskId) {
  const id = crypto.randomUUID()
  await db.templateRoutines.add({ id, timeBlockId, taskId })
  return id
}

async function makePlannedDay({ date, dayTemplateId }) {
  const id = crypto.randomUUID()
  await db.plannedDays.add({ id, date, dayTemplateId })
  return id
}

describe('instantiateRoutineClones', () => {
  beforeEach(async () => {
    await db.tasks.clear()
    await db.dayTemplates.clear()
    await db.timeBlocks.clear()
    await db.plannedDays.clear()
    await db.templateRoutines.clear()
  })

  it('crée un clone isRoutine:false avec sourceRoutineId, plannedDayId et timeBlockId corrects', async () => {
    const dayTemplateId = await makeDayTemplate()
    const timeBlockId = await makeTimeBlock({ dayTemplateId })
    const routineTaskId = await makeRoutineTask({
      title: 'Prendre médicaments',
      categoryId: null,
      priority: 'must',
      checklist: [{ id: 'chk1', text: 'Vérifier le stock', isCompleted: false }],
    })
    await attach(timeBlockId, routineTaskId)
    const plannedDayId = await makePlannedDay({ date: '2026-08-12', dayTemplateId })

    await instantiateRoutineClones(dayTemplateId, plannedDayId)

    const clones = await db.tasks.where('plannedDayId').equals(plannedDayId).toArray()
    expect(clones).toHaveLength(1)
    expect(clones[0]).toMatchObject({
      title: 'Prendre médicaments',
      status: 'inbox',
      isRoutine: false,
      sourceRoutineId: routineTaskId,
      plannedDayId,
      timeBlockId,
      priority: 'must',
    })
    expect(clones[0].checklist).toEqual([{ id: 'chk1', text: 'Vérifier le stock', isCompleted: false }])
    // La Routine source reste intacte au Dépôt.
    const sourceTask = await db.tasks.get(routineTaskId)
    expect(sourceTask).toMatchObject({ isRoutine: true, plannedDayId: '' })
  })

  it("ne partage pas le tableau checklist entre la Routine source et le clone", async () => {
    const dayTemplateId = await makeDayTemplate()
    const timeBlockId = await makeTimeBlock({ dayTemplateId })
    const routineTaskId = await makeRoutineTask({
      checklist: [{ id: 'chk1', text: 'Étape 1', isCompleted: false }],
    })
    await attach(timeBlockId, routineTaskId)
    const plannedDayId = await makePlannedDay({ date: '2026-08-12', dayTemplateId })

    await instantiateRoutineClones(dayTemplateId, plannedDayId)

    const [clone] = await db.tasks.where('plannedDayId').equals(plannedDayId).toArray()
    await db.tasks.update(clone.id, {
      checklist: clone.checklist.map((item) => ({ ...item, isCompleted: true })),
    })

    const sourceTask = await db.tasks.get(routineTaskId)
    expect(sourceTask.checklist[0].isCompleted).toBe(false)
  })

  it('est idempotent : réassigner la même date au même modèle ne crée pas de second clone', async () => {
    const dayTemplateId = await makeDayTemplate()
    const timeBlockId = await makeTimeBlock({ dayTemplateId })
    const routineTaskId = await makeRoutineTask()
    await attach(timeBlockId, routineTaskId)
    const plannedDayId = await makePlannedDay({ date: '2026-08-12', dayTemplateId })

    await instantiateRoutineClones(dayTemplateId, plannedDayId)
    await instantiateRoutineClones(dayTemplateId, plannedDayId)

    const clones = await db.tasks.where('plannedDayId').equals(plannedDayId).toArray()
    expect(clones).toHaveLength(1)
  })

  it('recrée un clone pour une AUTRE date planifiée avec le même modèle (idempotence scopée par plannedDayId)', async () => {
    const dayTemplateId = await makeDayTemplate()
    const timeBlockId = await makeTimeBlock({ dayTemplateId })
    const routineTaskId = await makeRoutineTask()
    await attach(timeBlockId, routineTaskId)
    const firstPlannedDayId = await makePlannedDay({ date: '2026-08-12', dayTemplateId })
    const secondPlannedDayId = await makePlannedDay({ date: '2026-08-13', dayTemplateId })

    await instantiateRoutineClones(dayTemplateId, firstPlannedDayId)
    await instantiateRoutineClones(dayTemplateId, secondPlannedDayId)

    expect(await db.tasks.where('plannedDayId').equals(firstPlannedDayId).count()).toBe(1)
    expect(await db.tasks.where('plannedDayId').equals(secondPlannedDayId).count()).toBe(1)
  })

  it("n'instancie plus une Routine dont la Plage a été archivée (Story 6.1, soft delete)", async () => {
    const dayTemplateId = await makeDayTemplate()
    const timeBlockId = await makeTimeBlock({ dayTemplateId, archived: true })
    const routineTaskId = await makeRoutineTask()
    await attach(timeBlockId, routineTaskId)
    const plannedDayId = await makePlannedDay({ date: '2026-08-12', dayTemplateId })

    await instantiateRoutineClones(dayTemplateId, plannedDayId)

    expect(await db.tasks.where('plannedDayId').equals(plannedDayId).count()).toBe(0)
  })

  it("instancie une Routine dont l'attachement a suivi l'édition de sa Plage (archive+clone de submitEditBlock)", async () => {
    // Reproduit au niveau service l'état laissé par `submitEditBlock`
    // (ConfigurationView.jsx) : l'ancienne Plage est archivée, une NOUVELLE
    // Plage porte les horaires corrigés, et l'attachement a été repointé vers
    // elle. C'est ce repointage qui doit rendre la Routine à nouveau
    // instanciable — sans lui, l'attachement resterait sur la Plage archivée,
    // que le filtre `!archived` ci-dessous ne lit jamais.
    const dayTemplateId = await makeDayTemplate()
    const oldTimeBlockId = await makeTimeBlock({ dayTemplateId, startTime: '09:00', endTime: '10:00' })
    const routineTaskId = await makeRoutineTask()
    const templateRoutineId = await attach(oldTimeBlockId, routineTaskId)

    // Édition des horaires : archive+clone, puis l'attachement suit.
    const newTimeBlockId = await makeTimeBlock({ dayTemplateId, startTime: '11:00', endTime: '12:00' })
    await db.timeBlocks.update(oldTimeBlockId, { archived: true })
    await db.templateRoutines.update(templateRoutineId, { timeBlockId: newTimeBlockId })

    const plannedDayId = await makePlannedDay({ date: '2026-08-14', dayTemplateId })
    await instantiateRoutineClones(dayTemplateId, plannedDayId)

    const clones = await db.tasks.where('plannedDayId').equals(plannedDayId).toArray()
    expect(clones).toHaveLength(1)
    expect(clones[0]).toMatchObject({
      sourceRoutineId: routineTaskId,
      timeBlockId: newTimeBlockId,
      isRoutine: false,
    })
  })

  it("n'instancie RIEN si l'attachement est resté sur la Plage archivée (contre-épreuve : ce que produisait submitEditBlock sans repointage)", async () => {
    const dayTemplateId = await makeDayTemplate()
    const oldTimeBlockId = await makeTimeBlock({ dayTemplateId, startTime: '09:00', endTime: '10:00' })
    const routineTaskId = await makeRoutineTask()
    await attach(oldTimeBlockId, routineTaskId)

    await makeTimeBlock({ dayTemplateId, startTime: '11:00', endTime: '12:00' })
    await db.timeBlocks.update(oldTimeBlockId, { archived: true })
    // Attachement volontairement NON repointé.

    const plannedDayId = await makePlannedDay({ date: '2026-08-14', dayTemplateId })
    await instantiateRoutineClones(dayTemplateId, plannedDayId)

    // Aucun clone : c'est exactement la perte silencieuse que le repointage
    // d'attachement de `submitEditBlock` existe pour éviter.
    expect(await db.tasks.where('plannedDayId').equals(plannedDayId).count()).toBe(0)
  })

  it("après détachement, une nouvelle instanciation n'en tient plus compte (les clones déjà créés restent inchangés)", async () => {
    const dayTemplateId = await makeDayTemplate()
    const timeBlockId = await makeTimeBlock({ dayTemplateId })
    const routineTaskId = await makeRoutineTask()
    const templateRoutineId = await attach(timeBlockId, routineTaskId)
    const firstPlannedDayId = await makePlannedDay({ date: '2026-08-12', dayTemplateId })
    await instantiateRoutineClones(dayTemplateId, firstPlannedDayId)
    const [existingClone] = await db.tasks.where('plannedDayId').equals(firstPlannedDayId).toArray()

    await db.templateRoutines.delete(templateRoutineId)
    const secondPlannedDayId = await makePlannedDay({ date: '2026-08-13', dayTemplateId })
    await instantiateRoutineClones(dayTemplateId, secondPlannedDayId)

    expect(await db.tasks.where('plannedDayId').equals(secondPlannedDayId).count()).toBe(0)
    // Le clone déjà créé avant le détachement reste inchangé.
    expect(await db.tasks.get(existingClone.id)).toMatchObject({ plannedDayId: firstPlannedDayId })
  })

  it('instancie UN clone PAR Plage attachée pour une Routine sur plusieurs Plages du même modèle (revue du 2026-08-12, usage matin+soir)', async () => {
    const dayTemplateId = await makeDayTemplate()
    const timeBlockIdA = await makeTimeBlock({ dayTemplateId, startTime: '09:00', endTime: '10:00' })
    const timeBlockIdB = await makeTimeBlock({ dayTemplateId, startTime: '14:00', endTime: '15:00' })
    const routineTaskId = await makeRoutineTask()
    await attach(timeBlockIdA, routineTaskId)
    await attach(timeBlockIdB, routineTaskId)
    const plannedDayId = await makePlannedDay({ date: '2026-08-12', dayTemplateId })

    await instantiateRoutineClones(dayTemplateId, plannedDayId)

    const clones = await db.tasks.where('plannedDayId').equals(plannedDayId).toArray()
    expect(clones).toHaveLength(2)
    expect(clones.every((clone) => clone.sourceRoutineId === routineTaskId)).toBe(true)
    expect(clones.map((clone) => clone.timeBlockId).sort()).toEqual([timeBlockIdA, timeBlockIdB].sort())
  })

  it('les 2 clones d’une Routine sur 2 Plages se cochent indépendamment (matrice I/O)', async () => {
    const dayTemplateId = await makeDayTemplate()
    const timeBlockIdA = await makeTimeBlock({ dayTemplateId, startTime: '09:00', endTime: '10:00' })
    const timeBlockIdB = await makeTimeBlock({ dayTemplateId, startTime: '14:00', endTime: '15:00' })
    const routineTaskId = await makeRoutineTask()
    await attach(timeBlockIdA, routineTaskId)
    await attach(timeBlockIdB, routineTaskId)
    const plannedDayId = await makePlannedDay({ date: '2026-08-12', dayTemplateId })
    await instantiateRoutineClones(dayTemplateId, plannedDayId)

    const [cloneA, cloneB] = await db.tasks.where('plannedDayId').equals(plannedDayId).toArray()
    await db.tasks.update(cloneA.id, { status: 'completed' })

    expect(await db.tasks.get(cloneA.id)).toMatchObject({ status: 'completed' })
    expect(await db.tasks.get(cloneB.id)).toMatchObject({ status: 'inbox' })
  })

  it('idempotence scopée par (sourceRoutineId, timeBlockId) : réinstancier ne recrée que la Plage manquante', async () => {
    const dayTemplateId = await makeDayTemplate()
    const timeBlockIdA = await makeTimeBlock({ dayTemplateId, startTime: '09:00', endTime: '10:00' })
    const timeBlockIdB = await makeTimeBlock({ dayTemplateId, startTime: '14:00', endTime: '15:00' })
    const routineTaskId = await makeRoutineTask()
    const templateRoutineIdA = await attach(timeBlockIdA, routineTaskId)
    const plannedDayId = await makePlannedDay({ date: '2026-08-12', dayTemplateId })
    await instantiateRoutineClones(dayTemplateId, plannedDayId)
    expect(await db.tasks.where('plannedDayId').equals(plannedDayId).count()).toBe(1)

    // La Routine est maintenant AUSSI attachée à la seconde Plage : une
    // réinstanciation doit ajouter le clone manquant sans dupliquer le premier.
    await attach(timeBlockIdB, routineTaskId)
    await instantiateRoutineClones(dayTemplateId, plannedDayId)

    const clones = await db.tasks.where('plannedDayId').equals(plannedDayId).toArray()
    expect(clones).toHaveLength(2)
    expect(clones.map((clone) => clone.timeBlockId).sort()).toEqual([timeBlockIdA, timeBlockIdB].sort())
    expect(templateRoutineIdA).toBeTruthy()
  })

  it('remet chaque item de checklist à isCompleted:false sur le clone, même si la Routine source les porte cochés', async () => {
    const dayTemplateId = await makeDayTemplate()
    const timeBlockId = await makeTimeBlock({ dayTemplateId })
    const routineTaskId = await makeRoutineTask({
      checklist: [
        { id: 'chk1', text: 'Étape 1', isCompleted: true },
        { id: 'chk2', text: 'Étape 2', isCompleted: false },
      ],
    })
    await attach(timeBlockId, routineTaskId)
    const plannedDayId = await makePlannedDay({ date: '2026-08-12', dayTemplateId })

    await instantiateRoutineClones(dayTemplateId, plannedDayId)

    const [clone] = await db.tasks.where('plannedDayId').equals(plannedDayId).toArray()
    expect(clone.checklist).toEqual([
      { id: 'chk1', text: 'Étape 1', isCompleted: false },
      { id: 'chk2', text: 'Étape 2', isCompleted: false },
    ])
    // La Routine source, elle, garde son propre état de checklist intact.
    const sourceTask = await db.tasks.get(routineTaskId)
    expect(sourceTask.checklist[0].isCompleted).toBe(true)
  })

  it('instancie plusieurs Routines attachées à la même Plage', async () => {
    const dayTemplateId = await makeDayTemplate()
    const timeBlockId = await makeTimeBlock({ dayTemplateId })
    const routineTaskIdA = await makeRoutineTask({ title: 'Routine A' })
    const routineTaskIdB = await makeRoutineTask({ title: 'Routine B' })
    await attach(timeBlockId, routineTaskIdA)
    await attach(timeBlockId, routineTaskIdB)
    const plannedDayId = await makePlannedDay({ date: '2026-08-12', dayTemplateId })

    await instantiateRoutineClones(dayTemplateId, plannedDayId)

    const clones = await db.tasks.where('plannedDayId').equals(plannedDayId).toArray()
    expect(clones.map((clone) => clone.sourceRoutineId).sort()).toEqual(
      [routineTaskIdA, routineTaskIdB].sort(),
    )
  })

  it("ne fait rien silencieusement si le modèle n'a aucune Plage Horaire", async () => {
    const dayTemplateId = await makeDayTemplate()
    const plannedDayId = await makePlannedDay({ date: '2026-08-12', dayTemplateId })

    await expect(instantiateRoutineClones(dayTemplateId, plannedDayId)).resolves.toBeUndefined()
    expect(await db.tasks.where('plannedDayId').equals(plannedDayId).count()).toBe(0)
  })

  it("ne fait rien silencieusement si aucune Plage n'a de Routine attachée", async () => {
    const dayTemplateId = await makeDayTemplate()
    await makeTimeBlock({ dayTemplateId })
    const plannedDayId = await makePlannedDay({ date: '2026-08-12', dayTemplateId })

    await expect(instantiateRoutineClones(dayTemplateId, plannedDayId)).resolves.toBeUndefined()
    expect(await db.tasks.where('plannedDayId').equals(plannedDayId).count()).toBe(0)
  })

  it('ignore un attachement dont la tâche source a été supprimée, sans lever d’erreur', async () => {
    const dayTemplateId = await makeDayTemplate()
    const timeBlockId = await makeTimeBlock({ dayTemplateId })
    await attach(timeBlockId, crypto.randomUUID())
    const plannedDayId = await makePlannedDay({ date: '2026-08-12', dayTemplateId })

    await expect(instantiateRoutineClones(dayTemplateId, plannedDayId)).resolves.toBeUndefined()
    expect(await db.tasks.where('plannedDayId').equals(plannedDayId).count()).toBe(0)
  })
})
