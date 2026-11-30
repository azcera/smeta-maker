import type { Request, RequestHandler, Response } from 'express'
import { AppError } from '../utils/appError'

export function rateLimit(max: number, windowMs: number, key: (req: Request, res: Response) => string): RequestHandler {
	let buckets = new Map<string, number>()
	let resetAt = Date.now() + windowMs
	return (req, res, next) => {
		const now = Date.now()
		if (now >= resetAt) {
			buckets = new Map()
			resetAt = now + windowMs
		}
		const id = key(req, res)
		const count = buckets.get(id) ?? 0
		if (count >= max || (count === 0 && buckets.size >= 10_000)) {
			res.set('Retry-After', String(Math.ceil((resetAt - now) / 1000)))
			return next(new AppError('Слишком много запросов. Попробуйте чуть позже.', 429))
		}
		buckets.set(id, count + 1)
		next()
	}
}

export const clientIp = (req: Request) => req.ip ?? req.socket.remoteAddress ?? 'unknown'
export const accountId = (_req: Request, res: Response) => String(res.locals.accountId)
