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
				export { createAiReply } from './backend/src/modules/ai/ai.service'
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
	const app = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString('base64')}`)
	t.after(app.resetChat)
	app.useAuth.setState({ account: { id: 'test' } })
	const project = app.useSmetaStore.getState()
	project.openProject(project.createProject('Проверка черновика'))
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
		app.setChatText(message)
		await app.sendChatMessage()
		return app.useAiChat.getState()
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
	app.setChatText('Сохранить текст в поле ввода')
	await app.sendChatMessage(clarification.options[0])
	const confirmed = app.useAiChat.getState()
	assert.equal(confirmed.error, '')
	assert.equal(confirmed.text, 'Сохранить текст в поле ввода')
	assert.equal(confirmed.messages.at(-1).clarification, undefined)
	assert.equal(requests[1].message, clarification.options[0])
	assert.equal(confirmed.pending.operations[5].suggestedRate, undefined)
	assert.deepEqual(confirmed.pending.operations[5].rates.map(rate => rate.id), [1])
	app.chooseRate(5, { value: 'manual', manualPrice: '200' })
	app.chooseRate(6, { value: '1' })
	const pending = app.useAiChat.getState().pending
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
	app.applyDraft()
	assert.equal(app.useAiChat.getState().pending, null)
	assert.deepEqual(app.useSmetaStore.getState().places.map(place => place.works.map(({ quantity, price }) => [quantity, price])), [
		[[12, 200]], [[6, 180]], [[1, 3000], [1, 1800], [1, 1200]]
	])
})
