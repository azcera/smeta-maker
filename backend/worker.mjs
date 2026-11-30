import { httpServerHandler } from 'cloudflare:node'
import { timingSafeEqual } from 'node:crypto'
import express from 'express'
import app from './src/app.ts'

const port = 3000
const worker = express()

worker.use((req, res, next) => {
	const secret = process.env.GATEWAY_SHARED_SECRET
	if (!secret) return res.sendStatus(503)

	const expected = Buffer.from(secret)
	const provided = Buffer.from(req.get('X-Gateway-Secret') ?? '')
	if (provided.length !== expected.length || !timingSafeEqual(provided, expected)) {
		return res.sendStatus(403)
	}

	next()
})

worker.use(app)
worker.listen(port)

export default httpServerHandler({ port })
