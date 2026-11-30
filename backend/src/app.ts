import cors from 'cors'
import express, { NextFunction, Request, Response } from 'express'
import { listsRouter } from './modules/lists/lists.routes'
import { smetaRouter } from './modules/smeta/smeta.routes'
import { aiRouter } from './modules/ai/ai.routes'
import { authRouter } from './modules/auth/auth.routes'
import { errorHandler } from './middleware/errorHandler'

const app = express()

app.use(cors())
app.use('/api', authRouter)
app.use('/api', aiRouter)
app.use(express.json())
app.use(express.urlencoded({ extended: true }))

// логирование запросов
app.use('/api', (req: Request, res: Response, next: NextFunction) => {
	console.log(`${req.method} ${req.path}`)
	next()
})

app.use('/api', listsRouter)
app.use('/api', smetaRouter)

app.use(errorHandler)

export default app
