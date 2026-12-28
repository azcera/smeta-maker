import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'

const require = createRequire(import.meta.url)
const { outputFiles } = await build({
	entryPoints: [fileURLToPath(new URL('../src/index.ts', import.meta.url))],
	bundle: true, platform: 'node', packages: 'external', write: false,
	plugins: [{
		name: 'offline-config',
		setup(builder) {
			builder.onLoad({ filter: /[\\/]config[\\/]env\.ts$/ }, () => ({ contents: 'export const env = {}' }))
		}
	}]
})

// Exercise the real routing and middleware without listening on a socket.
const client = { auth: {
	getUser: async () => ({ data: { user: {
		id: 'fixture-a', email: '12025550123@smetovik.invalid', email_confirmed_at: '2025-01-01'
	} }, error: null })
} }
const localRequire = id => id === '@supabase/supabase-js' ? { createClient: () => client } : require(id)
const bundle = { exports: {} }
const load = new Function('module', 'require', '__dirname', 'process', 'fetch', outputFiles[0].text)
load(bundle, localRequire, fileURLToPath(new URL('../dist', import.meta.url)),
	{ env: { NODE_ENV: 'production' } }, () => { throw new Error('Offline test') })

export function request(path, headers = {}, body = {}, httpMethod = 'POST') {
	return bundle.exports.handler({
		path, httpMethod, headers: { 'content-type': 'application/json', ...headers },
		isBase64Encoded: Buffer.isBuffer(body),
		body: Buffer.isBuffer(body) ? body.toString('base64') : httpMethod === 'POST' ? JSON.stringify(body) : undefined,
		requestContext: { identity: { sourceIp: '127.0.0.1' } }
	}, {})
}

export const session = {
	'x-smeta-request': '1', 'x-smeta-account': 'fixture-a',
	cookie: '__Host-smeta-access=fixture; __Host-smeta-refresh=fixture'
}
