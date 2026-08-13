import { useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, UNASSIGNED_PLANNED_DAY_ID } from '../db'
import { useIsMounted } from '../hooks/useIsMounted'
import { exportBackup, importDatabase, INVALID_FILE_MSG as BACKUP_INVALID_FILE_MSG } from '../services/backupService'
import './ConfigurationView.css'

function cx(...classes) {
  return classes.filter(Boolean).join(' ')
}

// "Encore en train de saisir" : le focus est sur un CHAMP du formulaire (pas
// sur un de ses boutons Enregistrer/Annuler, tous deux techniquement DANS le
// même `<form>`) — ce sont eux qui signalent que l'utilisateur a terminé ou
// veut partir, pas continuer à taper.
function isFocusedOnFormField(formElement) {
  return Boolean(formElement?.contains(document.activeElement)) && document.activeElement?.tagName !== 'BUTTON'
}

function toMinutes(time) {
  const [hours, minutes] = time.split(':').map(Number)
  return hours * 60 + minutes
}

// A block whose end <= start crosses midnight (e.g. 22:00-01:00); split it
// into its same-day segments so overlap checks stay correct across the wrap.
function toDaySegments(start, end) {
  return start < end ? [[start, end]] : [[start, 1440], [0, end]]
}

function segmentsOverlap(startA, endA, startB, endB) {
  return startA < endB && startB < endA
}

function blocksOverlap(startA, endA, startB, endB) {
  const segmentsA = toDaySegments(startA, endA)
  const segmentsB = toDaySegments(startB, endB)
  return segmentsA.some(([sA, eA]) =>
    segmentsB.some(([sB, eB]) => segmentsOverlap(sA, eA, sB, eB)),
  )
}

// Signale une collision de nom détectée à l'intérieur d'une transaction (donc
// après une re-vérification atomique, pas la simple lecture pré-transaction
// de `dayTemplates`) — distinguée d'une erreur Dexie générique pour afficher
// le bon message sans loguer un faux positif en `console.error`.
class DuplicateTemplateNameError extends Error {
  constructor() {
    super('Une journée type porte déjà ce nom.')
  }
}

// Levée quand la ligne visée par une édition a disparu (ou a été archivée)
// entre le rendu et l'écriture : restauration de sauvegarde, `resetDatabase()`,
// ou suppression depuis un second onglet. Distinguée d'une erreur Dexie
// générique pour dire ce qui s'est réellement passé sans loguer un faux
// positif en `console.error` — le cas est légitime, pas défectueux.
class MissingRowError extends Error {}

// Levée quand la paire (`taskId`, `timeBlockId`) visée par un attachement de
// Routine existe déjà (Story 6.2, revue du 2026-08-12) — même convention que
// `DuplicateTemplateNameError` : distinguée d'une erreur Dexie générique pour
// afficher le bon message sans loguer un faux positif en `console.error`.
class DuplicateRoutineAttachmentError extends Error {
  constructor() {
    super('Cette routine est déjà attachée à cette plage horaire.')
  }
}

// Levée quand la tâche sélectionnée dans le sélecteur d'attachement n'est
// (plus) une Routine au moment de l'écriture — sélection périmée (la case
// « Routine » a été retirée entre le rendu du sélecteur et le clic sur
// Attacher). Re-vérifiée à l'intérieur de la transaction, jamais sur le seul
// instantané de rendu.
class NotARoutineError extends Error {
  constructor() {
    super("Cette tâche n'est plus une routine.")
  }
}

// Generous cap for a local personal task DB backup — guards against picking the wrong file.
export const BACKUP_FILE_MAX_SIZE_BYTES = 50 * 1024 * 1024
// Keeps the success message on screen for a moment before window.location.reload() wipes it.
export const BACKUP_RESTORE_RELOAD_DELAY_MS = 1200

function isValidBackupFile(file) {
  const hasJsonExtension = file.name.toLowerCase().endsWith('.json')
  // file.type is unreliable across OS/browser combos for local files (can be
  // '', 'text/json', 'application/octet-stream'…) — only reject clear mismatches.
  const hasJsonType = file.type === '' || /json/i.test(file.type)
  return hasJsonExtension && hasJsonType && file.size > 0 && file.size <= BACKUP_FILE_MAX_SIZE_BYTES
}

function backupFileName(date = new Date()) {
  const timestamp = date.toISOString().slice(0, 19).replace(/:/g, '-')
  return `routein-sauvegarde-${timestamp}.json`
}

export function ConfigurationView() {
  const [newDayTemplateName, setNewDayTemplateName] = useState('')
  const [selectedDayTemplateId, setSelectedDayTemplateId] = useState(null)
  const [newBlockStart, setNewBlockStart] = useState('')
  const [newBlockEnd, setNewBlockEnd] = useState('')
  const [newBlockCategoryId, setNewBlockCategoryId] = useState('')
  const [templateErrorMsg, setTemplateErrorMsg] = useState('')
  const [blockErrorMsg, setBlockErrorMsg] = useState('')
  const [isSubmittingTemplate, setIsSubmittingTemplate] = useState(false)
  const [isSubmittingBlock, setIsSubmittingBlock] = useState(false)
  const [backupErrorMsg, setBackupErrorMsg] = useState('')
  const [backupSuccessMsg, setBackupSuccessMsg] = useState('')
  const [isSubmittingBackup, setIsSubmittingBackup] = useState(false)
  const [pendingRestoreFile, setPendingRestoreFile] = useState(null)
  const restoreInputRef = useRef(null)
  const restoreDialogRef = useRef(null)
  const dayTemplateNameInputRef = useRef(null)
  const hasSubmittedTemplateRef = useRef(false)
  const blockStartInputRef = useRef(null)
  const hasSubmittedBlockRef = useRef(false)
  const isMountedRef = useIsMounted()

  // Édition/suppression de Journées Types et Plages Horaires (Story 6.1).
  // Verrous scopés par id (AD-7, précédent `pendingTaskIds` de WeekView.jsx) :
  // agir sur un élément de la liste ne bloque pas visuellement les autres.
  const [editingTemplateId, setEditingTemplateId] = useState(null)
  const [editingTemplateName, setEditingTemplateName] = useState('')
  // Miroir synchrone de `editingTemplateId`, mis à jour au même instant que le
  // state (Review finding "Abrupt edit form closure on concurrent save
  // completion") : `submitRenameTemplate` ne doit refermer/effacer le
  // formulaire QUE si c'est encore CET id qui est en édition au moment où son
  // écriture aboutit — sinon la fin (tardive) d'une sauvegarde referme le
  // formulaire d'un AUTRE élément que l'utilisateur a ouvert entre-temps. Un
  // ref est nécessaire ici car deux `setState` distincts (id et name) ne
  // peuvent pas se lire l'un l'autre dans leurs updaters fonctionnels.
  const editingTemplateIdRef = useRef(null)
  // Compteur de génération : incrémenté à chaque frappe dans le champ de
  // renommage (et à l'ouverture/fermeture du formulaire). `submitRenameTemplate`
  // capture la génération courante à l'envoi et ne referme le formulaire que si
  // elle n'a pas bougé depuis — sinon une frappe faite APRÈS l'envoi (avant que
  // l'écriture n'aboutisse) serait silencieusement perdue à la fermeture
  // automatique (trouvé en revue adversariale du 2026-08-10).
  const editingTemplateGenerationRef = useRef(0)
  const [pendingTemplateActionIds, setPendingTemplateActionIds] = useState(() => new Set())
  const pendingTemplateActionIdsRef = useRef(new Set())
  const [editingBlockId, setEditingBlockId] = useState(null)
  const [editingBlockStart, setEditingBlockStart] = useState('')
  const [editingBlockEnd, setEditingBlockEnd] = useState('')
  const [editingBlockCategoryId, setEditingBlockCategoryId] = useState('')
  // Même rôle que `editingTemplateIdRef` ci-dessus, pour les plages horaires.
  const editingBlockIdRef = useRef(null)
  // Même rôle que `editingTemplateGenerationRef` ci-dessus, pour les plages horaires.
  const editingBlockGenerationRef = useRef(0)
  const [pendingBlockActionIds, setPendingBlockActionIds] = useState(() => new Set())
  const pendingBlockActionIdsRef = useRef(new Set())
  // Attacher/détacher une Routine à une Plage Horaire (Story 6.2). Verrou
  // scopé par id, sur le modèle de `pendingBlockActionIds` ci-dessus (AD-7) :
  // la clé est soit l'id du `templateRoutine` détaché, soit `attach:${blockId}`
  // pour un attachement en cours (qui n'a pas encore d'id avant l'écriture).
  const [routineSelections, setRoutineSelections] = useState({})
  const [pendingRoutineActionIds, setPendingRoutineActionIds] = useState(() => new Set())
  const pendingRoutineActionIdsRef = useRef(new Set())
  // UN SEUL état d'erreur pour toutes les Plages (pas une Map par bloc, cf.
  // spec-6-2 « Tension assumée » du round 4), mais il porte le `timeBlockId`
  // concerné : `{ text, timeBlockId }`. C'est ce qui permet de rendre la
  // bannière DANS la Plage où l'utilisateur a agi, et nulle part ailleurs —
  // un message rendu après la liste entière était trop loin de son origine.
  const [routineError, setRoutineError] = useState(null)
  // Dialogue de confirmation partagé par les deux suppressions destructives
  // (modèle ou plage), sur le modèle de `restoreDialogRef` plus bas. Le focus
  // est restitué au déclencheur à la fermeture, comme `assignDialogRef` dans
  // WeekView.jsx (Story 5.4) : un contrôle déjà `disabled` au moment du clic
  // "Annuler"/"Supprimer" ignorerait silencieusement un `.focus()` immédiat.
  const [pendingDelete, setPendingDelete] = useState(null)
  const deleteDialogRef = useRef(null)
  const deleteTriggerRef = useRef(null)
  // Repli de focus quand le déclencheur ("Supprimer X") a été démonté par la
  // suppression elle-même — cf. l'effet de restitution du focus plus bas
  // (Review finding "Zombie Focus on Deletion"). Renseigné au moment de la
  // demande de suppression avec le titre de section encore présent après coup.
  const deleteFallbackFocusRef = useRef(null)
  const templatesHeadingRef = useRef(null)
  const blocksHeadingRef = useRef(null)
  // Repli/déplacement de focus à l'ouverture/fermeture de l'édition d'un
  // modèle ou d'une plage (Review findings "Missing Initial Focus on Edit" et
  // "Missing Focus Restoration on Edit Cancel/Submit"). Contrairement à
  // `deleteTriggerRef` ci-dessus (une seule ref, le déclencheur "Supprimer X"
  // reste monté jusqu'à la suppression effective), le ternaire
  // affichage/édition démonte et remonte un NOUVEAU nœud DOM "Modifier" à
  // chaque bascule : une ref capturée via `event.currentTarget` à l'ouverture
  // pointerait, à la fermeture, vers un nœud déjà détaché. Une `Map` tenue à
  // jour par des refs-callback sur chaque bouton "Modifier" (une par id)
  // permet de retrouver le nœud ACTUEL au moment de la fermeture.
  const templateEditTriggerRefs = useRef(new Map())
  const previousEditingTemplateIdRef = useRef(null)
  const renameTemplateInputRef = useRef(null)
  const editBlockTriggerRefs = useRef(new Map())
  const previousEditingBlockIdRef = useRef(null)
  const editBlockStartInputRef = useRef(null)
  // `editingBlockId` passe aussi de non-null à non-null quand le mécanisme de
  // "suivi du clone" (cf. `submitEditBlock`) bascule l'id d'un formulaire
  // encore ouvert vers son nouveau clone — cette transition ne doit PAS
  // redéplacer le focus (l'utilisateur est peut-être déjà en train de taper
  // dans un AUTRE champ du même formulaire, ou d'avoir cliqué ailleurs) : seul
  // un VRAI clic sur "Modifier" doit le faire. Positionné à `true` uniquement
  // par `startEditBlock`, consommé (remis à `false`) par l'effet correspondant.
  // Sans équivalent côté modèle : un renommage mute la ligne en place, son id
  // ne bascule jamais.
  const shouldFocusBlockFormRef = useRef(false)
  // Porte sur le `<form>` d'édition lui-même (pas un champ précis) : au moment
  // où une sauvegarde tardive fait suivre l'id vers le clone (cf.
  // `submitEditBlock`), on vérifie si l'utilisateur est ENCORE engagé dans ce
  // formulaire (`.contains(document.activeElement)`, avant que le remount ne
  // détache tout) pour décider s'il faut refocaliser le nouveau champ ou, au
  // contraire, ne pas lui arracher un focus qu'il a déjà volontairement déplacé
  // ailleurs (ex. "Annuler").
  const editBlockFormRef = useRef(null)

  // Same fix as ProgressiveInput/TaskEnrichment: now that these fields are
  // actually disabled during submission, a real browser blurs them the
  // instant that happens, and refocusing directly in the .finally() below is
  // too early (that commit hasn't landed in the DOM yet). Gated on a "has
  // submitted" ref so mounting/selecting a day template doesn't itself steal
  // focus.
  useEffect(() => {
    if (!isSubmittingTemplate && hasSubmittedTemplateRef.current) {
      dayTemplateNameInputRef.current?.focus()
    }
  }, [isSubmittingTemplate])

  useEffect(() => {
    if (!isSubmittingBlock && hasSubmittedBlockRef.current) {
      blockStartInputRef.current?.focus()
    }
  }, [isSubmittingBlock])

  useEffect(() => {
    if (pendingDelete === null && deleteTriggerRef.current) {
      // Après une confirmation "Annuler", le déclencheur est toujours dans le
      // DOM : on le refocalise normalement. Après une suppression effective,
      // en revanche, l'élément de liste qui le portait ("Supprimer X") a été
      // démonté par le re-rendu — un `.focus()` sur ce nœud détaché ne fait
      // rien silencieusement, laissant le focus retomber sur <body>. On se
      // replie alors sur le titre de section, toujours présent.
      const target = deleteTriggerRef.current.isConnected
        ? deleteTriggerRef.current
        : deleteFallbackFocusRef.current
      target?.focus()
      deleteTriggerRef.current = null
      deleteFallbackFocusRef.current = null
    }
  }, [pendingDelete])

  // Miroir de l'effet `pendingDelete` ci-dessus, pour l'ouverture/fermeture du
  // renommage d'un modèle : à l'ouverture, le focus entre dans le formulaire ;
  // à la fermeture (Annuler ou soumission), il revient sur le bouton
  // "Modifier" de CET id — retrouvé dans la Map, puisque le nœud capturé à
  // l'ouverture serait déjà démonté (cf. le commentaire sur
  // `templateEditTriggerRefs` plus haut). Le renommage étant une mutation EN
  // PLACE, l'id survit à une soumission réussie : ce bouton est toujours là,
  // remonté avec le nouveau nom, et la Map le retrouve. Le repli sur le titre
  // de section est conservé par PARITÉ avec les deux effets voisins
  // (suppression, édition de plage) et par prudence face à un refactor futur,
  // mais aucun chemin ne l'atteint aujourd'hui : si la ligne disparaît pendant
  // l'édition, son <li> est démonté avec le formulaire qu'il porte, donc plus
  // aucun bouton ne peut déclencher la fermeture qui exécuterait ce repli.
  // Volontairement non testé plutôt que testé par une mise en scène impossible.
  useEffect(() => {
    const previousId = previousEditingTemplateIdRef.current
    if (editingTemplateId === null && previousId !== null) {
      const target = templateEditTriggerRefs.current.get(previousId) ?? templatesHeadingRef.current
      target?.focus()
    } else if (editingTemplateId !== null) {
      renameTemplateInputRef.current?.focus()
    }
    previousEditingTemplateIdRef.current = editingTemplateId
  }, [editingTemplateId])

  // Même rôle que l'effet précédent, pour l'édition d'une plage horaire.
  useEffect(() => {
    const previousId = previousEditingBlockIdRef.current
    if (editingBlockId === null && previousId !== null) {
      const target = editBlockTriggerRefs.current.get(previousId) ?? blocksHeadingRef.current
      target?.focus()
    } else if (editingBlockId !== null && shouldFocusBlockFormRef.current) {
      editBlockStartInputRef.current?.focus()
      shouldFocusBlockFormRef.current = false
    }
    previousEditingBlockIdRef.current = editingBlockId
  }, [editingBlockId])

  const allDayTemplates = useLiveQuery(() => db.dayTemplates.toArray(), [], [])
  const categories = useLiveQuery(() => db.categories.toArray(), [], [])
  const allTimeBlocks = useLiveQuery(
    () =>
      selectedDayTemplateId
        ? db.timeBlocks.where('dayTemplateId').equals(selectedDayTemplateId).toArray()
        : Promise.resolve([]),
    [selectedDayTemplateId],
    [],
  )
  // Toutes les tâches (pas seulement `isRoutine`) : sert aussi à résoudre le
  // titre d'une Routine déjà attachée depuis `templateRoutines.taskId`.
  const allTasks = useLiveQuery(() => db.tasks.toArray(), [], [])
  const allTemplateRoutines = useLiveQuery(() => db.templateRoutines.toArray(), [], [])

  // Un modèle/une plage "supprimé" est en réalité archivé (`archived: true`),
  // pas effacé — les tâches déjà terminées qui le référencent gardent une
  // référence valide (cf. `performArchiveDayTemplate`/`performArchiveTimeBlock`
  // plus bas). Cette vue de gestion ne doit toutefois plus les proposer.
  const dayTemplates = allDayTemplates.filter((template) => !template.archived)
  const timeBlocks = allTimeBlocks.filter((block) => !block.archived)

  const categoriesMap = categories.reduce((acc, category) => {
    acc[category.id] = category
    return acc
  }, {})

  // Routines (Story 6.2) : tâches du Dépôt marquées `isRoutine: true`,
  // proposées dans le sélecteur d'attachement de chaque Plage.
  const routineTasks = allTasks.filter((task) => task.isRoutine)
  const tasksById = allTasks.reduce((acc, task) => {
    acc[task.id] = task
    return acc
  }, {})
  const templateRoutinesByBlockId = allTemplateRoutines.reduce((acc, templateRoutine) => {
    ;(acc[templateRoutine.timeBlockId] ??= []).push(templateRoutine)
    return acc
  }, {})

  const selectedDayTemplate = dayTemplates.find((template) => template.id === selectedDayTemplateId)
  const sortedTimeBlocks = [...timeBlocks].sort((a, b) =>
    a.startTime < b.startTime ? -1 : a.startTime > b.startTime ? 1 : 0,
  )

  const selectDayTemplate = (id) => {
    setSelectedDayTemplateId(id)
    setNewBlockStart('')
    setNewBlockEnd('')
    setNewBlockCategoryId('')
    setBlockErrorMsg('')
    // Même remise à zéro que les champs de Plage ci-dessus, pour l'état
    // d'attache de Routine (Story 6.2, revue du 2026-08-12) : changer de
    // modèle sans réinitialiser laisserait une sélection de routine ou un
    // message d'erreur porter sur des Plages qui ne sont plus affichées.
    setRoutineSelections({})
    // Remet à zéro le texte ET l'id de bloc qui l'accompagne : conservé, il
    // désignerait une Plage qui n'est plus affichée.
    setRoutineError(null)
  }

  const createDayTemplate = async (event) => {
    event.preventDefault()
    if (isSubmittingTemplate) return
    const name = newDayTemplateName.trim()
    if (!name) {
      setTemplateErrorMsg('Le nom de la journée type est requis.')
      return
    }
    // Vérification applicative, pas l'index Dexie (retiré en v11, cf. db.js) :
    // celui-ci couvrait aussi les lignes archivées, ce qui rendait un nom
    // abandonné par un renommage indisponible à jamais. Lecture rapide contre
    // `dayTemplates` (déjà filtré `!archived`) pour un retour immédiat sans
    // ouvrir de transaction dans le cas courant — mais PAS suffisante seule :
    // ce composant n'a qu'un verrou par formulaire (`isSubmittingTemplate`
    // pour la création, `pendingTemplateActionIdsRef` par id pour le
    // renommage), rien n'empêche une création et un renommage vers le même
    // nom d'être tous deux en vol en même temps, chacun ayant lu ce même
    // instantané avant que l'autre n'écrive. La re-vérification AUTHENTIQUE,
    // atomique, a lieu à l'intérieur de la transaction ci-dessous.
    if (dayTemplates.some((template) => template.name === name)) {
      setTemplateErrorMsg('Une journée type porte déjà ce nom.')
      return
    }

    setIsSubmittingTemplate(true)
    hasSubmittedTemplateRef.current = true
    setTemplateErrorMsg('')
    try {
      const id = crypto.randomUUID()
      await db.transaction('rw', db.dayTemplates, async () => {
        // Dexie sérialise les transactions `rw` qui se recoupent sur les
        // mêmes tables : cette lecture et l'`add()` qui suit s'exécutent sans
        // qu'une autre écriture concurrente (création ou renommage) ne
        // puisse s'intercaler entre les deux, contrairement à la lecture
        // pré-transaction ci-dessus.
        const hasActiveDuplicate = await db.dayTemplates
          .where('name')
          .equals(name)
          .and((template) => !template.archived)
          .count()
        if (hasActiveDuplicate > 0) throw new DuplicateTemplateNameError()
        await db.dayTemplates.add({ id, name })
      })
      if (isMountedRef.current) {
        setNewDayTemplateName('')
        selectDayTemplate(id)
      }
    } catch (err) {
      if (err instanceof DuplicateTemplateNameError) {
        if (isMountedRef.current) setTemplateErrorMsg('Une journée type porte déjà ce nom.')
      } else {
        console.error(err)
        if (isMountedRef.current) setTemplateErrorMsg('Impossible de créer ce modèle de journée.')
      }
    } finally {
      if (isMountedRef.current) setIsSubmittingTemplate(false)
    }
  }

  const addTimeBlock = async (event) => {
    event.preventDefault()
    if (isSubmittingBlock || !selectedDayTemplateId) return

    if (!newBlockStart || !newBlockEnd || !newBlockCategoryId) {
      setBlockErrorMsg('Renseignez une heure de début, une heure de fin et une catégorie.')
      return
    }

    const startMinutes = toMinutes(newBlockStart)
    const endMinutes = toMinutes(newBlockEnd)

    if (startMinutes === endMinutes) {
      setBlockErrorMsg("L'heure de début et l'heure de fin ne peuvent pas être identiques.")
      return
    }

    // Une plage qui se termine avant de commencer (ex. Début=14:00, Fin=09:00)
    // n'est PAS un chevauchement minuit légitime (`toDaySegments` gère ça pour
    // les plages EXISTANTES en base) : c'est une saisie erronée qu'il faut
    // rejeter explicitement à la création, plutôt que de créer silencieusement
    // un bloc qui traverserait minuit sans que l'utilisateur l'ait voulu.
    if (startMinutes > endMinutes) {
      setBlockErrorMsg("L'heure de début doit être antérieure à l'heure de fin.")
      return
    }

    const hasOverlap = timeBlocks.some((block) =>
      blocksOverlap(startMinutes, endMinutes, toMinutes(block.startTime), toMinutes(block.endTime)),
    )
    if (hasOverlap) {
      setBlockErrorMsg('Cette plage horaire chevauche une plage existante.')
      return
    }

    setIsSubmittingBlock(true)
    hasSubmittedBlockRef.current = true
    setBlockErrorMsg('')
    try {
      await db.timeBlocks.add({
        id: crypto.randomUUID(),
        dayTemplateId: selectedDayTemplateId,
        categoryId: newBlockCategoryId,
        startTime: newBlockStart,
        endTime: newBlockEnd,
      })
      if (isMountedRef.current) {
        setNewBlockStart('')
        setNewBlockEnd('')
      }
    } catch (err) {
      console.error(err)
      if (isMountedRef.current) setBlockErrorMsg("Impossible d'ajouter cette plage horaire.")
    } finally {
      if (isMountedRef.current) setIsSubmittingBlock(false)
    }
  }

  const startRenameTemplate = (template) => {
    editingTemplateIdRef.current = template.id
    editingTemplateGenerationRef.current += 1
    setEditingTemplateId(template.id)
    setEditingTemplateName(template.name)
    setTemplateErrorMsg('')
  }

  const cancelRenameTemplate = () => {
    editingTemplateIdRef.current = null
    editingTemplateGenerationRef.current += 1
    setEditingTemplateId(null)
    setEditingTemplateName('')
  }

  const submitRenameTemplate = async (event, templateId) => {
    event.preventDefault()
    if (pendingTemplateActionIdsRef.current.has(templateId)) return
    const name = editingTemplateName.trim()
    if (!name) {
      setTemplateErrorMsg('Le nom de la journée type est requis.')
      return
    }
    const currentTemplate = dayTemplates.find((template) => template.id === templateId)
    if (currentTemplate && currentTemplate.name === name) {
      // Nom inchangé : rien à écrire, donc pas la peine d'ouvrir une
      // transaction ni de réveiller les `useLiveQuery` de toutes les vues pour
      // un renommage qui n'en est pas un. On referme simplement le formulaire
      // s'il porte toujours sur cet id, comme une sauvegarde réussie.
      if (editingTemplateIdRef.current === templateId) {
        editingTemplateIdRef.current = null
        setEditingTemplateId(null)
        setEditingTemplateName('')
      }
      return
    }
    // Vérification applicative rapide, pas l'index Dexie (retiré en v11, cf.
    // db.js) : celui-ci couvrait aussi les lignes archivées, ce qui rendait le
    // nom d'un modèle SUPPRIMÉ (donc archivé) indisponible à jamais.
    // Seules les AUTRES lignes ACTIVES comptent — la ligne qu'on renomme
    // elle-même est exclue, sinon un renommage vers son propre nom actuel
    // serait rejeté (cas déjà tranché par le court-circuit ci-dessus, mais
    // gardé explicite ici par robustesse). Comme dans `createDayTemplate`,
    // cette lecture est un instantané pré-transaction, pas une garantie : la
    // re-vérification qui compte a lieu à l'intérieur de la transaction.
    if (dayTemplates.some((template) => template.id !== templateId && template.name === name)) {
      setTemplateErrorMsg('Une journée type porte déjà ce nom.')
      return
    }
    // Capturée AVANT l'écriture : si l'utilisateur retape quoi que ce soit
    // dans ce même champ pendant qu'elle est en vol, `onChange` incrémente ce
    // compteur (trouvé en revue adversariale du 2026-08-10) — la fermeture
    // automatique ci-dessous ne doit alors PAS avoir lieu, sous peine
    // d'effacer une saisie plus récente que celle qui vient d'être envoyée.
    const generation = editingTemplateGenerationRef.current

    pendingTemplateActionIdsRef.current.add(templateId)
    setPendingTemplateActionIds(new Set(pendingTemplateActionIdsRef.current))
    setTemplateErrorMsg('')
    try {
      // Mutation EN PLACE, pas d'archive+clone : ce formulaire n'édite qu'un
      // champ texte, et le nom est la seule chose qu'une Journée Type porte —
      // rien à préserver d'un état antérieur (les horaires et catégories, eux,
      // vivent sur les plages, dont l'édition archive+clone bien, cf.
      // `submitEditBlock`). Un clone obligerait au contraire à repointer plages
      // et journées planifiées vers un nouvel id, jours passés compris : le nom
      // historique ne serait donc préservé nulle part, au prix d'un id mouvant
      // à rattraper partout (essai précédent, réverté).
      await db.transaction('rw', db.dayTemplates, async () => {
        // Re-vérification atomique (cf. `createDayTemplate`) : Dexie sérialise
        // les transactions `rw` qui se recoupent, donc rien ne peut plus
        // s'intercaler entre cette lecture et l'`update()` qui suit.
        // La ligne visée doit encore exister ET être active. Sans ce garde,
        // `update()` renverrait 0 sans rien écrire si elle a disparu, et le
        // formulaire se refermerait comme sur un succès — renommage perdu en
        // silence. Pire pour une ligne ARCHIVÉE : la renommer réécrirait le nom
        // historique d'un modèle supprimé, sous lequel les journées déjà
        // écoulées s'affichent encore. C'est précisément ce que le soft delete
        // existe pour préserver.
        const liveTemplate = await db.dayTemplates.get(templateId)
        if (!liveTemplate || liveTemplate.archived) {
          throw new MissingRowError("Cette journée type n'existe plus.")
        }
        const hasActiveDuplicate = await db.dayTemplates
          .where('name')
          .equals(name)
          .and((template) => !template.archived && template.id !== templateId)
          .count()
        if (hasActiveDuplicate > 0) throw new DuplicateTemplateNameError()
        await db.dayTemplates.update(templateId, { name })
      })
      if (isMountedRef.current) {
        if (editingTemplateIdRef.current === templateId && editingTemplateGenerationRef.current === generation) {
          // Cas nominal : personne n'a retapé depuis l'envoi, on referme.
          editingTemplateIdRef.current = null
          setEditingTemplateId(null)
          setEditingTemplateName('')
        }
        // Sinon (frappe depuis l'envoi, ou formulaire déjà rouvert sur un autre
        // modèle) : rien à faire. La ligne renommée reste ACTIVE sous le même
        // id, donc son <li> — et le formulaire qu'il porte — reste monté avec
        // la saisie la plus récente. C'est tout le mécanisme de "suivi du
        // clone" de l'essai précédent qui disparaît avec le clone.
      }
    } catch (err) {
      if (err instanceof DuplicateTemplateNameError) {
        if (isMountedRef.current) setTemplateErrorMsg('Une journée type porte déjà ce nom.')
      } else if (err instanceof MissingRowError) {
        if (isMountedRef.current) setTemplateErrorMsg(err.message)
      } else {
        console.error(err)
        if (isMountedRef.current) setTemplateErrorMsg('Impossible de renommer ce modèle de journée.')
      }
    } finally {
      pendingTemplateActionIdsRef.current.delete(templateId)
      if (isMountedRef.current) setPendingTemplateActionIds(new Set(pendingTemplateActionIdsRef.current))
    }
  }

  const startEditBlock = (block) => {
    editingBlockIdRef.current = block.id
    editingBlockGenerationRef.current += 1
    shouldFocusBlockFormRef.current = true
    setEditingBlockId(block.id)
    setEditingBlockStart(block.startTime)
    setEditingBlockEnd(block.endTime)
    setEditingBlockCategoryId(block.categoryId)
    setBlockErrorMsg('')
  }

  const cancelEditBlock = () => {
    editingBlockIdRef.current = null
    editingBlockGenerationRef.current += 1
    setEditingBlockId(null)
    setEditingBlockStart('')
    setEditingBlockEnd('')
    setEditingBlockCategoryId('')
  }

  const submitEditBlock = async (event, blockId) => {
    event.preventDefault()
    if (pendingBlockActionIdsRef.current.has(blockId)) return

    if (!editingBlockStart || !editingBlockEnd || !editingBlockCategoryId) {
      setBlockErrorMsg('Renseignez une heure de début, une heure de fin et une catégorie.')
      return
    }

    // Rien de changé DU TOUT : court-circuit avant toute validation, pour
    // qu'une plage existante déjà invalide par ailleurs (import/donnée
    // historique) reste re-soumissible sans écriture.
    const currentBlock = timeBlocks.find((block) => block.id === blockId)
    const areTimesUnchanged =
      currentBlock && currentBlock.startTime === editingBlockStart && currentBlock.endTime === editingBlockEnd
    if (areTimesUnchanged && currentBlock.categoryId === editingBlockCategoryId) {
      if (editingBlockIdRef.current === blockId) {
        editingBlockIdRef.current = null
        setEditingBlockId(null)
        setEditingBlockStart('')
        setEditingBlockEnd('')
        setEditingBlockCategoryId('')
      }
      return
    }

    const startMinutes = toMinutes(editingBlockStart)
    const endMinutes = toMinutes(editingBlockEnd)

    // Les 3 vérifications ci-dessous ne portent QUE sur les heures (égalité,
    // ordre, chevauchement) : les sauter quand `editingBlockStart`/`End`
    // n'ont pas changé, même si la catégorie l'a (ex. re-catégoriser une
    // plage historique/importée déjà invalide par ailleurs, ex. traversant
    // minuit). Le court-circuit "rien de changé" ci-dessus ne suffit pas seul
    // ici : il exige aussi la catégorie inchangée, donc ne couvre pas ce cas
    // précis (trouvé en revue adversariale) — sans ce garde supplémentaire,
    // changer uniquement la catégorie d'une telle plage la rejetterait à tort
    // sur une règle qui ne vise que la SAISIE des heures, pas leur état
    // préexistant.
    if (!areTimesUnchanged) {
      if (startMinutes === endMinutes) {
        setBlockErrorMsg("L'heure de début et l'heure de fin ne peuvent pas être identiques.")
        return
      }

      // Cf. `addTimeBlock` : rejet explicite d'un Début postérieur à la Fin.
      if (startMinutes > endMinutes) {
        setBlockErrorMsg("L'heure de début doit être antérieure à l'heure de fin.")
        return
      }

      const hasOverlap = timeBlocks.some(
        (block) =>
          block.id !== blockId &&
          blocksOverlap(startMinutes, endMinutes, toMinutes(block.startTime), toMinutes(block.endTime)),
      )
      if (hasOverlap) {
        setBlockErrorMsg('Cette plage horaire chevauche une plage existante.')
        return
      }
    }

    // Cf. `submitRenameTemplate` : capturée avant l'écriture pour détecter une
    // frappe/sélection plus récente dans ce même formulaire.
    const generation = editingBlockGenerationRef.current

    pendingBlockActionIdsRef.current.add(blockId)
    setPendingBlockActionIds(new Set(pendingBlockActionIdsRef.current))
    setBlockErrorMsg('')
    try {
      const newBlockId = crypto.randomUUID()
      // Archive+clone, jamais de mutation en place, même raison que pour les
      // journées types : une tâche déjà `completed` sur cette plage garde son
      // `timeBlockId` pointé vers l'ancienne ligne, avec ses horaires et sa
      // catégorie d'origine intacts — son historique n'est jamais réécrit.
      // Seules les tâches NON terminées suivent vers la nouvelle plage.
      // `timeBlocks` n'a pas d'index unique (contrairement à `dayTemplates`) :
      // aucune vérification de doublon n'est nécessaire ici, seul le
      // chevauchement (déjà vérifié ci-dessus) importe.
      //
      // `db.templateRoutines` fait partie de la transaction depuis la Story 6.2
      // (revue du 2026-08-13) : c'est ici le SEUL site du code qui migre des
      // références d'un ancien id de plage vers un nouveau, donc le seul qui
      // doive faire suivre les attachements de Routine. Sans lui, éditer les
      // horaires d'une Plage laissait ses attachements sur le bloc archivé —
      // plus jamais lus par `instantiateRoutineClones` (filtre `!archived`) ni
      // rendus dans l'UI, donc irrécupérables même à la main.
      await db.transaction('rw', db.timeBlocks, db.tasks, db.templateRoutines, async () => {
        // Relecture DEPUIS L'INTÉRIEUR de la transaction. Plus aucune écriture
        // ne repointe `timeBlocks.dayTemplateId` depuis que le renommage mute
        // la ligne en place (cf. `submitRenameTemplate`), donc cette valeur ne
        // peut plus diverger d'un instantané de rendu : ce n'est pas pour elle
        // qu'on relit. C'est pour confirmer que la ligne EXISTE toujours —
        // `timeBlocks` peut avoir été vidée entre-temps par une restauration de
        // sauvegarde ou un `resetDatabase()`. Sans ce garde, le `get` rendrait
        // `undefined` et le déréférencement ci-dessous lèverait un TypeError
        // maquillé en « Impossible de modifier cette plage horaire. ».
        const liveBlock = await db.timeBlocks.get(blockId)
        if (!liveBlock) throw new MissingRowError("Cette plage horaire n'existe plus.")
        await db.timeBlocks.add({
          id: newBlockId,
          dayTemplateId: liveBlock.dayTemplateId,
          categoryId: editingBlockCategoryId,
          startTime: editingBlockStart,
          endTime: editingBlockEnd,
        })
        await db.timeBlocks.update(blockId, { archived: true })
        await db.tasks
          .where('timeBlockId')
          .equals(blockId)
          .and((task) => task.status !== 'completed')
          .modify({ timeBlockId: newBlockId })
        // Les attachements de Routine suivent la Plage éditée, exactement comme
        // les tâches non terminées ci-dessus — et TOUS, sans filtre : un
        // attachement vit sur le modèle, pas sur une date, il n'a donc pas
        // d'équivalent de l'exception « déjà terminée » qui fige un historique.
        // À ne pas confondre avec `performArchiveTimeBlock` (SUPPRESSION d'une
        // Plage), qui laisse délibérément ses attachements en place sans les
        // purger (comportement épinglé, cf. spec-6-2 Design Notes) : ici
        // l'utilisateur n'a rien supprimé, il a seulement corrigé des horaires.
        await db.templateRoutines
          .where('timeBlockId')
          .equals(blockId)
          .modify({ timeBlockId: newBlockId })
      })
      if (isMountedRef.current) {
        if (editingBlockIdRef.current === blockId && editingBlockGenerationRef.current === generation) {
          // Cas nominal : personne n'a retapé depuis l'envoi, on referme.
          editingBlockIdRef.current = null
          setEditingBlockId(null)
          setEditingBlockStart('')
          setEditingBlockEnd('')
          setEditingBlockCategoryId('')
        } else if (editingBlockIdRef.current === blockId) {
          // Même suivi de clone que `submitRenameTemplate`, même raison : le
          // garde de génération empêche la fermeture automatique, mais la
          // plage que ce formulaire affiche vient d'être archivée et va
          // disparaître de `timeBlocks` (filtré `!archived`) au prochain
          // rendu, démontant le formulaire avec elle. Faire suivre
          // `editingBlockId` vers le clone garde `isEditingBlock` vrai — le
          // formulaire reste affiché avec sa saisie la plus récente — et
          // dirige un envoi suivant vers la ligne active plutôt que vers un id
          // déjà archivé sans plus rien à repointer. Même vérification de
          // focus que `submitRenameTemplate` avant de faire suivre le champ.
          shouldFocusBlockFormRef.current = isFocusedOnFormField(editBlockFormRef.current)
          editingBlockIdRef.current = newBlockId
          setEditingBlockId(newBlockId)
        }
      }
    } catch (err) {
      if (err instanceof MissingRowError) {
        if (isMountedRef.current) setBlockErrorMsg(err.message)
      } else {
        console.error(err)
        if (isMountedRef.current) setBlockErrorMsg('Impossible de modifier cette plage horaire.')
      }
    } finally {
      pendingBlockActionIdsRef.current.delete(blockId)
      if (isMountedRef.current) setPendingBlockActionIds(new Set(pendingBlockActionIdsRef.current))
    }
  }

  // Suppression d'une Plage Horaire = archivage (`archived: true`), pas
  // suppression physique : une tâche déjà TERMINÉE dans cette plage garde sa
  // référence intacte (`timeBlockId` toujours résoluble) pour ne jamais
  // réécrire l'historique. Seules les tâches non terminées perdent leur
  // plage (`timeBlockId: null`) — la journée, elle, reste inchangée.
  const performArchiveTimeBlock = (blockId) =>
    db.transaction('rw', db.timeBlocks, db.tasks, async () => {
      await db.timeBlocks.update(blockId, { archived: true })
      await db.tasks
        .where('timeBlockId')
        .equals(blockId)
        .and((task) => task.status !== 'completed')
        .modify({ timeBlockId: null })
    })

  // Suppression d'une Journée Type = archivage en cascade (`archived: true`)
  // sur ses plages horaires et les `PlannedDay` qui l'utilisent — jamais de
  // suppression physique, pour ne pas corrompre l'historique des tâches déjà
  // terminées qui les référencent encore. Seules les tâches NON terminées
  // sont remises au Dépôt (aucun orphelin `plannedDayId` parmi celles-ci) ;
  // une tâche déjà terminée garde sa référence, désormais vers des lignes
  // archivées mais toujours résolubles.
  const performArchiveDayTemplate = (dayTemplateId) =>
    db.transaction('rw', db.dayTemplates, db.timeBlocks, db.plannedDays, db.tasks, async () => {
      const plannedDayIds = await db.plannedDays.where('dayTemplateId').equals(dayTemplateId).primaryKeys()
      await db.dayTemplates.update(dayTemplateId, { archived: true })
      await db.timeBlocks.where('dayTemplateId').equals(dayTemplateId).modify({ archived: true })
      await db.plannedDays.where('dayTemplateId').equals(dayTemplateId).modify({ archived: true })
      if (plannedDayIds.length > 0) {
        await db.tasks
          .where('plannedDayId')
          .anyOf(plannedDayIds)
          // Un clone de Routine (Story 6.2, `sourceRoutineId` défini) n'est
          // jamais renvoyé au Dépôt par ce mécanisme, au même titre que
          // `cycleJump.js` et la branche `existingNext` de `performDuplicate`
          // (WeekView.jsx) : les 3 seuls mécanismes existants qui renvoient une
          // tâche au Dépôt ou la déplacent l'excluent tous.
          .and((task) => task.status !== 'completed' && !task.sourceRoutineId)
          .modify({ plannedDayId: UNASSIGNED_PLANNED_DAY_ID, timeBlockId: null })
      }
    })

  const requestDeleteTemplate = (template, triggerElement) => {
    // Défense en profondeur : `confirmDelete` revérifie déjà ce verrou, mais
    // le faire aussi ici évite que cette fonction ne redevienne un point
    // d'entrée non protégé si un futur appelant oubliait la vérification
    // faite aujourd'hui par ses seuls boutons appelants.
    if (pendingTemplateActionIdsRef.current.has(template.id)) return
    const dialog = deleteDialogRef.current
    if (!dialog || dialog.open) return
    dialog.showModal()
    deleteTriggerRef.current = triggerElement
    deleteFallbackFocusRef.current = templatesHeadingRef.current
    setPendingDelete({ kind: 'template', id: template.id, label: template.name })
  }

  const requestDeleteBlock = (block, triggerElement) => {
    if (pendingBlockActionIdsRef.current.has(block.id)) return
    const dialog = deleteDialogRef.current
    if (!dialog || dialog.open) return
    dialog.showModal()
    deleteTriggerRef.current = triggerElement
    deleteFallbackFocusRef.current = blocksHeadingRef.current
    setPendingDelete({ kind: 'block', id: block.id, label: `${block.startTime} – ${block.endTime}` })
  }

  const closeDeleteConfirm = () => {
    deleteDialogRef.current?.close()
    if (isMountedRef.current) setPendingDelete(null)
  }

  const confirmDelete = async () => {
    if (!pendingDelete) return
    const { kind, id } = pendingDelete
    const idsRef = kind === 'template' ? pendingTemplateActionIdsRef : pendingBlockActionIdsRef
    const setIds = kind === 'template' ? setPendingTemplateActionIds : setPendingBlockActionIds
    if (idsRef.current.has(id)) return

    idsRef.current.add(id)
    setIds(new Set(idsRef.current))
    try {
      if (kind === 'template') {
        await performArchiveDayTemplate(id)
        if (isMountedRef.current && selectedDayTemplateId === id) selectDayTemplate(null)
      } else {
        await performArchiveTimeBlock(id)
      }
    } catch (err) {
      console.error(err)
      if (isMountedRef.current) {
        if (kind === 'template') setTemplateErrorMsg('Impossible de supprimer ce modèle.')
        else setBlockErrorMsg('Impossible de supprimer cette plage horaire.')
      }
    } finally {
      idsRef.current.delete(id)
      if (isMountedRef.current) setIds(new Set(idsRef.current))
      closeDeleteConfirm()
    }
  }

  // Attache une Routine (tâche `isRoutine: true` du Dépôt) à une Plage
  // Horaire du modèle en cours d'édition (Story 6.2). L'association vit sur le
  // modèle, jamais sur une date (AD-9) : elle ne fait qu'ajouter une ligne à
  // `templateRoutines`, sans toucher `plannedDays`. Pas de contrainte
  // d'unicité PORTÉE PAR LE SCHÉMA (plusieurs Routines par Plage, une Routine
  // attachable à plusieurs Plages restent possibles) — mais un même couple
  // (`taskId`,`timeBlockId`) exact ne peut pas être attaché deux fois : cette
  // unicité-là est re-vérifiée de façon atomique À L'INTÉRIEUR de la
  // transaction d'écriture, jamais via un index Dexie seul (AD-7, même
  // convention que `createDayTemplate`/`submitRenameTemplate`). La tâche
  // choisie est elle aussi re-vérifiée `isRoutine:true` dans cette même
  // transaction : la lecture pré-transaction (`routineTasks`) peut être périmée
  // si la case « Routine » vient d'être retirée entre le rendu et le clic.
  const attachRoutine = async (timeBlockId) => {
    const pendingKey = `attach:${timeBlockId}`
    if (pendingRoutineActionIdsRef.current.has(pendingKey)) return
    const taskId = routineSelections[timeBlockId]
    if (!taskId) {
      setRoutineError({ text: 'Choisissez une routine avant de l’attacher.', timeBlockId })
      return
    }

    pendingRoutineActionIdsRef.current.add(pendingKey)
    setPendingRoutineActionIds(new Set(pendingRoutineActionIdsRef.current))
    setRoutineError(null)
    try {
      await db.transaction('rw', db.templateRoutines, db.tasks, async () => {
        const liveTask = await db.tasks.get(taskId)
        if (!liveTask || !liveTask.isRoutine) throw new NotARoutineError()
        const hasDuplicate = await db.templateRoutines
          .where('timeBlockId')
          .equals(timeBlockId)
          .and((templateRoutine) => templateRoutine.taskId === taskId)
          .count()
        if (hasDuplicate > 0) throw new DuplicateRoutineAttachmentError()
        await db.templateRoutines.add({ id: crypto.randomUUID(), timeBlockId, taskId })
      })
      if (isMountedRef.current) {
        setRoutineSelections((current) => ({ ...current, [timeBlockId]: '' }))
      }
    } catch (err) {
      if (err instanceof DuplicateRoutineAttachmentError || err instanceof NotARoutineError) {
        if (isMountedRef.current) setRoutineError({ text: err.message, timeBlockId })
      } else {
        console.error(err)
        if (isMountedRef.current) {
          setRoutineError({ text: "Impossible d'attacher cette routine.", timeBlockId })
        }
      }
    } finally {
      pendingRoutineActionIdsRef.current.delete(pendingKey)
      if (isMountedRef.current) setPendingRoutineActionIds(new Set(pendingRoutineActionIdsRef.current))
    }
  }

  // Détacher ne touche jamais les clones déjà instanciés dans des journées
  // passées ou futures (spec-6-2, matrice I/O « Détachement ») : ce n'est
  // qu'une ligne `templateRoutines` en moins, plus aucune instanciation future
  // pour cette Plage.
  // `timeBlockId` n'est pas utilisé par l'écriture (l'id du `templateRoutine`
  // suffit) : il ne sert qu'à situer un éventuel message d'erreur dans la Plage
  // où l'utilisateur a cliqué — cf. `routineError`.
  const detachRoutine = async (templateRoutineId, timeBlockId) => {
    if (pendingRoutineActionIdsRef.current.has(templateRoutineId)) return
    pendingRoutineActionIdsRef.current.add(templateRoutineId)
    setPendingRoutineActionIds(new Set(pendingRoutineActionIdsRef.current))
    setRoutineError(null)
    try {
      await db.templateRoutines.delete(templateRoutineId)
    } catch (err) {
      console.error(err)
      if (isMountedRef.current) {
        setRoutineError({ text: 'Impossible de détacher cette routine.', timeBlockId })
      }
    } finally {
      pendingRoutineActionIdsRef.current.delete(templateRoutineId)
      if (isMountedRef.current) setPendingRoutineActionIds(new Set(pendingRoutineActionIdsRef.current))
    }
  }

  const downloadBackup = async () => {
    if (isSubmittingBackup) return
    setIsSubmittingBackup(true)
    setBackupErrorMsg('')
    setBackupSuccessMsg('')
    try {
      const blob = await exportBackup(db)
      const url = URL.createObjectURL(blob)
      try {
        const link = document.createElement('a')
        link.href = url
        link.download = backupFileName()
        // Must be attached to the document for the click to reliably trigger
        // a download in every browser (notably older Firefox).
        document.body.appendChild(link)
        link.click()
        link.remove()
      } finally {
        // Deferred, not immediate: revoking synchronously can cancel the
        // download before the browser has actually read the blob.
        setTimeout(() => URL.revokeObjectURL(url), 0)
      }
      if (isMountedRef.current) setBackupSuccessMsg('Sauvegarde téléchargée.')
    } catch (err) {
      console.error(err)
      if (isMountedRef.current) setBackupErrorMsg('Impossible de générer la sauvegarde.')
    } finally {
      if (isMountedRef.current) setIsSubmittingBackup(false)
    }
  }

  const triggerRestore = () => {
    if (isSubmittingBackup) return
    restoreInputRef.current?.click()
  }

  const restoreBackup = (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file || isSubmittingBackup) return

    if (!isValidBackupFile(file)) {
      setBackupErrorMsg(BACKUP_INVALID_FILE_MSG)
      setBackupSuccessMsg('')
      return
    }

    setBackupErrorMsg('')
    setBackupSuccessMsg('')
    setPendingRestoreFile(file)
    restoreDialogRef.current?.showModal()
  }

  const closeRestoreConfirm = () => {
    if (!isMountedRef.current) return
    setPendingRestoreFile(null)
    restoreDialogRef.current?.close()
  }

  const confirmRestore = async () => {
    if (!pendingRestoreFile || isSubmittingBackup) return
    const file = pendingRestoreFile

    setIsSubmittingBackup(true)
    setBackupErrorMsg('')
    setBackupSuccessMsg('')
    try {
      await importDatabase(db, file)
      if (isMountedRef.current) setBackupSuccessMsg('Données restaurées avec succès.')
      // Hors de la garde de montage, volontairement : la base vient d'être
      // remplacée sur disque. Si l'utilisateur quitte l'onglet Configuration
      // pendant l'import, l'application tournerait sur des données périmées
      // sans jamais recharger — le rechargement doit survivre au démontage.
      setTimeout(() => {
        window.location.reload()
      }, BACKUP_RESTORE_RELOAD_DELAY_MS)
    } catch (err) {
      console.error(err)
      if (isMountedRef.current) {
        setBackupErrorMsg(err.message)
        setIsSubmittingBackup(false)
      }
    } finally {
      closeRestoreConfirm()
    }
  }

  return (
    <div className="configuration-view">
      <section className="configuration-view__section">
        <h2 className="configuration-view__heading" ref={templatesHeadingRef} tabIndex={-1}>
          Journées types
        </h2>
        {templateErrorMsg && (
          <div className="configuration-view__error" role="alert">
            {templateErrorMsg}
          </div>
        )}

        {dayTemplates.length === 0 && (
          <p className="configuration-view__empty">Aucune journée type pour le moment.</p>
        )}

        <ul className="configuration-view__templates" aria-label="Journées types">
          {dayTemplates.map((template) => {
            const isEditingTemplate = editingTemplateId === template.id
            const isTemplatePending = pendingTemplateActionIds.has(template.id)
            return (
              <li key={template.id} className="configuration-view__template-item">
                {isEditingTemplate ? (
                  <form
                    className="configuration-view__rename-form"
                    aria-label={`Renommer ${template.name}`}
                    aria-busy={isTemplatePending ? 'true' : undefined}
                    onSubmit={(event) => submitRenameTemplate(event, template.id)}
                  >
                    <input
                      ref={renameTemplateInputRef}
                      type="text"
                      className="configuration-view__input"
                      aria-label="Nouveau nom de la journée type"
                      aria-disabled={isTemplatePending ? 'true' : undefined}
                      value={editingTemplateName}
                      maxLength={50}
                      onChange={(event) => {
                        editingTemplateGenerationRef.current += 1
                        setEditingTemplateName(event.target.value)
                      }}
                    />
                    <button
                      type="submit"
                      className="configuration-view__submit"
                      aria-disabled={isTemplatePending ? 'true' : undefined}
                    >
                      Enregistrer
                    </button>
                    <button
                      type="button"
                      className="configuration-view__item-action"
                      aria-disabled={isTemplatePending ? 'true' : undefined}
                      onClick={() => {
                        // Annuler ne peut pas interrompre l'écriture déjà en
                        // vol (Review finding "Illusion of Disabled Forms") :
                        // masquer le formulaire pendant qu'elle tourne encore
                        // donnerait l'illusion d'avoir stoppé un renommage qui
                        // s'appliquera quand même.
                        if (isTemplatePending) return
                        cancelRenameTemplate()
                      }}
                    >
                      Annuler
                    </button>
                  </form>
                ) : (
                  <>
                    <button
                      type="button"
                      aria-pressed={template.id === selectedDayTemplateId}
                      className={cx(
                        'configuration-view__template',
                        template.id === selectedDayTemplateId && 'configuration-view__template--selected',
                      )}
                      onClick={() => selectDayTemplate(template.id)}
                    >
                      {template.name}
                    </button>
                    <button
                      type="button"
                      ref={(node) => {
                        if (node) templateEditTriggerRefs.current.set(template.id, node)
                        else templateEditTriggerRefs.current.delete(template.id)
                      }}
                      className="configuration-view__item-action"
                      aria-label={`Modifier ${template.name}`}
                      aria-disabled={isTemplatePending ? 'true' : undefined}
                      onClick={() => {
                        if (isTemplatePending) return
                        startRenameTemplate(template)
                      }}
                    >
                      Modifier
                    </button>
                    <button
                      type="button"
                      className="configuration-view__item-action"
                      aria-label={`Supprimer ${template.name}`}
                      aria-disabled={isTemplatePending ? 'true' : undefined}
                      onClick={(event) => {
                        if (isTemplatePending) return
                        requestDeleteTemplate(template, event.currentTarget)
                      }}
                    >
                      Supprimer
                    </button>
                  </>
                )}
              </li>
            )
          })}
        </ul>

        <form
          className="configuration-view__form"
          aria-label="Créer une journée type"
          aria-busy={isSubmittingTemplate ? 'true' : undefined}
          onSubmit={createDayTemplate}
        >
          <input
            ref={dayTemplateNameInputRef}
            type="text"
            className="configuration-view__input"
            placeholder="Nouvelle journée type…"
            aria-label="Nom de la journée type"
            value={newDayTemplateName}
            maxLength={50}
            disabled={isSubmittingTemplate}
            onChange={(event) => setNewDayTemplateName(event.target.value)}
          />
          <button type="submit" className="configuration-view__submit" disabled={isSubmittingTemplate}>
            Créer
          </button>
        </form>
      </section>

      {selectedDayTemplate && (
        <section className="configuration-view__section">
          <h3 className="configuration-view__heading" ref={blocksHeadingRef} tabIndex={-1}>
            Plages horaires — {selectedDayTemplate.name}
          </h3>

          {sortedTimeBlocks.length === 0 && (
            <p className="configuration-view__empty">Aucune plage horaire pour le moment.</p>
          )}

          <ul className="configuration-view__blocks">
            {sortedTimeBlocks.map((block) => {
              const category = categoriesMap[block.categoryId]
              const isEditingBlock = editingBlockId === block.id
              const isBlockPending = pendingBlockActionIds.has(block.id)
              const isAttachPending = pendingRoutineActionIds.has(`attach:${block.id}`)
              // Horaires de la Plage, réutilisés à la fois pour désambiguïser
              // les `aria-label` de « Détacher » (deux Plages peuvent porter la
              // MÊME Routine, donc produire deux libellés identiques) et pour
              // situer l'erreur de routine.
              const blockTimeLabel = `${block.startTime} – ${block.endTime}`
              return (
                <li
                  key={block.id}
                  className="configuration-view__block"
                  style={{ backgroundColor: isEditingBlock ? undefined : (category?.color ?? 'var(--color-muted)') }}
                >
                  {isEditingBlock ? (
                    <form
                      ref={editBlockFormRef}
                      className="configuration-view__form configuration-view__form--block"
                      aria-label={`Modifier la plage ${block.startTime} – ${block.endTime}`}
                      aria-busy={isBlockPending ? 'true' : undefined}
                      onSubmit={(event) => submitEditBlock(event, block.id)}
                    >
                      <label className="configuration-view__field">
                        Début
                        <input
                          ref={editBlockStartInputRef}
                          type="time"
                          value={editingBlockStart}
                          aria-disabled={isBlockPending ? 'true' : undefined}
                          onChange={(event) => {
                            editingBlockGenerationRef.current += 1
                            setEditingBlockStart(event.target.value)
                          }}
                        />
                      </label>
                      <label className="configuration-view__field">
                        Fin
                        <input
                          type="time"
                          value={editingBlockEnd}
                          aria-disabled={isBlockPending ? 'true' : undefined}
                          onChange={(event) => {
                            editingBlockGenerationRef.current += 1
                            setEditingBlockEnd(event.target.value)
                          }}
                        />
                      </label>
                      <label className="configuration-view__field">
                        Catégorie
                        <select
                          value={editingBlockCategoryId}
                          aria-disabled={isBlockPending ? 'true' : undefined}
                          onChange={(event) => {
                            editingBlockGenerationRef.current += 1
                            setEditingBlockCategoryId(event.target.value)
                          }}
                        >
                          <option value="">Choisir…</option>
                          {categories.map((cat) => (
                            <option key={cat.id} value={cat.id}>
                              {cat.name}
                            </option>
                          ))}
                        </select>
                      </label>
                      <button
                        type="submit"
                        className="configuration-view__submit"
                        aria-disabled={isBlockPending ? 'true' : undefined}
                      >
                        Enregistrer
                      </button>
                      <button
                        type="button"
                        className="configuration-view__item-action"
                        aria-disabled={isBlockPending ? 'true' : undefined}
                        onClick={() => {
                          // Cf. le formulaire de renommage : annuler ne stoppe
                          // pas une écriture déjà en vol.
                          if (isBlockPending) return
                          cancelEditBlock()
                        }}
                      >
                        Annuler
                      </button>
                    </form>
                  ) : (
                    <>
                      <div className="configuration-view__block-main">
                        <div className="configuration-view__block-info">
                          <span className="configuration-view__block-time">
                            {block.startTime} – {block.endTime}
                          </span>
                          <span className="configuration-view__block-category">
                            {category?.name ?? 'Sans catégorie'}
                          </span>
                        </div>
                        <div className="configuration-view__block-actions">
                          <button
                            type="button"
                            ref={(node) => {
                              if (node) editBlockTriggerRefs.current.set(block.id, node)
                              else editBlockTriggerRefs.current.delete(block.id)
                            }}
                            className="configuration-view__item-action"
                            aria-label={`Modifier la plage ${block.startTime} – ${block.endTime}`}
                            aria-disabled={isBlockPending ? 'true' : undefined}
                            onClick={() => {
                              if (isBlockPending) return
                              startEditBlock(block)
                            }}
                          >
                            Modifier
                          </button>
                          <button
                            type="button"
                            className="configuration-view__item-action"
                            aria-label={`Supprimer la plage ${block.startTime} – ${block.endTime}`}
                            aria-disabled={isBlockPending ? 'true' : undefined}
                            onClick={(event) => {
                              if (isBlockPending) return
                              requestDeleteBlock(block, event.currentTarget)
                            }}
                          >
                            Supprimer
                          </button>
                        </div>
                      </div>

                      <div className="configuration-view__block-routines">
                        <p className="configuration-view__block-routines-heading">Routines attachées</p>
                        {(templateRoutinesByBlockId[block.id] ?? []).length === 0 ? (
                          <p className="configuration-view__empty">Aucune routine attachée.</p>
                        ) : (
                          <ul className="configuration-view__routine-list">
                            {templateRoutinesByBlockId[block.id].map((templateRoutine) => {
                              const routineTask = tasksById[templateRoutine.taskId]
                              const isRoutinePending = pendingRoutineActionIds.has(templateRoutine.id)
                              return (
                                <li key={templateRoutine.id} className="configuration-view__routine-item">
                                  <span>{routineTask ? routineTask.title : 'Tâche supprimée'}</span>
                                  <button
                                    type="button"
                                    className="configuration-view__item-action"
                                    // Suffixé par les horaires de la Plage, sur
                                    // le modèle de « Supprimer la plage » :
                                    // sans lui, la même Routine attachée à deux
                                    // Plages produit deux boutons au libellé
                                    // strictement identique. Le cas orphelin
                                    // reprend le texte visible (« Tâche
                                    // supprimée »), pas une paraphrase.
                                    aria-label={`Détacher la routine ${
                                      routineTask ? routineTask.title : 'Tâche supprimée'
                                    } – ${blockTimeLabel}`}
                                    aria-disabled={isRoutinePending ? 'true' : undefined}
                                    onClick={() => {
                                      if (isRoutinePending) return
                                      detachRoutine(templateRoutine.id, block.id)
                                    }}
                                  >
                                    Détacher
                                  </button>
                                </li>
                              )
                            })}
                          </ul>
                        )}
                        <div className="configuration-view__routine-attach">
                          <label className="configuration-view__field">
                            Attacher une routine
                            {/* `aria-disabled` sans `disabled`, comme tous les
                                verrous scopés par id de ce fichier : un
                                contrôle réellement désactivé perd le focus
                                clavier au commit (cf. WeekView.jsx). C'est donc
                                le garde inline `if (isAttachPending) return`
                                qui porte le refus, comme sur les 7 autres
                                contrôles `aria-disabled` cliquables du
                                fichier. */}
                            <select
                              value={routineSelections[block.id] ?? ''}
                              aria-disabled={isAttachPending ? 'true' : undefined}
                              onChange={(event) => {
                                if (isAttachPending) return
                                const value = event.target.value
                                setRoutineSelections((current) => ({
                                  ...current,
                                  [block.id]: value,
                                }))
                              }}
                            >
                              <option value="">Choisir…</option>
                              {routineTasks.map((task) => (
                                <option key={task.id} value={task.id}>
                                  {task.title}
                                </option>
                              ))}
                            </select>
                          </label>
                          <button
                            type="button"
                            className="configuration-view__submit"
                            aria-disabled={isAttachPending ? 'true' : undefined}
                            onClick={() => {
                              if (isAttachPending) return
                              attachRoutine(block.id)
                            }}
                          >
                            Attacher
                          </button>
                        </div>

                        {routineError?.timeBlockId === block.id && (
                          <div className="configuration-view__error" role="alert">
                            {routineError.text}
                          </div>
                        )}
                      </div>
                    </>
                  )}
                </li>
              )
            })}
          </ul>

          {blockErrorMsg && (
            <div className="configuration-view__error" role="alert">
              {blockErrorMsg}
            </div>
          )}

          <form
            className="configuration-view__form configuration-view__form--block"
            aria-label="Ajouter une plage horaire"
            aria-busy={isSubmittingBlock ? 'true' : undefined}
            onSubmit={addTimeBlock}
          >
            <label className="configuration-view__field">
              Début
              <input
                ref={blockStartInputRef}
                type="time"
                value={newBlockStart}
                disabled={isSubmittingBlock}
                onChange={(event) => setNewBlockStart(event.target.value)}
              />
            </label>
            <label className="configuration-view__field">
              Fin
              <input
                type="time"
                value={newBlockEnd}
                disabled={isSubmittingBlock}
                onChange={(event) => setNewBlockEnd(event.target.value)}
              />
            </label>
            <label className="configuration-view__field">
              Catégorie
              <select
                value={newBlockCategoryId}
                disabled={isSubmittingBlock}
                onChange={(event) => setNewBlockCategoryId(event.target.value)}
              >
                <option value="">Choisir…</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </label>
            <button type="submit" className="configuration-view__submit" disabled={isSubmittingBlock}>
              Ajouter
            </button>
          </form>
        </section>
      )}

      <section className="configuration-view__section configuration-view__backup">
        <h2 className="configuration-view__heading">Sauvegarde &amp; Restauration</h2>
        <p className="configuration-view__empty">
          Téléchargez une copie complète de vos données, ou restaurez-les depuis un fichier de sauvegarde.
        </p>

        <div
          className={cx(
            backupErrorMsg && 'configuration-view__error',
            backupSuccessMsg && 'configuration-view__success',
          )}
          role="alert"
        >
          {backupErrorMsg || backupSuccessMsg}
        </div>

        <div
          className="configuration-view__backup-actions"
          aria-busy={isSubmittingBackup ? 'true' : undefined}
        >
          <button
            type="button"
            className="configuration-view__submit"
            onClick={downloadBackup}
            disabled={isSubmittingBackup}
          >
            Sauvegarder
          </button>
          <button
            type="button"
            className="configuration-view__submit"
            onClick={triggerRestore}
            disabled={isSubmittingBackup}
          >
            Restaurer
          </button>
          <input
            ref={restoreInputRef}
            type="file"
            accept=".json"
            hidden
            aria-hidden="true"
            tabIndex={-1}
            onChange={restoreBackup}
          />
        </div>
      </section>

      <dialog
        ref={restoreDialogRef}
        className="configuration-view__dialog"
        onCancel={closeRestoreConfirm}
        onClick={(event) => {
          if (event.target === restoreDialogRef.current) closeRestoreConfirm()
        }}
      >
        <p>
          Cette opération remplace l&rsquo;intégralité de vos données actuelles par le contenu du fichier
          sélectionné. Cette action est irréversible.
        </p>
        <div className="configuration-view__dialog-actions">
          <button type="button" onClick={closeRestoreConfirm} disabled={isSubmittingBackup}>
            Annuler
          </button>
          <button
            type="button"
            className="configuration-view__dialog-confirm"
            onClick={confirmRestore}
            disabled={isSubmittingBackup}
          >
            Confirmer
          </button>
        </div>
      </dialog>

      <dialog
        ref={deleteDialogRef}
        className="configuration-view__dialog"
        aria-label="Confirmation de suppression"
        onClose={closeDeleteConfirm}
        onCancel={closeDeleteConfirm}
        onClick={(event) => {
          if (event.target === deleteDialogRef.current) closeDeleteConfirm()
        }}
      >
        <p>
          {pendingDelete?.kind === 'template'
            ? `Supprimer la journée type « ${pendingDelete.label} » ? Ses plages horaires ne seront plus utilisables et les tâches en attente qui lui étaient affectées reviendront au Dépôt (l'historique des tâches déjà terminées est conservé). Cette action est irréversible.`
            : `Supprimer la plage horaire ${pendingDelete?.label ?? ''} ? Les tâches en attente qui lui étaient affectées resteront dans leur journée, sans plage horaire (l'historique des tâches déjà terminées est conservé). Cette action est irréversible.`}
        </p>
        <div className="configuration-view__dialog-actions">
          <button type="button" onClick={closeDeleteConfirm}>
            Annuler
          </button>
          <button type="button" className="configuration-view__dialog-confirm" onClick={confirmDelete}>
            Supprimer
          </button>
        </div>
      </dialog>
    </div>
  )
}
