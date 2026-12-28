import cors from 'cors'
import express from 'express'
import path from 'path'
import serverless from 'serverless-http'
import { listsRouter } from './modules/lists/lists.routes'
import { smetaRouter } from './modules/smeta/smeta.routes'
import { aiRouter } from './modules/ai/ai.routes'
import { authRouter } from './modules/auth/auth.routes'
import { errorHandler } from './middleware/errorHandler'
import { clientIp, rateLimit } from './middleware/rateLimit'
import './config/env' // load env first

const app = express()

const allowedOrigins = new Set(
	process.env.CORS_ORIGINS?.split(',')
		.map(origin => origin.trim())
		.filter(Boolean)
)
const frontendDir = path.resolve(__dirname, '../../frontend/dist')
const production = process.env.NODE_ENV === 'production'
const trustProxy = process.env.TRUST_PROXY?.split(',')
	.map(value => value.trim())
	.filter(Boolean)
const csp = [
	"default-src 'self'",
	"script-src 'self'",
	"style-src 'self'",
	"img-src 'self' data: blob:",
	"font-src 'self'",
	"connect-src 'self'",
	"worker-src 'self'",
	"manifest-src 'self'",
	"object-src 'none'",
	"base-uri 'self'",
	"frame-ancestors 'none'",
	"form-action 'self'"
].join('; ')

app.disable('x-powered-by')
if (trustProxy?.length) app.set('trust proxy', trustProxy)
app.use((_req, res, next) => {
	res.set({
		'X-Content-Type-Options': 'nosniff',
		'X-Frame-Options': 'DENY',
		'Referrer-Policy': 'strict-origin-when-cross-origin'
	})
	if (production && process.env.HSTS_ENABLED === 'true') {
		res.set('Strict-Transport-Security', 'max-age=31536000')
	}
	next()
})

app.use(
	'/api',
	cors({
		origin: (origin, callback) =>
			callback(null, !!origin && allowedOrigins.has(origin)),
		credentials: true,
		allowedHeaders: ['Content-Type', 'X-Smeta-Request', 'X-Smeta-Account'],
		methods: ['GET', 'HEAD', 'POST', 'OPTIONS']
	})
)
app.use(
	'/api',
	(_req, res, next) => {
		res.set('Cache-Control', 'no-store')
		next()
	},
	rateLimit(180, 60_000, clientIp)
)
app.use('/api', authRouter)
app.use('/api', aiRouter)
app.use('/api', listsRouter)
app.use('/api', smetaRouter)
app.use('/api', (_req, res) =>
	res.status(404).json({ error: 'Маршрут API не найден' })
)

if (production) {
	const cspHeader =
		process.env.CSP_ENFORCE === 'true'
			? 'Content-Security-Policy'
			: 'Content-Security-Policy-Report-Only'
	const apiOrigin = process.env.VITE_API_URL?.match(/^https?:\/\//)
		? new URL(process.env.VITE_API_URL).origin
		: ''
	const policy = apiOrigin
		? csp.replace("connect-src 'self'", `connect-src 'self' ${apiOrigin}`)
		: csp
	app.use(
		express.static(frontendDir, {
			index: false,
			setHeaders(res, file) {
				if (file.endsWith(`${path.sep}index.html`))
					res.setHeader(cspHeader, policy)
				if (file.includes(`${path.sep}assets${path.sep}`))
					res.setHeader('Cache-Control', 'public, max-age=31536000, immutable')
				else res.setHeader('Cache-Control', 'no-cache')
			}
		})
	)
	app.get(
		[
			'/',
			'/ai',
			'/catalog/rates',
			'/catalog/rates/category',
			'/projects',
			'/projects/*rest',
			'/settings',
			'/settings/*rest',
			'/works',
			'/works/*rest'
		],
		(req, res, next) => {
			if (!req.accepts('html')) return next()
			res
				.set({ 'Cache-Control': 'no-cache', [cspHeader]: policy })
				.sendFile(path.join(frontendDir, 'index.html'))
		}
	)
}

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

if (require.main === module || process.env.TS_NODE_DEV === 'true') {
	app.listen(PORT, process.env.HOST || '127.0.0.1', () => {
		console.log(`[Local] Сервер запущен на http://localhost:${PORT}`)
	})
}

export default app
