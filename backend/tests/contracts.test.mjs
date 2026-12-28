import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createRequire } from 'node:module'
import { request, session } from './offlineApp.mjs'

const require = createRequire(import.meta.url)

for (const path of ['/api/ai/estimate', '/api/import-smeta', '/api/make-smeta']) {
	test(path + ' requires application header, session and matching account', async () => {
		for (const [headers, status] of [
			[{}, 403],
			[{ 'x-smeta-request': '1' }, 401],
			[{ ...session, 'x-smeta-account': 'fixture-b' }, 409]
		]) {
			const result = await request(path, headers)
			assert.equal(result.statusCode, status)
			assert.equal(result.headers['cache-control'], 'no-store')
			assert.deepEqual(Object.keys(JSON.parse(result.body)), ['error'])
		}
	})
}

test('authorized export preserves text as text and returns a safe file name', async () => {
	const name = 'Секция <А> & "Б"'
	const result = await request('/api/make-smeta', session, {
		object: 'Этаж 1 / 2', includePreview: true,
		places: { Зал: [{ name, quantity: 1, unit: 'шт.', price: 2 }] }
	})
	assert.equal(result.statusCode, 200)
	const { filename, xlsx } = JSON.parse(result.body)
	assert.match(filename, /^smeta_[a-z0-9_]+\.xlsx$/)
	const ExcelJS = require('exceljs')
	const book = new ExcelJS.Workbook()
	await book.xlsx.load(Buffer.from(xlsx, 'base64'))
	assert.equal(book.getWorksheet(1).getCell('B10').value, name)
})

test('import requires an attached workbook', async () => {
	const result = await request('/api/import-smeta', session)
	assert.equal(result.statusCode, 400)
	assert.deepEqual(JSON.parse(result.body), { error: 'Файл не загружен' })
})

test('direct navigation and reload serve the application on client routes', async () => {
	for (const url of ['/projects/fixture', '/catalog/rates', '/catalog/rates/category', '/ai']) {
		const response = await request(url, { accept: 'text/html' }, {}, 'GET')
		assert.equal(response.statusCode, 200, url)
		assert.match(response.headers['content-type'], /text\/html/)
	}
})
