import { json, Router } from 'express'
import { AppError } from '../../utils/appError'
import { requestSchema } from './ai.schema'
import { createAiReply } from './ai.service'

export const aiRouter = Router()
let requests: number[] = []
let active = 0

aiRouter.post('/ai/estimate', json({ limit: '256kb' }), async (req, res) => {
	const input = requestSchema.safeParse(req.body)
	if (!input.success) throw new AppError('Запрос чата слишком большой или содержит данные в неподдерживаемом формате.', 400)
	const now = Date.now()
	requests = requests.filter(time => now - time < 60_000)
	if (active >= 3 || requests.length >= 24) throw new AppError('Сейчас много запросов к ИИ. Попробуйте чуть позже.', 429)
	requests.push(now)
	active++
	try {
		res.set('Cache-Control', 'no-store').json(await createAiReply(input.data))
	} finally {
		active--
	}
})
