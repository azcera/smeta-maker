import { create } from 'zustand'
import { askAi, buildDraft, readEstimate } from './aiDraft'
import type { AiReply, AiRequest, DraftOperation, Estimate, RateChoice, RoomPlan } from './aiDraft'
import { trainingProjectId, useSmetaStore } from '../../store/smetaStore'

type Message = AiRequest['history'][number] & { openEstimate?: boolean; catalog?: AiReply['catalog'] }
type Pending = { base: Estimate; operations: DraftOperation[]; choices: Record<number, RateChoice> }
type Chat = {
	messages: Message[]
	plans: RoomPlan[]
	pending: Pending | null
	text: string
	busy: boolean
	error: string
}

const emptyChat: Chat = { messages: [], plans: [], pending: null, text: '', busy: false, error: '' }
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
	const { pending } = useAiChat.getState()
	if (pending) useAiChat.setState({ pending: { ...pending, choices: { ...pending.choices, [index]: choice } } })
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

export async function sendChatMessage() {
	touchChat()
	const { busy, messages, plans, text, pending } = useAiChat.getState()
	const message = text.trim()
	if (!message || busy) return
	const base = readEstimate()
	const controller = new AbortController()
	active = controller
	const next: Message[] = [...messages.slice(-58), { role: 'user', content: message }]
	useAiChat.setState({ messages: next, text: '', busy: true, error: '' })
	try {
		const referenceEstimates = readReferenceEstimates(message)
		const result = await askAi({
			message,
			history: messages.slice(-12).map(({ role, content }) => ({ role, content })),
			pendingDraft: pending ? JSON.stringify(pending.operations.map((operation, index) => {
				if (operation.type !== 'addWork' && operation.type !== 'updateWork') return operation
				const { rates, suggestedRate, ...work } = operation
				const choice = pending.choices[index]
				const catalogId = choice?.value ?? suggestedRate
				const rate = rates?.find(item => String(item.id) === String(catalogId))
				return { ...work, ...(rate && { catalogId: rate.id, name: rate.name, unit: rate.unit }), choice }
			})).slice(0, 18000) : undefined,
			plans: plans.map(({ name, width, length, height, openings }) => ({ name, width, length, height, openings })),
			estimate: base,
			referenceEstimates: referenceEstimates.length ? referenceEstimates : undefined
		}, controller.signal)
		if (active !== controller) return
		const operations = result.operations
		useAiChat.setState({
			messages: [...next, { role: 'assistant', content: result.message, catalog: result.catalog }],
			plans: result.plans,
			pending: operations.length ? { base, operations, choices: {} } : result.discardDraft ? null : pending,
			busy: false
		})
	} catch (error) {
		if (active !== controller) return
		useAiChat.setState({ messages, text: useAiChat.getState().text || message, busy: false, error: error instanceof Error ? error.message : 'Не удалось отправить запрос.' })
	} finally {
		if (active === controller) active = undefined
	}
}

export function applyDraft() {
	touchChat()
	const { pending, messages, busy } = useAiChat.getState()
	if (!pending || busy) return
	if (JSON.stringify(readEstimate()) !== JSON.stringify(pending.base)) {
		useAiChat.setState({ pending: null, error: 'Смета изменилась после запроса. Попросите помощника обновить черновик.' })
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
