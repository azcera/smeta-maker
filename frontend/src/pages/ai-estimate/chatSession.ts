import { useAuth } from '../../api/authApi'
import { nanoid } from 'nanoid'
import { askAi, buildDraft, readEstimate } from './aiDraft'
import type { AiRequest, DraftStep, RateChoice } from './aiDraft'
import { createChatHistory } from './chatHistory'
import type { SavedChat } from './chatHistory'
import { trainingProjectId, useSmetaStore } from '../../store/smetaStore'

const staleDraftMessage = 'Смета изменилась после создания черновика. Отклоните черновик, чтобы продолжить работу с обновлённой сметой.'

const normalizeProjectName = (text: string) =>
	text.normalize('NFC').toLowerCase().replace(/ё/g, 'е').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()

function readReferenceEstimates(message: string, projectId: string | undefined): NonNullable<AiRequest['referenceEstimates']> {
	const { projects } = useSmetaStore.getState()
	if (projectId === trainingProjectId) return []
	const query = ` ${normalizeProjectName(message)} `
	const mentions = Object.values(projects).flatMap(project => {
		if (project.id === trainingProjectId) return []
		const name = normalizeProjectName(project.data.objectName)
		if (!name) return []
		return Array.from(query.matchAll(new RegExp(`(?<= )${name}(?= )`, 'gu')), match => ({
			project, start: match.index, end: match.index + name.length
		}))
	})
	const matched = new Set(mentions.filter(mention => !mentions.some(other =>
		other.start <= mention.start && other.end >= mention.end
		&& (other.start < mention.start || other.end > mention.end)
	)).map(({ project }) => project))
	return [...matched].filter(({ id }) => id !== projectId).map(project => {
		const { objectName, places, transportCost, trashCost, isTransportCost, isTrashCost } = project.data
		return {
			objectName, transportCost, trashCost, isTransportCost, isTrashCost,
			places: places.map(({ name, works }) => ({
				name, works: works.map(({ name, unit, price, quantity }) => ({ name, unit, price, quantity }))
			}))
		}
	})
}

function createChatSession(projectId?: string) {
	let active: { controller: AbortController; messages: SavedChat['messages']; retryText: string } | undefined
	const { useAiChat, saveChat, openChat, startNewChat, disposeChat } = createChatHistory(useAuth.getState().account?.id, projectId, () => {
		active?.controller.abort()
		active = undefined
	})

	function updateChat(update: Partial<ReturnType<typeof useAiChat.getState>>) {
		useAiChat.setState(update)
		const { messages, plans, pending, text, busy } = useAiChat.getState()
		if (busy && active) {
			// A reload or a chat switch makes the unfinished request available to retry.
			saveChat({ messages: active.messages, plans, pending, text: text || active.retryText })
		} else {
			saveChat({ messages, plans, pending, text })
		}
	}

	function setChatText(text: string) {
		updateChat({ text })
	}

	function chooseRate(index: number, choice: RateChoice) {
		const { pending, busy } = useAiChat.getState()
		if (!pending || busy) return
		const choices = { ...pending.choices, [index]: choice }
		try {
			buildDraft(pending.base, pending.operations, choices)
			updateChat({ pending: { ...pending, choices }, error: '' })
		} catch (error) {
			useAiChat.setState({ error: error instanceof Error ? error.message : 'Не удалось изменить расценку.' })
		}
	}

	function discardDraft() {
		updateChat({ pending: null, error: '' })
	}

	async function sendChatMessage(answer?: string) {
		const { busy, messages, plans, text, pending } = useAiChat.getState()
		const message = (answer ?? text).trim()
		if (!message || busy) return
		const base = readEstimate(projectId)
		if (pending && JSON.stringify(base) !== JSON.stringify(pending.base)) {
			useAiChat.setState({ error: staleDraftMessage })
			return
		}
		const controller = new AbortController()
		const request = { controller, messages, retryText: answer ? '' : message }
		active = request
		const next: SavedChat['messages'] = [...messages, { role: 'user', content: message }]
		updateChat({ messages: next, text: answer ? text : '', busy: true, error: '' })
		try {
			const referenceEstimates = readReferenceEstimates(message, projectId)
			const draft = pending && buildDraft(pending.base, pending.operations, pending.choices)
			const result = await askAi({
				newProject: projectId ? undefined : true,
				message,
				history: messages.slice(-12).map(({ role, content }) => ({ role, content })),
				plans: plans.map(({ name, width, length, height, openings }) => ({ name, width, length, height, openings })),
				estimate: draft ? draft.estimate : base,
				draftContext: draft ? { unpricedWorkIds: [...draft.unpricedWorkIds] } : undefined,
				referenceEstimates: referenceEstimates.length ? referenceEstimates : undefined
			}, controller.signal)
			if (active !== request) return
			let nextPending = result.discardDraft ? null : pending
			if (!result.discardDraft && result.operations.length) {
				const operations = result.operations.map((operation, index): DraftStep => ({
					...operation,
					startsBatch: index === 0,
					draftId: operation.type === 'addPlace' || operation.type === 'addWork' ? nanoid() : undefined
				}))
				nextPending = {
					base: pending?.base ?? base,
					operations: [...(pending?.operations ?? []), ...operations],
					choices: pending?.choices ?? {}
				}
				buildDraft(nextPending.base, nextPending.operations, nextPending.choices)
			}
			updateChat({
				messages: [...next, { role: 'assistant', content: result.message, catalog: result.catalog, clarification: result.clarification }],
				plans: result.plans,
				pending: nextPending,
				busy: false
			})
		} catch (error) {
			if (active !== request) return
			updateChat({ messages, text: useAiChat.getState().text || request.retryText, busy: false, error: error instanceof Error ? error.message : 'Не удалось отправить запрос.' })
		} finally {
			if (active === request) active = undefined
		}
	}

	function applyDraft() {
		const { pending, messages, busy } = useAiChat.getState()
		if (!pending || busy) return
		if (JSON.stringify(readEstimate(projectId)) !== JSON.stringify(pending.base)) {
			useAiChat.setState({ error: staleDraftMessage })
			return
		}
		try {
			const draft = buildDraft(pending.base, pending.operations, pending.choices)
			if (draft.unresolved || !draft.changes.length) return
			const { activeProjectId, createProject, updateProject, collapsedIds, setCollapsedIds } = useSmetaStore.getState()
			let targetId = projectId
			if (!projectId) {
				targetId = createProject(draft.estimate.objectName.trim() || 'Новый проект', draft.estimate)
			} else {
				if (activeProjectId !== projectId) return
				updateProject({ ...draft.estimate, importedTable: null })
				setCollapsedIds(collapsedIds.filter(id => draft.estimate.places.some(place => place.id === id)))
			}
			updateChat({
				pending: null,
				error: '',
				messages: [...messages, {
					role: 'assistant',
					content: projectId ? 'Изменения применены к текущей смете.' : 'Проект создан.',
					projectId: targetId
				}]
			})
		} catch (error) {
			useAiChat.setState({ error: error instanceof Error ? error.message : 'Не удалось применить черновик.' })
		}
	}
	return { useAiChat, startNewChat, openChat, disposeChat, setChatText, chooseRate, discardDraft, sendChatMessage, applyDraft }
}

let standaloneChat: ReturnType<typeof createChatSession> | undefined
let projectChat: { id: string; session: ReturnType<typeof createChatSession> } | undefined

function resetProjectChat() {
	projectChat?.session.disposeChat()
	projectChat = undefined
}

useSmetaStore.subscribe((state, previous) => {
	if (state.activeProjectId !== previous.activeProjectId) resetProjectChat()
})

useAuth.subscribe((state, previous) => {
	if (state.account?.id !== previous.account?.id) {
		resetProjectChat()
		standaloneChat?.disposeChat()
		standaloneChat = undefined
	}
})

export function getChatSession(projectId?: string) {
	if (!projectId) return standaloneChat ??= createChatSession()
	if (projectChat?.id !== projectId) {
		resetProjectChat()
		projectChat = { id: projectId, session: createChatSession(projectId) }
	}
	return projectChat.session
}
