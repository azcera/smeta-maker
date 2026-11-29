import { randomUUID } from 'node:crypto'
import { AppError } from '../../utils/appError'

let cachedToken: { value: string; expiresAt: number } | undefined
let tokenRequest: Promise<string> | undefined

export function isGigaChatEndpoint(url: URL) {
	return url.origin === 'https://api.giga.chat' && url.pathname === '/v1/chat/completions'
}

const authTimeout = 'Сервер авторизации GigaChat не успел выдать токен доступа.'

async function requestToken(key: string): Promise<string> {
	const signal = AbortSignal.timeout(3000)
	const response = await fetch('https://ngw.devices.sberbank.ru:9443/api/v2/oauth', {
		method: 'POST',
		headers: {
			Authorization: `Basic ${key}`,
			'Content-Type': 'application/x-www-form-urlencoded',
			Accept: 'application/json',
			RqUID: randomUUID()
		},
		body: new URLSearchParams({ scope: 'GIGACHAT_API_PERS' }),
		redirect: 'error',
		signal
	}).catch((error: unknown) => {
		if (signal.aborted) throw new AppError(authTimeout, 504)
		const cause = (error as { cause?: { code?: unknown } })?.cause
		const code = typeof cause?.code === 'string' && /^[A-Z][A-Z0-9_]{1,63}$/.test(cause.code) ? cause.code : undefined
		if (code && /^(?:CERT_|ERR_TLS_|SELF_SIGNED_|DEPTH_ZERO_|UNABLE_TO_)/.test(code)) {
			throw new AppError(`Node.js не доверяет сертификату авторизации GigaChat (${code}). Локально запустите бэкенд с NODE_EXTRA_CA_CERTS.`, 502)
		}
		if (code) throw new AppError(`Не удалось подключиться к серверу авторизации GigaChat (${code}).`, 502)
		throw new AppError('Не удалось подключиться к серверу авторизации GigaChat.', 502)
	})
	if (!response.ok) {
		throw new AppError(`Сервер авторизации GigaChat вернул HTTP ${response.status}. Проверьте ключ авторизации и доступ к API для физлиц.`, 502)
	}
	const data = await response.json().catch(() => null)
	if (signal.aborted) throw new AppError(authTimeout, 504)
	if (typeof data?.access_token !== 'string' || !data.access_token) {
		throw new AppError('GigaChat не вернул токен доступа.', 502)
	}
	const expiresAt = typeof data.expires_at === 'number' ? data.expires_at : 0
	cachedToken = { value: data.access_token, expiresAt: expiresAt < 1e12 ? expiresAt * 1000 : expiresAt }
	return cachedToken.value
}

export async function getGigaChatToken(key: string, deadline: AbortSignal): Promise<string> {
	if (deadline.aborted) throw new AppError(authTimeout, 504)
	if (cachedToken && cachedToken.expiresAt > Date.now() + 60000) return cachedToken.value
	const request = tokenRequest ??= requestToken(key).finally(() => { tokenRequest = undefined })
	let onAbort: (() => void) | undefined
	const interrupted = new Promise<never>((_, reject) => {
		onAbort = () => reject(new AppError(authTimeout, 504))
		deadline.addEventListener('abort', onAbort, { once: true })
	})
	try {
		return await Promise.race([request, interrupted])
	} finally {
		if (onAbort) deadline.removeEventListener('abort', onAbort)
	}
}

export function invalidateGigaChatToken(token: string | undefined) {
	if (cachedToken?.value === token) cachedToken = undefined
}
