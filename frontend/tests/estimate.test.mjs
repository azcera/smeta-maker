import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'

const require = createRequire(new URL('../../backend/package.json', import.meta.url))
const ExcelJS = require('exceljs')
const entries = new Map()
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
	getItem: key => entries.get(key) ?? null,
	setItem: (key, value) => entries.set(key, value),
	removeItem: key => entries.delete(key)
} })

const { outputFiles } = await build({
	stdin: {
		resolveDir: fileURLToPath(new URL('../..', import.meta.url)),
		contents: `
			export * from './frontend/src/store/smetaStore'
			export * from './frontend/src/utils/estimate'
			export { getLastUpdateTime } from './frontend/src/api/smetaApi'
			export { makeSmeta } from './backend/src/modules/smeta/make/smeta.make.controller'
			export { generateSmeta } from './backend/src/modules/smeta/make/smeta.make.service'
			export * from './backend/src/modules/smeta/import/smeta.import.service'
		`
	},
	define: { 'import.meta.env': '{}', BroadcastChannel: 'undefined' },
	bundle: true, platform: 'node', format: 'cjs', write: false,
	external: ['exceljs', 'saxes', 'yauzl', 'slugify', 'zod']
})
const bundle = { exports: {} }
new Function('exports', 'require', 'module', outputFiles[0].text)(bundle.exports, require, bundle)
const app = bundle.exports
const item = { name: 'Плитка', quantity: 2.5, unit: 'м²', price: 100 }

test('project edits preserve ordering, invalidate imported tables and stay account-local', async () => {
	await app.selectStorageAccount('one')
	const state = app.useSmetaStore.getState
	const id = state().createProject('Дом')
	state().openProject(id)
	state().addParsedWorks({ A: [item, { ...item, name: 'Швы' }], B: [] }, { importedTable: 'original' })
	const [a, b] = state().places
	const first = a.works[0].id
	const before = state()
	state().moveWork(first, a.id, a.id, 1)
	assert.equal(state(), before)
	state().moveWork(first, a.id, a.id, 2)
	assert.equal(state().importedTable, null)
	assert.equal(state().places[0].works[1].id, first)
	state().moveWork(first, a.id, b.id, 0)
	state().updateWork(b.id, first, { price: 75 })
	assert.equal(state().projects[id].data.places, state().places)
	await app.selectStorageAccount('two')
	assert.deepEqual(state().projects, {})
	await app.selectStorageAccount('one')
	assert.equal(state().activeProjectId, null)
	state().openProject(id)
	assert.equal(state().places[1].works[0].price, 75)
})

test('catalog checks use the cache at response time and report invalid timestamps', async t => {
	const response = { updated_at: '2025-01-01' }
	t.mock.method(globalThis, 'fetch', async () => Response.json(response))
	const pending = app.getLastUpdateTime()
	app.useSmetaStore.setState({ dbUpdateTime: Date.parse(response.updated_at), dbWorks: [item] })
	assert.equal(await pending, null)
	app.useSmetaStore.setState({ dbWorks: [] })
	assert.equal(await app.getLastUpdateTime(), Date.parse(response.updated_at))
	response.updated_at = 'bad'
	await assert.rejects(app.getLastUpdateTime(), /Не удалось прочитать время обновления/)
})

for (const includePlaceTotals of [true, false]) {
	test(`Excel round trip with includePlaceTotals=${includePlaceTotals}`, async () => {
		const data = { object: 'Test', places: { A: [item], B: [item] }, transportCost: 17, trashCost: 5 }
		const { filename, xlsxBuffer, preview } = await app.generateSmeta({ ...data, includePlaceTotals, includePreview: true })
		assert.equal(filename, 'smeta_test.xlsx')
		const book = new ExcelJS.Workbook()
		await book.xlsx.load(xlsxBuffer)
		const sheet = book.getWorksheet(1)
		const end = includePlaceTotals ? 16 : 14
		assert.equal(sheet.getCell('F10').formula, 'D10*E10')
		assert.equal(sheet.getCell('E' + (end - 1)).formula, '17+5')
		assert.equal(sheet.getCell('F' + end).formula, includePlaceTotals ? 'SUM(F11,F14,F15)' : 'SUM(F10:F10,F12:F12,F13)')
		assert.equal(sheet.getCell('F' + end).result, 522)
		assert.equal(preview.rows[end - 1].cells.at(-1).text, '522\u00a0₽')
		assert.deepEqual(await app.uploadSmeta(xlsxBuffer), data)
		sheet.getCell('E10').value = -1
		await assert.rejects(app.uploadSmeta(Buffer.from(await book.xlsx.writeBuffer())), {
			statusCode: 400, message: /строка 10\. Не удалось прочитать позицию/
		})
	})
}

test('export merges equal names in order and excludes local fields, empty rooms and disabled expenses', () => {
	const project = {
		objectName: 'Дом', includePlaceTotals: false,
		places: [
			{ name: 'A', works: [{ ...item, id: 'one', fromDb: true }] },
			{ name: 'B', works: [] },
			{ name: 'A', works: [{ ...item, id: 'two', price: 20 }] }
		],
		isTransportCost: true, transportCost: 10, isTrashCost: false, trashCost: 20
	}
	assert.equal(app.estimateTotal(project), 310)
	assert.equal(app.estimateTotal(project, new Set(['two'])), 260)
	assert.deepEqual(JSON.parse(JSON.stringify(app.exportPayload(project))), {
		object: 'Дом', includePlaceTotals: false, places: { A: [item, { ...item, price: 20 }] }, transportCost: 10
	})
})

test('legacy migration keeps the current account and ignores untouched defaults', async () => {
	await app.selectStorageAccount('legacy')
	const state = app.useSmetaStore.getState
	const current = state().createProject('Current')
	entries.set('smeta-storage', JSON.stringify({ version: 0, state: { transportCost: 10000 } }))
	await app.moveLegacyEstimates()
	assert.deepEqual(Object.keys(state().projects), [current])
	entries.set('smeta-storage', JSON.stringify({ state: { objectName: '  Old  ' } }))
	await app.moveLegacyEstimates()
	assert.deepEqual(Object.values(state().projects).map(p => p.data.objectName).sort(), ['Current', 'Old'])
	assert.equal(app.hasLegacyEstimates(), false)
})

test('make-smeta keeps binary, JSON preview and validation contracts', async () => {
	const body = { object: 'Test', places: { A: [item] } }
	const response = {
		status(code) { this.code = code; return this },
		set(headers) { this.headers = headers; return this },
		end(buffer) { return buffer },
		json(value) { return value }
	}
	const file = await app.makeSmeta({ body }, response)
	assert.equal(response.code, 200)
	assert.equal(response.headers['Content-Disposition'], 'inline; filename="smeta_test.xlsx"')
	assert.equal(response.headers['Content-Length'], String(file.length))
	assert.equal(response.headers['Content-Type'], 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
	const json = await app.makeSmeta({ body: { ...body, includePreview: true } }, response)
	assert.deepEqual(Object.keys(json).sort(), ['columnWidths', 'filename', 'preview', 'xlsx'])
	assert.equal(json.columnWidths.length, 6)
	assert.equal(json.preview[10].cells.at(-1).text, '250\u00a0₽')
	assert.deepEqual((await app.uploadSmeta(Buffer.from(json.xlsx, 'base64'))).places, body.places)
	await assert.rejects(app.makeSmeta({ body: { ...body, object: ' ' } }, response), {
		statusCode: 400, message: 'Некорректные данные сметы: object: Наименование объекта обязательно'
	})
})
