import { fetchWorksPage } from '../lists/works/lists.works.service'
import type { CatalogOption } from './ai.schema'

export async function loadCatalog(signal?: AbortSignal): Promise<CatalogOption[]> {
	const entries: CatalogOption[] = []
	const size = 500
	for (let start = 0; ; start += size) {
		const rows = await fetchWorksPage(start, size, signal)
		for (const row of rows) {
			if (!row.vid || !row.izmer || row.price == null || String(row.price).trim() === '') continue
			const price = Number(String(row.price).replace(/\s/g, '').replace(',', '.'))
			if (Number.isFinite(price) && price >= 0) {
				entries.push({ id: row._id, name: row.vid, unit: row.izmer, price, category: row.kategor ?? '' })
			}
		}
		if (rows.length < size) return entries
	}
}

const normalize = (value: string) => value.toLowerCase().replace(/ё/g, 'е').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
const stop = /^(?:работ|расцен|справоч|позици|назван|вариант|покаж|найд|подбер|скольк|смет|нужн|добав|измени|запиш|помещен|комнат|стен|потолок|цен|руб|стар|нов|тольк|объем|количеств|отделк|подготов)/u
const connectors = /^(?:включая|включительно|исключая|вместе|кроме|также|либо|тоже|отдельно|всего|все)$/u
const actions = {
	remove: /^(?:демонтаж|снят|сним|срыв|сорв|удален|соскоб|разбор|разоб)/u,
	prepare: /^(?:очистк|подготов|грунт|шпакл|шпатл|выравн|шлиф|оштукатур)/u,
	finish: /^(?:поклей|покле|наклей|накле|оклей|окле|клеит|уклад|улож|настил|установ|монтаж|облицов|обшив|покрас|окрас|отделк|нанес)/u
}

function terms(value: string) {
	return normalize(value).split(' ').filter(word => word.length >= 3)
}

function key(word: string) {
	if (/^(?:фото)?обо(?:и|ев|ем|ям|ях|йн)/u.test(word)) return 'обои'
	return word.slice(0, 5)
}

function topicKeys(value: string) {
	return terms(value).filter(word => !stop.test(word) && !connectors.test(word) && !Object.values(actions).some(pattern => pattern.test(word)) && !/^\d/u.test(word)).map(key)
}

function stage(value: string) {
	const words = terms(value)
	return (Object.keys(actions) as Array<keyof typeof actions>).find(action => words.some(word => actions[action].test(word)))
}

export function findCatalogContext(catalog: CatalogOption[], query: string) {
	const topics = new Set(topicKeys(query))
	return catalog.filter(rate => [...topicKeys(rate.category), ...topicKeys(rate.name)].some(topic => topics.has(topic)))
}

function unitKey(unit: string) {
	const compact = unit.toLowerCase().replace(/[\s.^]/g, '')
	if (['м', 'мп', 'пм', 'погм', 'метр'].includes(compact)) return 'м'
	if (['м2', 'м²', 'квм'].includes(compact)) return 'м²'
	if (/^(?:шт|штук[аи]?)$/u.test(compact)) return 'шт'
	return compact
}

export function compatibleUnit(unit: string, measure: string) {
	return unitKey(unit) === (measure === 'perimeter' ? 'м' : 'м²')
}

export function estimateBathtubSeal(catalog: CatalogOption[]) {
	const matching = catalog.filter(rate => /ванн/iu.test(rate.name) && /гермет|силикон/iu.test(rate.name)
		&& !/демонтаж|удаление|очистка|(?:материал|герметик|силикон)\s*$/iu.test(rate.name.trim()))
	const complete = matching.filter(rate => ['компл', 'комплекс', 'комплект', 'работа'].includes(unitKey(rate.unit)))
	const rates = complete.length ? complete : matching.filter(rate => unitKey(rate.unit) === 'м')
	// Прямоугольная ванна 170 × 70 см с примыканием к трём стенам.
	const typicalSeam = 3.1
	const priceInCents = rates.length
		? Math.round(rates.reduce((sum, rate) => sum + rate.price, 0) / rates.length * (complete.length ? 1 : typicalSeam) * 100)
		: undefined
	const price = priceInCents === undefined ? undefined : Math.ceil(priceInCents / 10_000) * 100
	return {
		name: price !== undefined && !complete.length
			? 'Герметизация стыка ванны со стеной (ориентир: 3,1 пог. м)'
			: 'Герметизация стыка ванны со стеной (предварительно)',
		unit: 'комплекс',
		quantity: 1,
		...(price === undefined ? { rates: [] } : { price })
	}
}

export function findRates(catalog: CatalogOption[], name: string, searches: string[], unit?: string, catalogId?: number) {
	const queries = [name, ...searches].map(normalize).filter(Boolean)
	const requested = stage(name) ?? searches.map(stage).find(Boolean)
	const wallpaper = queries.some(query => topicKeys(query).includes('обои'))
	const ranked = catalog.flatMap(rate => {
		if (unit && unitKey(rate.unit) !== unitKey(unit)) return []
		const found = stage(rate.name)
		if (requested && found && requested !== found) return []
		const label = normalize(rate.name)
		const exact = queries.includes(label)
		const words = new Set(topicKeys(label))
		const category = new Set(topicKeys(rate.category))
		if (wallpaper && !words.has('обои') && !category.has('обои')) return []
		const score = Math.max(0, ...queries.map(query => {
			const topics = topicKeys(query)
			return topics.reduce((total, topic) => total + (words.has(topic) ? 10 : category.has(topic) ? 4 : -2), 0)
		}))
		const selected = rate.id === catalogId && normalize(name) === label
		return exact || score > 0 ? [{ rate, exact, score, selected }] : []
	}).sort((a, b) => Number(b.selected) - Number(a.selected) || Number(b.exact) - Number(a.exact) || b.score - a.score)
	const exact = ranked.filter(item => item.exact)
	const selected = ranked.find(item => item.selected)
	return { rates: ranked.map(item => item.rate), suggestedRate: selected?.rate.id ?? (exact.length === 1 ? exact[0].rate.id : undefined) }
}
