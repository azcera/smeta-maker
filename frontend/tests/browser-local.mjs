// Run after building frontend. Uses an existing Playwright installation, no live server.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { request, session } from '../../backend/tests/offlineApp.mjs'

const { chromium, webkit } = createRequire(import.meta.url)('playwright-core')
const dist = fileURLToPath(new URL('../dist/', import.meta.url))
const origin = 'http://127.0.0.1:4173'
const catalog = ['Окраска', 'Монтаж', 'Укладка'].map((vid, i) =>
	({ _id: i + 1, vid, izmer: 'шт.', price: 100 * (i + 1), kategor: 'Отделка' }))

async function run(browser, mobile) {
	const context = await browser.newContext({
		viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 },
		isMobile: mobile, hasTouch: mobile, serviceWorkers: 'block', acceptDownloads: false
	})
	// WebKit's intercepted multipart requests omit file bytes. Serialize the
	// same FormData in the browser so Playwright can forward the whole body.
	if (browser.browserType() === webkit) {
		await context.addInitScript(() => {
			const send = window.fetch
			window.fetch = async (input, init) => {
				if (!(init?.body instanceof FormData)) return send(input, init)
				const request = new Request(input, init)
				return send(input, { ...init, headers: request.headers, body: await request.arrayBuffer() })
			}
		})
	}
	const errors = []
	let workbook
	let account = 'fixture-a'
	await context.route('**/*', async route => {
		const req = route.request()
		const { origin: host, pathname } = new URL(req.url())
		if (pathname === '/api/make-smeta' || pathname === '/api/import-smeta') {
			const headers = req.headers()
			assert.equal(headers['x-smeta-account'], account)
			assert.equal(headers['x-smeta-request'], '1')
			const body = req.postDataBuffer()
			if (pathname === '/api/import-smeta') assert.ok(body.includes(workbook))
			const response = await request(pathname, { ...headers, cookie: session.cookie }, body)
			assert.equal(response.statusCode, 200)
			const json = JSON.parse(response.body)
			if (json.xlsx) workbook = Buffer.from(json.xlsx, 'base64')
			return route.fulfill({ json })
		}
		if (pathname === '/api/auth/session' && !account) return route.fulfill({ status: 401, json: {} })
		const api = {
			'/api/auth/session': { id: account },
			'/api/last-update': { updated_at: '2025-01-01' },
			'/api/works': catalog,
			'/api/units': [{ izmer: 'шт.' }]
		}
		if (Object.hasOwn(api, pathname)) return route.fulfill({ json: api[pathname] })
		if (host === origin && req.isNavigationRequest()) {
			const result = await request(pathname, { accept: 'text/html' }, {}, 'GET')
			return route.fulfill({ status: result.statusCode, contentType: 'text/html', body: result.body })
		}
		if (host === origin && /^\/(?:assets\/)?[\w.-]+\.(js|css|png|svg|ico|webmanifest)$/.test(pathname)) {
			return route.fulfill({ path: path.join(dist, pathname) })
		}
		errors.push('unexpected request')
		return route.abort()
	})
	const page = await context.newPage()
	page.setDefaultTimeout(3500)
	page.on('pageerror', e => errors.push(e.name))
	const loc = selector => page.locator(selector)
	const press = locator => mobile ? locator.tap() : locator.click()
	const click = selector => press(loc(selector))
	async function openMenu() {
		await loc('#mobile-workspace-menu').waitFor({ state: 'hidden' })
		await click('#mobile-menu-button')
		await loc('#mobile-workspace-menu[data-open="true"]').waitFor()
	}
	const rows = loc('[data-work-link]')
	const order = () => loc('[data-work-drop-place]').evaluateAll(places =>
		places.map(place => [...place.querySelectorAll('[data-work-link]')].map(a => a.getAttribute('aria-label'))))
	const touch = mobile && browser.browserType() === chromium ? await context.newCDPSession(page) : null
	async function gesture(x, y, dx, dy, hold = 0) {
		const dispatch = (type, fraction) => touch.send('Input.dispatchTouchEvent', {
			type, touchPoints: type === 'touchEnd' ? [] : [{ x: x + fraction * dx, y: y + fraction * dy }]
		})
		await dispatch('touchStart', 0)
		if (hold) await pause(hold)
		if (dx || dy) for (let i = 1; i <= 12; i++) await dispatch('touchMove', i / 12)
		// Finish the swipe at rest so browser momentum does not consume the next tap.
		if (dx || dy) await pause(160)
		await dispatch('touchEnd', 1)
		await pause(300)
	}

	async function drag(target, ratio) {
		const handle = await loc('[data-work-drag]').first().boundingBox()
		const box = await target.boundingBox()
		const x = handle.x + handle.width / 2
		const y = handle.y + handle.height / 2
		const end = box.y + box.height * ratio
		if (touch) await gesture(x, y, 0, end - y)
		else {
			await page.mouse.move(x, y)
			await page.mouse.down()
			await page.mouse.move(x, end, { steps: 20 })
			await pause(120)
			await page.mouse.up()
			await pause(300)
		}
	}

	const pause = ms => page.waitForTimeout(ms)
	try {
		await page.goto(origin)
		await click('#addPlaceButton')
		const name = page.getByPlaceholder('Например, квартира на Ленина')
		await name.fill('Тестовый проект')
		await name.press('Enter')
		await click('[aria-label="Кухня"]')
		for (const { vid } of catalog) {
			await click('#addWorkButton')
			await loc('#tour-work-search').fill(vid)
			await click('[data-work]')
			await loc('#countInput').fill('2')
			const units = loc('button[aria-label^="Единица измерения"]')
			if (vid === 'Окраска' && await units.count()) {
				await pause(300)
				const price = loc('#work-price')
				const before = await price.boundingBox()
				await press(units)
				const options = loc('ul[aria-label="Единица измерения"]')
				await options.waitFor()
				assert.deepEqual(await price.boundingBox(), before)
				await press(options.locator('[aria-pressed=true]'))
				await options.waitFor({ state: 'hidden' })
			}
			await click('#editingPage #addWorkButton')
			await loc('#homePage').waitFor()
		}
		await click('#addPlaceButton')
		await click('[aria-label="Ванная"]')
		await pause(350)
		assert.deepEqual(await order(), [['Окраска', 'Монтаж', 'Укладка'], []])
		await press(loc('[aria-label="Действия с помещением"]').last())
		await press(page.getByText('Переименовать', { exact: true }))
		await loc('#placeModalInput').fill('Ванная на втором этаже')
		await click('#bluePlaceModalButton')
		await page.getByText('Ванная на втором этаже', { exact: true }).waitFor()
		await press(loc('[aria-label="Действия с помещением"]').first())
		await press(page.getByText('Удалить помещение', { exact: true }))
		const confirmation = page.getByRole('dialog', { name: 'Удалить помещение?' })
		await confirmation.getByText('Кухня', { exact: true }).waitFor()
		await press(confirmation.getByRole('button', { name: 'Отмена' }))
		assert.deepEqual(await order(), [['Окраска', 'Монтаж', 'Укладка'], []])
		const roomToggle = loc('.room-toggle').first()
		const worksPanel = loc('.room-works').first()
		const initialHeight = await worksPanel.evaluate(el => el.offsetHeight)
		await press(roomToggle.getByText('Кухня'))
		assert.equal(await roomToggle.getAttribute('aria-expanded'), 'false')
		await worksPanel.waitFor({ state: 'hidden' })
		assert.equal(await worksPanel.evaluate(el => el.inert), true)
		assert.match((await loc('#homePage footer').innerText()).replace(/\s/g,''), /1200₽/)
		await press(roomToggle.locator('svg'))
		await page.waitForFunction(height => document.querySelector('.room-works').offsetHeight === height, initialHeight)
		assert.equal(await roomToggle.getAttribute('aria-expanded'), 'true')
		assert.deepEqual(await order(), [['Окраска', 'Монтаж', 'Укладка'], []])
		if (mobile) {
			await page.setViewportSize({ width: 390, height: 420 })
			const list = loc('.mobile-estimate-list')
			const bar = loc('.mobile-total')
			await pause(450)
			const height = await list.evaluate(el => el.clientHeight)
			await list.evaluate(el => { el.scrollTop = el.scrollHeight })
			await loc('.mobile-total[inert]').waitFor({ state: 'attached' })
			assert.equal(await list.evaluate(el => el.clientHeight), height)
			await loc('.mobile-total:not([inert])').waitFor({ state: 'attached' })
			await pause(250)
			const last = await loc('#addPlaceButton').boundingBox()
			assert.ok(last.y + last.height <= (await bar.boundingBox()).y)
			await page.setViewportSize({ width: 390, height: 844 })
			await pause(450)
		}
		console.log('created', mobile, await order())
		await press(rows.first())
		await loc('#countInput').fill('3')
		await click('#editingPage #addWorkButton')
		await rows.first().waitFor()
		await pause(350)
		assert.match((await loc('#homePage footer').innerText()).replace(/\s/g,''), /1300₽/)
		if (touch) {
			const box = await rows.first().boundingBox()
			const y = box.y + box.height / 2
			await gesture(250, y, -140, 0)
			await loc('[data-work-link][data-open]').waitFor()
			await gesture(110, y, 130, 0)
			assert.equal(await loc('[data-work-link][data-open]').count(), 0)
			await gesture(180, y, 0, 0, 950)
			await loc('#saveReorder').waitFor()
		}
		if (mobile) {
			if (touch) await click('#saveReorder')
			assert.equal(await loc('#homePage footer #manageWorks').innerText(), 'Править работы')
			await click('#manageWorks')
			assert.equal(await loc('#homePage footer #saveReorder').innerText(), 'Готово')
		} else {
			assert.equal(await loc('#manageWorks, #saveReorder').count(), 0)
		}
		await press(loc('[aria-label="Удалить работу"]').first())
		assert.deepEqual(await order(), [['Монтаж', 'Укладка'], []])
		await press(loc('[aria-label="Удалить работу"]').first())
		assert.deepEqual(await order(), [['Укладка'], []])
		await click('.work-undo button')
		assert.deepEqual(await order(), [['Монтаж', 'Укладка'], []])
		await click('.work-undo button')
		assert.deepEqual(await order(), [['Окраска', 'Монтаж', 'Укладка'], []])
		if (mobile) await press(rows.first())
		await press(loc('[data-work-drag]').first())
		assert.equal(await loc('[role=dialog]').count(), 0)
		if (!mobile || touch) {
			await drag(rows.nth(1), 0.87)
			assert.deepEqual(await order(), [['Монтаж', 'Окраска', 'Укладка'], []])
			await drag(loc('[data-work-drop-place]').last(), 0.8)
			assert.deepEqual(await order(), [['Окраска', 'Укладка'], ['Монтаж']])
			if (mobile) await click('#saveReorder')
			await page.reload()
			await rows.first().waitFor()
			assert.deepEqual(await order(), [['Окраска', 'Укладка'], ['Монтаж']])
			console.log('drag & reload passed')
		} else await click('#saveReorder')
		const project = page.url()
		if (touch) {
			await pause(350)
			await gesture(80, 650, 185, 0)
			await loc('#mobile-workspace-menu[data-open="true"]').waitFor()
			await gesture(250, 650, -175, 0)
			await loc('#mobile-workspace-menu[data-open="false"]').waitFor({ state: 'attached' })
		}
		if (mobile) await openMenu()
		await click('#generate-estimate')
		await loc('#estimate-preview-title').waitFor()
		await click('[aria-label="Увеличить масштаб"]')
		assert.match((await loc('table').innerText()).replace(/\s/g,''), /1300₽/)
		await click('[aria-label="Назад к смете"]')
		await rows.first().waitFor()
		assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
		if (touch) {
			const box = await rows.first().boundingBox()
			await gesture(245, box.y + box.height / 2, -140, 0)
			await click('[aria-label="Удалить работу"]:enabled')
			assert.deepEqual(await order(), [['Укладка'], ['Монтаж']])
		}
		if (mobile) await openMenu()
		await click('[aria-label="Настройки проекта"]')
		const settingsGap = await loc('#project-settings-page').evaluate(page => {
			const header = page.querySelector('header').getBoundingClientRect()
			const card = page.querySelector('section').getBoundingClientRect()
			return card.top - header.bottom
		})
		assert.ok(Math.abs(settingsGap - 16) < 1)
		await loc('input[type=file]').setInputFiles({
			name: 'fixture.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer: workbook
		})
		await page.getByText('Загруженная таблица: fixture.xlsx').waitFor()
		await page.goto(project)
		await rows.first().waitFor()
		assert.equal(await rows.count(), 3)
		if (mobile) await openMenu()
		await click('[aria-label="Расценки"]')
		await click('[aria-label="Категории работ"] a')
		await click('[aria-label="К категориям"]')
		await loc('[aria-label="К смете"]').waitFor()
		await loc('input[type=search]').fill('Окраска')
		await page.getByText('Окраска', { exact: true }).waitFor()
		await click('[aria-label="К смете"]')
		await loc('#homePage').waitFor()
		assert.equal(page.url(), project)
		if (mobile) await openMenu()
		await click('[aria-label="Расценки"]')
		await loc('input[type=search]').fill('Монтаж')
		await page.getByText('Монтаж', { exact: true }).waitFor()
		await loc('input[type=search]').fill('Пустой запрос')
		await page.getByText('Ничего не найдено').waitFor()
		await page.reload()
		await page.getByText('Ничего не найдено').waitFor()
		account = 'fixture-b'
		await page.goto(project)
		await loc('#homePage').waitFor()
		assert.equal(await rows.count(), 0)
		assert.equal(await loc('body').innerText().then(text => text.includes('Тестовый проект')), false)
		account = null
		await page.reload()
		await loc('#login-phone').waitFor()
		assert.deepEqual(errors, [])
		console.log(browser.browserType().name(), mobile ? 'mobile' : 'desktop', 'passed')
	} catch (error) {
		console.log('failure', mobile, errors, await order(), (await loc('body').innerText()).slice(-350))
		throw error
	} finally {
		await context.close()
	}
}

const browser = await chromium.launch({ channel: 'msedge', headless: true,
	args: ['--disable-background-networking', '--disable-component-update', '--host-resolver-rules=MAP * ~NOTFOUND', '--proxy-server=http://127.0.0.1:1'] })
try {
	for (const mobile of [false, true]) await run(browser, mobile)
} finally {
	await browser.close()
}

const safariEngine = await webkit.launch({ proxy: { server: 'http://127.0.0.1:1' } })
try {
	await run(safariEngine, true)
} finally {
	await safariEngine.close()
}
