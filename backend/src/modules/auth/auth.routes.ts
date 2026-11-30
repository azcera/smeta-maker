import { createClient, type AuthError, type Session, type User } from '@supabase/supabase-js'
import { json, Router, type Request, type RequestHandler, type Response } from 'express'
import { z } from 'zod'
import { env } from '../../config/env'
import { clientIp, rateLimit } from '../../middleware/rateLimit'
import { AppError } from '../../utils/appError'

const authClient = () => createClient(env.supabaseUrl, env.supabaseAuthKey, {
	auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
	global: { fetch: (input, init) => fetch(input, { ...init, signal: AbortSignal.timeout(8_000) }) }
}).auth

const secure = process.env.NODE_ENV === 'production'
const accessCookie = secure ? '__Host-smeta-access' : 'smeta-access'
const refreshCookie = secure ? '__Host-smeta-refresh' : 'smeta-refresh'
const cookieOptions = { httpOnly: true, secure, sameSite: 'strict', path: '/' } as const
const refreshOptions = { ...cookieOptions, maxAge: 30 * 24 * 60 * 60 * 1000 }
const denied = () => new AppError('Войдите в аккаунт.', 401)
const loginEmailSuffix = '@smetovik.invalid'
const phoneNumber = z.e164()
const loginInput = z.object({
	phone: z.string().max(32).transform(value => {
		const number = value.replace(/[\s().-]/g, '')
		return number.startsWith('+') ? number : `+${number}`
	}).pipe(phoneNumber),
	password: z.string().min(1).max(1024)
})

async function checkProjectAuthSettings() {
	const response = await fetch(`${env.supabaseUrl.replace(/\/+$/, '')}/auth/v1/settings`, {
		headers: { apikey: env.supabaseAuthKey }, signal: AbortSignal.timeout(8_000)
	}).catch(() => null)
	const settings = response?.ok ? await response.json().catch(() => null) : null
	if (settings?.disable_signup !== true || settings.external?.email !== true) {
		throw new AppError('В Supabase требуется включить Email и отключить самостоятельную регистрацию.', 503)
	}
}

function readCookie(req: Request, name: string) {
	const prefix = `${name}=`
	const value = req.headers.cookie?.split(';').map(cookie => cookie.trim())
		.find(cookie => cookie.startsWith(prefix))?.slice(prefix.length)
	return value && /^[\w.~-]+$/.test(value) ? value : undefined
}

function saveSession(res: Response, session: Session) {
	res.cookie(accessCookie, session.access_token, { ...cookieOptions, maxAge: Math.max(0, session.expires_in - 10) * 1000 })
	res.cookie(refreshCookie, session.refresh_token, refreshOptions)
}

function clearSession(res: Response) {
	res.clearCookie(accessCookie, cookieOptions)
	res.clearCookie(refreshCookie, cookieOptions)
}

function checkAuthError(error: AuthError | null, res: Response) {
	if (error?.status === 429) {
		res.set('Retry-After', '60')
		throw new AppError('Слишком много запросов. Попробуйте чуть позже.', 429)
	}
	if (error && (!error.status || error.status >= 500)) throw new AppError('Supabase Auth недоступен.', 503)
}

function isAppAccount(user: User | null): user is User {
	const email = user?.email
	return Boolean(!user?.is_anonymous && user?.email_confirmed_at && email?.endsWith(loginEmailSuffix)
		&& phoneNumber.safeParse(`+${email.slice(0, -loginEmailSuffix.length)}`).success)
}

export const privateApi: RequestHandler = (req, res, next) => {
	res.set('Cache-Control', 'no-store')
	// Cross-origin scripts need a successful CORS preflight to set this header.
	if (req.get('X-Smeta-Request') !== '1') return next(new AppError('Запрос отклонён.', 403))
	next()
}

async function readUser(req: Request, res: Response) {
	const token = readCookie(req, accessCookie)
	if (!token || !readCookie(req, refreshCookie)) return null
	const { data, error } = await authClient().getUser(token)
	checkAuthError(error, res)
	return isAppAccount(data.user) ? data.user : null
}

export const requireAccount: RequestHandler = async (req, res, next) => {
	const user = await readUser(req, res)
	if (!user) throw denied()
	if (req.get('X-Smeta-Account') !== user.id) throw new AppError('Аккаунт изменился. Обновите страницу.', 409)
	res.locals.accountId = user.id
	next()
}

export const authRouter = Router()

authRouter.post('/auth/login', privateApi, rateLimit(15, 15 * 60_000, clientIp), json({ limit: '8kb', inflate: false }), async (req, res) => {
	const input = loginInput.safeParse(req.body)
	if (!input.success) throw new AppError('Укажите телефон в международном формате и пароль.', 400)
	await checkProjectAuthSettings()
	const { phone, password } = input.data
	const email = `${phone.slice(1)}${loginEmailSuffix}`
	const { data, error } = await authClient().signInWithPassword({ email, password })
	checkAuthError(error, res)
	if (!data.session || !isAppAccount(data.user) || data.user.email !== email) throw new AppError('Неверный телефон или пароль.', 401)
	saveSession(res, data.session)
	res.json({ id: data.user.id })
})

authRouter.post('/auth/session', privateApi, rateLimit(120, 60_000, clientIp), async (req, res) => {
	const refreshToken = readCookie(req, refreshCookie)
	if (refreshToken) {
		const user = await readUser(req, res)
		if (user) {
			res.cookie(refreshCookie, refreshToken, refreshOptions)
			return res.json({ id: user.id })
		}
		const { data, error } = await authClient().refreshSession({ refresh_token: refreshToken })
		checkAuthError(error, res)
		if (data.session && isAppAccount(data.user)) {
			saveSession(res, data.session)
			return res.json({ id: data.user.id })
		}
	}
	clearSession(res)
	throw denied()
})

authRouter.post('/auth/logout', privateApi, rateLimit(30, 60_000, clientIp), async (req, res) => {
	const auth = authClient()
	let token = readCookie(req, accessCookie)
	const refreshToken = readCookie(req, refreshCookie)
	if (!token && refreshToken) {
		const { data, error } = await auth.refreshSession({ refresh_token: refreshToken })
		checkAuthError(error, res)
		token = data.session?.access_token
	}
	if (token) {
		const { error } = await auth.admin.signOut(token, 'local')
		checkAuthError(error, res)
	}
	clearSession(res)
	res.sendStatus(204)
})
