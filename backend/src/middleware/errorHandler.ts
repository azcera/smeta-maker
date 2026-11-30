import { Request, Response, NextFunction } from 'express'
import { MulterError } from 'multer'
import { ZodError } from 'zod'
import { AppError } from '../utils/appError'

export function errorHandler(err: unknown, req: Request, res: Response, next: NextFunction) {
	if (res.headersSent) return next(err)

	if (err instanceof AppError && err.statusCode < 500) {
		return res.status(err.statusCode).json({ error: err.message })
	}
	if (err instanceof AppError) {
		if (process.env.NODE_ENV !== 'production' || req.path === '/api/ai/estimate') {
			console.error(err.message)
		}
		if (err.statusCode === 504) {
			return res.status(504).json({ error: 'Сервис не успел ответить. Повторите запрос.' })
		}
		if (err.statusCode === 502 || err.statusCode === 503) {
			return res.status(err.statusCode).json({ error: 'Сервис временно недоступен.' })
		}
	}
	if (err instanceof MulterError) {
		return err.code === 'LIMIT_FILE_SIZE'
			? res.status(413).json({ error: 'Размер файла превышает 5 МБ.' })
			: res.status(400).json({ error: 'Загрузите один файл XLSX.' })
	}
	if (err instanceof ZodError) {
		return res.status(400).json({ error: 'Запрос содержит некорректные данные.' })
	}

	const status = err && typeof err === 'object' && 'status' in err ? err.status : undefined
	if (status === 413) return res.status(413).json({ error: 'Запрос слишком большой.' })
	if (status === 415) return res.status(415).json({ error: 'Формат запроса не поддерживается.' })
	if (status === 400) return res.status(400).json({ error: 'Не удалось прочитать запрос.' })

	console.error('API request failed', { name: err instanceof Error ? err.name : 'UnknownError' })
	return res.status(500).json({ error: 'Внутренняя ошибка сервера.' })
}
