import { nanoid } from 'nanoid'
import { create } from 'zustand'
import type { AiReply, AiRequest, DraftStep, Estimate, RateChoice, RoomPlan } from './aiDraft'

type Message = AiRequest['history'][number] & {
	projectId?: string
	catalog?: AiReply['catalog']
	clarification?: AiReply['clarification']
}

export type SavedChat = {
	messages: Message[]
	plans: RoomPlan[]
	pending: { base: Estimate; operations: DraftStep[]; choices: Record<number, RateChoice> } | null
	text: string
}

type ChatEntry = SavedChat & { id: string; updatedAt: number }

const emptyChat = { messages: [], plans: [], pending: null, text: '', busy: false, error: '' }
const storageError = 'Не удалось сохранить историю в браузере.'

function chatTitle({ messages, text }: SavedChat) {
	const prompt = messages.find(message => message.role === 'user')?.content ?? text
	return prompt.trim().replace(/\s+/g, ' ').slice(0, 100) || 'Чат без названия'
}

export function createChatHistory(accountId: string | undefined, projectId: string | undefined, cancelRequest: () => void) {
	const scope = 'smeta-ai-chats:v1:' + JSON.stringify([accountId, projectId])
	const prefix = scope + ':chat:'
	const entries = new Map<string, ChatEntry>()
	let chatId = nanoid()
	let historyError = ''

	if (accountId && typeof window !== 'undefined') {
		try {
			const storage = window.localStorage
			for (let index = 0; index < storage.length; index++) {
				const key = storage.key(index)
				if (!key?.startsWith(prefix)) continue
				try {
					const entry = JSON.parse(storage.getItem(key) ?? 'null') as ChatEntry | null
					if (entry?.id === key.slice(prefix.length) && Array.isArray(entry.messages)
						&& Array.isArray(entry.plans) && typeof entry.text === 'string' && Number.isFinite(entry.updatedAt)) {
						entries.set(entry.id, entry)
					}
				} catch {
					// Keep the other chats if one entry cannot be read.
				}
			}
			const selected = storage.getItem(scope)
			if (selected && entries.has(selected)) chatId = selected
		} catch {
			historyError = 'Не удалось загрузить историю из браузера.'
		}
	}

	const listHistory = () => [...entries.values()]
		.sort((first, second) => second.updatedAt - first.updatedAt)
		.map(entry => ({ id: entry.id, title: chatTitle(entry), updatedAt: entry.updatedAt }))

	const useAiChat = create<SavedChat & {
		busy: boolean
		error: string
		chatId: string
		history: ReturnType<typeof listHistory>
		historyError: string
	}>(() => ({ ...emptyChat, ...entries.get(chatId), chatId, history: listHistory(), historyError }))

	function selectChat(id: string) {
		cancelRequest()
		useAiChat.setState({ ...emptyChat, ...entries.get(id), chatId: id })
		if (!accountId || typeof window === 'undefined') return
		try {
			window.localStorage.setItem(scope, id)
		} catch {
			useAiChat.setState({ historyError: storageError })
		}
	}

	function saveChat(snapshot: SavedChat) {
		const { chatId } = useAiChat.getState()
		const hasContent = Boolean(snapshot.messages.length || snapshot.text.trim())
		if (!hasContent && !entries.has(chatId)) return
		const entry = { ...snapshot, id: chatId, updatedAt: Date.now() }
		if (hasContent) entries.set(chatId, entry)
		else entries.delete(chatId)
		useAiChat.setState({ history: listHistory() })
		if (!accountId || typeof window === 'undefined') return
		try {
			if (hasContent) window.localStorage.setItem(prefix + chatId, JSON.stringify(entry))
			else window.localStorage.removeItem(prefix + chatId)
			window.localStorage.setItem(scope, chatId)
			useAiChat.setState({ historyError: '' })
		} catch {
			useAiChat.setState({ historyError: storageError })
		}
	}

	function openChat(id: string) {
		if (id !== useAiChat.getState().chatId && entries.has(id)) selectChat(id)
	}

	function startNewChat() {
		const { messages, text } = useAiChat.getState()
		if (messages.length || text) selectChat(nanoid())
	}

	function disposeChat() {
		cancelRequest()
		entries.clear()
		useAiChat.setState({ ...emptyChat, chatId: nanoid(), history: [], historyError: '' })
	}

	return { useAiChat, saveChat, openChat, startNewChat, disposeChat }
}
