import { json, Router, type Request, type Response } from 'express'
import multer from 'multer'
import { AppError } from '../../utils/appError'
import { importSmeta } from './import/smeta.import.controller'
import { makeSmeta } from './make/smeta.make.controller'
import { privateApi, requireAccount } from '../auth/auth.routes'
import { accountId, rateLimit } from '../../middleware/rateLimit'

const smetaRouter = Router()

const upload = multer({
	storage: multer.memoryStorage(),
	limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 0 }
}).single('excel_file')

let activeImports = 0
smetaRouter.post('/import-smeta', privateApi, requireAccount, rateLimit(10, 60_000, accountId), async (req, res) => {
	if (activeImports >= 2) {
		res.set('Retry-After', '5')
		throw new AppError('Сейчас много запросов на импорт. Попробуйте чуть позже.', 429)
	}
	activeImports++
	try {
		await new Promise<void>((resolve, reject) => {
			upload(req, res, error => error ? reject(error) : resolve())
		})
		await importSmeta(req, res)
	} finally {
		activeImports--
	}
})

let activeExports = 0
const exportBody = json({ limit: '512kb', inflate: false })
smetaRouter.post('/make-smeta', privateApi, requireAccount, rateLimit(10, 60_000, accountId), exportBody, async (req: Request, res: Response) => {
	if (activeExports >= 2) {
		res.set('Retry-After', '5')
		throw new AppError('Сейчас много запросов на экспорт. Попробуйте чуть позже.', 429)
	}
	activeExports++
	try {
		await makeSmeta(req, res)
	} finally {
		activeExports--
	}
})

export { smetaRouter }
