import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'

test('successive AI replies edit the pending estimate and keep its work and chosen rates', async t => {
	const catalog = [
		{ _id: 1, vid: 'Монтаж плинтуса ПВХ', izmer: 'пог. м', price: 180, kategor: 'Плинтусы' },
		{ _id: 2, vid: 'Укладка кабеля', izmer: 'пог. м', price: 90, kategor: 'Электрика' },
		{ _id: 3, vid: 'Подключение зеркала с подсветкой', izmer: 'шт.', price: 1200, kategor: 'Электрика' },
		{ _id: 388, vid: 'Гидроизоляция швов ванны, раковины герметиком', izmer: 'м.п.', price: 560, kategor: 'Сантехнические работы' }
	]
	const { outputFiles } = await build({
		absWorkingDir: fileURLToPath(new URL('../..', import.meta.url)),
		stdin: {
			contents: `
				export * from './frontend/src/pages/ai-estimate/chatSession'
				export { buildDraft } from './frontend/src/pages/ai-estimate/aiDraft'
				export { useSmetaStore } from './frontend/src/store/smetaStore'
				export { useAuth } from './frontend/src/api/authApi'
				export { createAiReply, measureRoom } from './backend/src/modules/ai/ai.service'
				export { requestSchema } from './backend/src/modules/ai/ai.schema'
			`,
			resolveDir: fileURLToPath(new URL('../..', import.meta.url))
		},
		define: { 'import.meta.env': '{}', BroadcastChannel: 'undefined' },
		bundle: true,
		platform: 'node',
		format: 'esm',
		write: false,
		plugins: [{
			name: 'ai-test-fixtures',
			setup(plugin) {
				plugin.onResolve({ filter: /(?:config\/env|lists\.works\.service)$/ }, args => ({ path: args.path, namespace: 'fixture' }))
				plugin.onLoad({ filter: /.*/, namespace: 'fixture' }, args => ({
					contents: args.path.endsWith('/env')
						? 'export const env = { aiApiKey: "test", aiBaseUrl: "https://model.example/v1", aiModel: "test" }'
						: `export const fetchWorksPage = async () => ${JSON.stringify(catalog)}`
				}))
			}
		}]
	})
	const bundleUrl = `data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString('base64')}`
	const entries = new Map()
	const localStorage = {
		get length() { return entries.size },
		key: index => [...entries.keys()][index] ?? null,
		getItem: key => entries.get(key) ?? null,
		setItem: (key, value) => entries.set(key, value),
		removeItem: key => entries.delete(key)
	}
	globalThis.window = { localStorage }
	t.after(() => { delete globalThis.window })
	const app = await import(bundleUrl)
	app.useAuth.setState({ account: { id: 'test' } })
	const project = app.useSmetaStore.getState()
	const projectId = project.createProject('Проверка черновика')
	project.openProject(projectId)
	let session = app.getChatSession(projectId)
	const requests = []
	const modelContexts = []
	const replies = []
	t.mock.method(globalThis, 'fetch', async (url, init) => {
		const body = JSON.parse(init.body)
		if (url === '/api/ai/estimate') {
			requests.push(body)
			return Response.json(await app.createAiReply(app.requestSchema.parse(body)))
		}
		modelContexts.push(JSON.parse(body.messages.at(-1).content))
		return Response.json({ choices: [{ message: { content: JSON.stringify({ message: 'Черновик', plans: null, ...replies.shift() }) } }] })
	})
	async function send(message, operations) {
		replies.push({ operations })
		session.setChatText(message)
		await session.sendChatMessage()
		return session.useAiChat.getState()
	}

	const first = await send([
		'Привет, посчитай предварительно сколько выйдет у нас',
		'1. Плинтуса 11,5 метров — коридор + 6 метров на кухне',
		'2. Повесить или перевесить бойлер, чтобы он влез',
		'3. Установить эти рейки деревянные в дверной проем',
		'4. Прибить наличники новые к старой двери',
		'5. Зеркало в ванную подключить с подсветкой',
		'6. Стеклянную перегородку в ванную установить',
		'7. Ванную загерметизировать'
	].join('\n'), [
		{ type: 'addPlace', placeId: 'new-hall', name: 'Коридор' },
		{ type: 'addPlace', placeId: 'new-kitchen', name: 'Кухня' },
		{ type: 'addPlace', placeId: 'new-bathroom', name: 'Ванная' },
		{ type: 'addWork', placeId: 'new-hall', name: 'Монтаж плинтуса', unit: 'пог. м', quantity: 11.5, catalogId: 2 },
		{ type: 'addWork', placeId: 'new-kitchen', name: 'Монтаж плинтуса', unit: 'пог. м', quantity: 6 },
		{ type: 'addWork', placeId: 'new-bathroom', name: 'Монтаж стеклянной перегородки', unit: 'шт.', quantity: 1 },
		{ type: 'addWork', placeId: 'new-bathroom', name: 'Герметизация стыка ванны со стеной', unit: 'комплекс', quantity: 1, estimateAs: 'bathtubSeal' }
	])
	assert.equal(first.error, '')
	const { clarification } = first.messages.at(-1)
	assert.match(clarification.question, /11,5 м включают 6 м/)
	assert.match(clarification.options[0], /5,5 м в коридоре и 6 м на кухне/)
	assert.ok(first.pending.operations.every(operation => !/плинтус/iu.test(operation.name ?? '')))
	assert.deepEqual(first.pending.operations[4], {
		type: 'addWork', placeId: 'new-bathroom', name: 'Герметизация стыка ванны со стеной (ориентир: 3,1 пог. м)',
		unit: 'комплекс', quantity: 1, price: 1800, draftId: first.pending.operations[4].draftId, startsBatch: false
	})
	const initialPlaces = app.buildDraft(first.pending.base, first.pending.operations, first.pending.choices).estimate.places
	replies.push({ operations: [
		{ type: 'addWork', placeId: initialPlaces[0].id, name: 'Монтаж плинтуса', unit: 'пог. м', quantity: 5.5, catalogId: 2 },
		{ type: 'addWork', placeId: initialPlaces[1].id, name: 'Монтаж плинтуса', unit: 'пог. м', quantity: 6 }
	] })
	session.setChatText('Сохранить текст в поле ввода')
	await session.sendChatMessage(clarification.options[0])
	const confirmed = session.useAiChat.getState()
	assert.equal(confirmed.error, '')
	assert.equal(confirmed.text, 'Сохранить текст в поле ввода')
	assert.equal(confirmed.messages.at(-1).clarification, undefined)
	assert.equal(requests[1].message, clarification.options[0])
	assert.equal(confirmed.pending.operations[5].suggestedRate, undefined)
	assert.deepEqual(confirmed.pending.operations[5].rates.map(rate => rate.id), [1])
	session.chooseRate(5, { value: 'manual', manualPrice: '200' })
	session.chooseRate(6, { value: '1' })
	const savedId = session.useAiChat.getState().chatId
	const otherId = project.createProject('Другой проект')
	project.openProject(otherId)
	assert.deepEqual(app.getChatSession(otherId).useAiChat.getState().history, [])
	project.openProject(projectId)
	session = app.getChatSession(projectId)
	assert.equal(session.useAiChat.getState().chatId, savedId)
	assert.equal(session.useAiChat.getState().text, confirmed.text)
	const pending = session.useAiChat.getState().pending
	assert.deepEqual(pending.choices, { 5: { value: 'manual', manualPrice: '200' }, 6: { value: '1' } })
	const { estimate } = app.buildDraft(pending.base, pending.operations, pending.choices)
	const [hall, kitchen, bathroom] = estimate.places
	assert.equal(hall.works[0].quantity, 5.5)
	assert.equal(kitchen.works[0].quantity, 6)
	assert.deepEqual(app.useSmetaStore.getState().places, [])

	const invalid = await send('Добавь зеркало в ванную', [
		{ type: 'addWork', placeId: 'nonexistent', name: 'Подключение зеркала с подсветкой', unit: 'шт.', quantity: 1 }
	])
	assert.match(invalid.error, /неизвестное помещение/)
	assert.equal(invalid.pending, pending)
	assert.equal(modelContexts[2].estimate.places[2].works[0].price, null)
	assert.equal(modelContexts[2].estimateTotals.knownTotal, 3980)
	assert.equal(requests[2].estimate.places[2].id, bathroom.id)

	const next = await send('Добавь зеркало в ванную, перегородка стоит 3000, плинтуса в коридоре 12 метров', [
		{ type: 'addWork', placeId: bathroom.id, name: 'Подключение зеркала с подсветкой', unit: 'шт.', quantity: 1, catalogId: 3 },
		{ type: 'updateWork', placeId: bathroom.id, workId: bathroom.works[0].id, price: 3000 },
		{ type: 'updateWork', placeId: hall.id, workId: hall.works[0].id, quantity: 12 }
	])
	assert.equal(next.error, '')
	assert.deepEqual(next.pending.choices, pending.choices)
	assert.deepEqual([...app.buildDraft(next.pending.base, next.pending.operations, next.pending.choices).rateInputs], [5, 6, 7])
	session.applyDraft()
	assert.equal(session.useAiChat.getState().pending, null)
	assert.deepEqual(app.useSmetaStore.getState().places.map(place => place.works.map(({ quantity, price }) => [quantity, price])), [
		[[12, 200]], [[6, 180]], [[1, 3000], [1, 1800], [1, 1200]]
	])

	await t.test('chat history restores a separate conversation after reload', async () => {
		const savedMessages = JSON.parse(JSON.stringify(session.useAiChat.getState().messages))
		session.startNewChat()
		assert.deepEqual(session.useAiChat.getState().messages, [])
		session.setChatText('Второй чат')
		const secondId = session.useAiChat.getState().chatId

		const reloaded = await import(bundleUrl + '#reload')
		reloaded.useAuth.setState({ account: { id: 'another-account' } })
		assert.deepEqual(reloaded.getChatSession(projectId).useAiChat.getState().history, [])
		reloaded.useAuth.setState({ account: { id: 'test' } })
		assert.deepEqual(reloaded.getChatSession().useAiChat.getState().history, [])
		const resumed = reloaded.getChatSession(projectId)
		assert.deepEqual(new Set(resumed.useAiChat.getState().history.map(({ id }) => id)), new Set([savedId, secondId]))
		assert.equal(resumed.useAiChat.getState().chatId, secondId)
		assert.equal(resumed.useAiChat.getState().text, 'Второй чат')
		resumed.openChat(savedId)
		assert.deepEqual(resumed.useAiChat.getState().messages, savedMessages)
		assert.equal(resumed.useAiChat.getState().pending, null)
		assert.equal(resumed.useAiChat.getState().busy, false)
	})

	await t.test('provider rate limits preserve the error and do not retry', async subtest => {
		const fetch = subtest.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 429 }))
		await assert.rejects(app.createAiReply(app.requestSchema.parse(requests[0])), {
			statusCode: 429, message: 'API-провайдер ограничил частоту запросов. Повторите чуть позже.'
		})
		assert.equal(fetch.mock.callCount(), 1)
	})

	await t.test('malformed provider replies get one correction attempt', async subtest => {
		const fetch = subtest.mock.method(globalThis, 'fetch', async () => Response.json({ choices: [] }))
		await assert.rejects(app.createAiReply(app.requestSchema.parse(requests[0])), {
			statusCode: 502, message: 'ИИ вернул ответ в неверном формате. Попробуйте повторить запрос.'
		})
		assert.equal(fetch.mock.callCount(), 2)
		const messages = fetch.mock.calls.map(call => JSON.parse(call.arguments[1].body).messages)
		assert.deepEqual(messages[1].slice(0, -1), messages[0])
		assert.match(messages[1].at(-1).content, /Верни полный JSON/)
	})

	await t.test('room metrics deduct openings and reject overlap', () => {
		const door = { wall: 'top', offset: 1, width: 1, height: 2 }
		const room = { name: 'Зал', width: 4, length: 5, height: 3, openings: [door] }
		assert.equal(app.measureRoom(room).metrics.wallsNet, 52)
		assert.throws(() => app.measureRoom({ ...room, openings: [door, door] }), { statusCode: 422, message: /перекрываются/ })
	})

	await t.test('switching chats while a response is pending preserves the request for retry', async subtest => {
		const standalone = app.getChatSession()
		standalone.setChatText('Создай проект')
		const requestChatId = standalone.useAiChat.getState().chatId
		let resolveResponse
		const response = new Promise(resolve => { resolveResponse = resolve })
		let signal
		subtest.mock.method(globalThis, 'fetch', (_url, init) => {
			signal = init.signal
			return response
		})
		const request = standalone.sendChatMessage()
		standalone.startNewChat()
		assert.equal(signal.aborted, true)
		assert.deepEqual(standalone.useAiChat.getState().messages, [])
		resolveResponse(Response.json({ message: 'Запоздалый ответ', plans: [], operations: [] }))
		await request
		standalone.openChat(requestChatId)
		assert.equal(standalone.useAiChat.getState().text, 'Создай проект')
		assert.deepEqual(standalone.useAiChat.getState().messages, [])
		assert.equal(standalone.useAiChat.getState().busy, false)
	})
})
