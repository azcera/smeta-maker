import { create } from 'zustand'
import { nanoid } from 'nanoid'
import { askAi, buildDraft, readEstimate } from './aiDraft'
import type { AiReply, AiRequest, DraftStep, Estimate, RateChoice, RoomPlan } from './aiDraft'
import { trainingProjectId, useSmetaStore } from '../../store/smetaStore'

type Message = AiRequest['history'][number] & { openEstimate?: boolean; catalog?: AiReply['catalog']; clarification?: AiReply['clarification'] }
type Pending = { base: Estimate; operations: DraftStep[]; choices: Record<number, RateChoice> }
type Chat = {
	messages: Message[]
	plans: RoomPlan[]
	pending: Pending | null
	text: string
	busy: boolean
	error: string
}

const emptyChat: Chat = { messages: [], plans: [], pending: null, text: '', busy: false, error: '' }
const staleDraftMessage = 'Смета изменилась после создания черновика. Отклоните черновик, чтобы продолжить работу с обновлённой сметой.'
export const useAiChat = create<Chat>(() => emptyChat)
const minutes = Number(import.meta.env.VITE_AI_CHAT_TTL_MINUTES)
const ttl = Number.isFinite(minutes) && minutes > 0 ? Math.min(minutes * 60_000, 2_147_483_647) : 86_400_000
let expiry: ReturnType<typeof setTimeout> | undefined
let expiresAt = 0
let active: AbortController | undefined

export function resetChat() {
	clearTimeout(expiry)
	active?.abort()
	active = undefined
	expiresAt = 0
	useAiChat.setState(emptyChat)
}

useSmetaStore.subscribe((state, previous) => {
	if (state.activeProjectId !== previous.activeProjectId) resetChat()
})

export function touchChat() {
	if (expiresAt && Date.now() >= expiresAt) resetChat()
	clearTimeout(expiry)
	expiresAt = Date.now() + ttl
	expiry = setTimeout(resetChat, ttl)
}

export function setChatText(text: string) {
	touchChat()
	useAiChat.setState({ text })
}

export function chooseRate(index: number, choice: RateChoice) {
	touchChat()
	const { pending, busy } = useAiChat.getState()
	if (!pending || busy) return
	const choices = { ...pending.choices, [index]: choice }
	try {
		buildDraft(pending.base, pending.operations, choices)
		useAiChat.setState({ pending: { ...pending, choices }, error: '' })
	} catch (error) {
		useAiChat.setState({ error: error instanceof Error ? error.message : 'Не удалось изменить расценку.' })
	}
}

export function discardDraft() {
	touchChat()
	useAiChat.setState({ pending: null, error: '' })
}

const normalizeProjectName = (text: string) =>
	text.normalize('NFC').toLowerCase().replace(/ё/g, 'е').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()

function readReferenceEstimates(message: string): NonNullable<AiRequest['referenceEstimates']> {
	const { projects, activeProjectId } = useSmetaStore.getState()
	if (activeProjectId === trainingProjectId) return []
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
	return [...matched].filter(({ id }) => id !== activeProjectId).map(project => {
		const { objectName, places, transportCost, trashCost, isTransportCost, isTrashCost } = project.data
		return {
			objectName, transportCost, trashCost, isTransportCost, isTrashCost,
			places: places.map(({ name, works }) => ({
				name, works: works.map(({ name, unit, price, quantity }) => ({ name, unit, price, quantity }))
			}))
		}
	})
}

export async function sendChatMessage(answer?: string) {
	touchChat()
	const { busy, messages, plans, text, pending } = useAiChat.getState()
	const message = (answer ?? text).trim()
	if (!message || busy) return
	const base = readEstimate()
	if (pending && JSON.stringify(base) !== JSON.stringify(pending.base)) {
		useAiChat.setState({ error: staleDraftMessage })
		return
	}
	const controller = new AbortController()
	active = controller
	const next: Message[] = [...messages.slice(-58), { role: 'user', content: message }]
	useAiChat.setState({ messages: next, text: answer ? text : '', busy: true, error: '' })
	try {
		const referenceEstimates = readReferenceEstimates(message)
		const draft = pending && buildDraft(pending.base, pending.operations, pending.choices)
		const result = await askAi({
			message,
			history: messages.slice(-12).map(({ role, content }) => ({ role, content })),
			plans: plans.map(({ name, width, length, height, openings }) => ({ name, width, length, height, openings })),
			estimate: draft ? draft.estimate : base,
			draftContext: draft ? { unpricedWorkIds: [...draft.unpricedWorkIds] } : undefined,
			referenceEstimates: referenceEstimates.length ? referenceEstimates : undefined
		}, controller.signal)
		if (active !== controller) return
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
		useAiChat.setState({
			messages: [...next, { role: 'assistant', content: result.message, catalog: result.catalog, clarification: result.clarification }],
			plans: result.plans,
			pending: nextPending,
			busy: false
		})
	} catch (error) {
		if (active !== controller) return
		useAiChat.setState({ messages, text: useAiChat.getState().text || (answer ? '' : message), busy: false, error: error instanceof Error ? error.message : 'Не удалось отправить запрос.' })
	} finally {
		if (active === controller) active = undefined
	}
}

export function applyDraft() {
	touchChat()
	const { pending, messages, busy } = useAiChat.getState()
	if (!pending || busy) return
	if (JSON.stringify(readEstimate()) !== JSON.stringify(pending.base)) {
		useAiChat.setState({ error: staleDraftMessage })
		return
	}
	try {
		const draft = buildDraft(pending.base, pending.operations, pending.choices)
		if (draft.unresolved || !draft.changes.length) return
		const { updateProject, collapsedIds, setCollapsedIds } = useSmetaStore.getState()
		updateProject({
			...draft.estimate,
			importedTable: null
		})
		setCollapsedIds(collapsedIds.filter(id => draft.estimate.places.some(place => place.id === id)))
		useAiChat.setState({
			pending: null,
			error: '',
			messages: [...messages.slice(-59), { role: 'assistant', content: 'Изменения применены к текущей смете.', openEstimate: true }]
		})
	} catch (error) {
		useAiChat.setState({ error: error instanceof Error ? error.message : 'Не удалось применить черновик.' })
	}
}
