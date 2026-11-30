import { Request, Response } from 'express'
import { AppError } from '../../../utils/appError'
import { uploadSmeta } from './smeta.import.service'

export const importSmeta = async (req: Request, res: Response) => {
	if (!req.file?.buffer) throw new AppError('Файл не загружен', 400)

	const data = await uploadSmeta(req.file.buffer)
	return res.json({ success: true, data })
}
