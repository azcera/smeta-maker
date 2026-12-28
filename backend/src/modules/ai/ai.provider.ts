import { env } from '../../config/env'
import { AppError } from '../../utils/appError'
import { getGigaChatToken, invalidateGigaChatToken, isGigaChatEndpoint } from './ai.gigachat'
import { modelMessages } from './ai.messages'
import { replySchema, type AiReply, type AiRequest, type CatalogOption } from './ai.schema'

async function throwProviderError(url: URL, response: Response): Promise<never> {
	if (response.status === 400) {
		const body = await response.json().catch(() => null)
		const error = (Array.isArray(body) ? body[0] : body)?.error
		const { message, status } = error ?? {}
		console.warn('AI provider returned HTTP 400')
		if (url.hostname === 'generativelanguage.googleapis.com') {
			if (typeof message === 'string' && /user location is not supported/i.test(message)) {
				throw new AppError('Gemini API недоступен из региона, откуда облачная функция отправляет запросы.', 502)
			}
			if (status === 'INVALID_ARGUMENT') {
				throw new AppError('Gemini отклонил параметры запроса (INVALID_ARGUMENT). Проверьте AI_MODEL и параметры генерации.', 502)
			}
			if (status === 'FAILED_PRECONDITION') {
				throw new AppError('Gemini отклонил запрос (FAILED_PRECONDITION). Проверьте доступность API для региона функции и проекта Google.', 502)
			}
			throw new AppError('Gemini вернул HTTP 400 без распознанной причины. Проверьте модель и настройки проекта Google.', 502)
		}
	}
	switch (response.status) {
		case 401:
			throw new AppError('Сервис ИИ вернул HTTP 401. Проверьте AI_API_KEY в активной версии функции.', 502)
		case 403: {
			if (url.hostname === 'api.groq.com') {
				const body = await response.json().catch(() => null)
				const code = body?.error?.code
				if (code === 'model_permission_blocked_org') {
					throw new AppError('Groq вернул HTTP 403. Модель заблокирована в настройках организации Groq.', 502)
				}
				if (code === 'model_permission_blocked_project') {
					throw new AppError('Groq вернул HTTP 403. Модель заблокирована в настройках проекта Groq.', 502)
				}
			}
			throw new AppError('Сервис ИИ вернул HTTP 403. Провайдер запретил доступ. Проверьте права проекта и доступность API для региона функции.', 502)
		}
		case 402:
			throw new AppError('На балансе API-провайдера недостаточно средств. Пополните баланс и повторите запрос.', 402)
		case 429:
			throw new AppError('API-провайдер ограничил частоту запросов. Повторите чуть позже.', 429)
		default:
			throw new AppError(`Сервис ИИ вернул HTTP ${response.status}. ${response.status < 500 ? 'Проверьте AI_BASE_URL и AI_MODEL.' : 'Повторите запрос чуть позже.'}`, 502)
	}
}

export async function askModel(url: URL, input: AiRequest, categories: string[], matches: CatalogOption[], signal: AbortSignal, catalogChecked = false, requiredClarification?: AiReply['clarification']) {
	const gigaChat = isGigaChatEndpoint(url)
	const timeoutMessage = gigaChat ? 'Модель GigaChat не успела сформировать ответ.' : 'Сервис ИИ не успел ответить. Повторите запрос.'
	const messages = modelMessages(input, categories, matches, catalogChecked, requiredClarification)
	for (let attempt = 0; attempt < 2; attempt++) {
		const apiKey = env.aiApiKey
		const token = gigaChat && apiKey ? await getGigaChatToken(apiKey, signal) : apiKey
		let response: Response
		try {
			response = await fetch(url, {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json',
					...(token && { Authorization: `Bearer ${token}` })
				},
				body: JSON.stringify({
					model: env.aiModel, messages, max_tokens: 8192,
					...(!gigaChat && { response_format: { type: 'json_object' } }),
					...(url.hostname === 'api.deepseek.com' && { thinking: { type: 'disabled' } })
				}),
				signal
			})
		} catch {
			if (signal.aborted) throw new AppError(timeoutMessage, 504)
			throw new AppError('Не удалось подключиться к сервису ИИ. Проверьте доступность адреса AI_BASE_URL на сервере.', 502)
		}
		if (!response.ok) {
			if (response.status === 503 && attempt === 0 && !response.headers.has('Retry-After')) {
				await response.body?.cancel()
				await new Promise(resolve => setTimeout(resolve, 1000))
				if (signal.aborted) throw new AppError(timeoutMessage, 504)
				continue
			}
			if (gigaChat && response.status === 401) {
				invalidateGigaChatToken(token)
				if (attempt === 0) continue
				throw new AppError('GigaChat отклонил токен доступа (HTTP 401). Проверьте, что ключ выпущен для GigaChat API для физлиц.', 502)
			}
			return throwProviderError(url, response)
		}
		try {
			const result: { choices?: { message?: { content?: string } }[] } = await response.json()
			return replySchema.parse(JSON.parse(result.choices?.[0]?.message?.content ?? ''))
		} catch {
			if (signal.aborted) throw new AppError(timeoutMessage, 504)
			if (attempt === 0) messages.push({ role: 'user', content: 'Верни полный JSON-объект по указанной схеме. Проверь названия полей и типы.' })
		}
	}
	throw new AppError('ИИ вернул ответ в неверном формате. Попробуйте повторить запрос.', 502)
}
