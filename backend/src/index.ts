import cors from 'cors'
import express, { NextFunction, Request, Response } from 'express'
import serverless from 'serverless-http'
import { listsRouter } from './modules/lists/lists.routes'
import { smetaRouter } from './modules/smeta/smeta.routes'
import { aiRouter } from './modules/ai/ai.routes'
import { errorHandler } from './middleware/errorHandler'
import './config/env' // load env first

const app = express()

app.use(cors())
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

const PORT = Number(process.env.PORT || 3000)

const serverlessHandler = serverless(app, {
	binary: ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']
})

export const handler = (event: any, context: any) => {
	const realPath = (event.url || event.path || '/').replace(/\?.*/, '')

	const patchedEvent = {
		...event,
		path: realPath,
		requestContext: {
			...event.requestContext,
			path: realPath
		}
	}

	return serverlessHandler(patchedEvent, context)
}

if (process.env.NODE_ENV !== 'production') {
	app.listen(PORT, '0.0.0.0', () => {
		console.log(`[Local] Сервер запущен на http://localhost:${PORT}`)
	})
}

export default app
