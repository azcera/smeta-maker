import { create } from 'zustand'
import { API_URL } from './apiUrl'

type Account = { id: string }
export const useAuth = create<{ account: Account | null }>(() => ({ account: null }))
const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('smeta-auth')
let sessionCheck: Promise<Account | null> | undefined
let lastActivityCheck = 0

function withSessionLock<T>(callback: () => Promise<T>): Promise<T> {
	return navigator.locks ? navigator.locks.request('smeta-auth', callback) : callback()
}

function post(path: string, init: RequestInit = {}) {
	const headers = new Headers(init.headers)
	headers.set('X-Smeta-Request', '1')
	return fetch(`${API_URL}${path}`, { ...init, headers, method: 'POST', credentials: 'include', cache: 'no-store' })
}

async function readAccount(response: Response): Promise<Account> {
	const body = await response.json().catch(() => null)
	if (!response.ok || typeof body?.id !== 'string') {
		throw new Error(body?.error || 'Не удалось подключиться к серверу. Попробуйте ещё раз.')
	}
	return { id: body.id }
}

export function checkSession(): Promise<Account | null> {
	if (!sessionCheck) {
		sessionCheck = withSessionLock(async () => {
			const response = await post('/auth/session')
			const account = response.status === 401 ? null : await readAccount(response)
			useAuth.setState({ account })
			lastActivityCheck = Date.now()
			return account
		}).finally(() => { sessionCheck = undefined })
	}
	return sessionCheck
}

channel?.addEventListener('message', () => {
	useAuth.setState({ account: null })
	void checkSession().catch(() => {})
})

export function recordActivity() {
	if (useAuth.getState().account && Date.now() - lastActivityCheck >= 60_000) {
		lastActivityCheck = Date.now()
		void checkSession().catch(() => {})
	}
}

export function signIn(phone: string, password: string) {
	return withSessionLock(async () => {
		const account = await readAccount(await post('/auth/login', {
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ phone, password })
		}))
		useAuth.setState({ account })
		lastActivityCheck = Date.now()
		channel?.postMessage('changed')
	})
}

export function signOut() {
	return withSessionLock(async () => {
		const response = await post('/auth/logout')
		if (!response.ok) throw new Error('Не удалось выйти из аккаунта. Попробуйте ещё раз.')
		useAuth.setState({ account: null })
		channel?.postMessage('changed')
	})
}

export async function accountFetch(path: string, init: RequestInit) {
	const account = useAuth.getState().account
	if (!account) throw new Error('Войдите в аккаунт.')
	const headers = new Headers(init.headers)
	headers.set('X-Smeta-Account', account.id)
	const response = await post(path, { ...init, headers })
	if (response.status === 401 || response.status === 409) {
		const current = await checkSession()
		if (response.status === 401 && current?.id === account.id) {
			return post(path, { ...init, headers })
		}
		throw new Error('Сессия изменилась. Откройте смету и повторите действие.')
	}
	return response
}
