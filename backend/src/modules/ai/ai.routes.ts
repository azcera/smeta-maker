import { json, Router } from 'express'
import { AppError } from '../../utils/appError'
import { requestSchema } from './ai.schema'
import { createAiReply } from './ai.service'
import { privateApi, requireAccount } from '../auth/auth.routes'
import { accountId, rateLimit } from '../../middleware/rateLimit'

export const aiRouter = Router()
let requests: number[] = []
let active = 0

aiRouter.post('/ai/estimate', privateApi, requireAccount, (_req, _res, next) => {
	if (process.env.NODE_ENV === 'production' && process.env.AI_PUBLIC_ENABLED !== 'true') {
		return next(new AppError('ИИ-помощник пока недоступен.', 503))
	}
	next()
}, rateLimit(5, 60_000, accountId), json({ limit: '256kb', inflate: false }), async (req, res) => {
	const input = requestSchema.safeParse(req.body)
	if (!input.success) throw new AppError('Запрос чата слишком большой или содержит данные в неподдерживаемом формате.', 400)
	const now = Date.now()
	requests = requests.filter(time => now - time < 60_000)
	if (active >= 3 || requests.length >= 24) {
		res.set('Retry-After', '10')
		throw new AppError('Сейчас много запросов к ИИ. Попробуйте чуть позже.', 429)
	}
	requests.push(now)
	active++
	try {
		res.set('Cache-Control', 'no-store').json(await createAiReply(input.data))
	} finally {
		active--
	}
})
