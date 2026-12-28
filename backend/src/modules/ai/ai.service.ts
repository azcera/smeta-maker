import { env } from '../../config/env'
import { AppError } from '../../utils/appError'
import { compatibleUnit, estimateBathtubSeal, findCatalogContext, findRates, loadCatalog } from './ai.catalog'
import { isGigaChatEndpoint } from './ai.gigachat'
import { measureRoom, round } from './ai.measure'
import { askModel } from './ai.provider'
import type { AiReply, AiRequest, DraftOperation } from './ai.schema'

export { measureRoom }

function clarifyBaseboardLength(message: string): AiReply['clarification'] {
	for (const line of message.split('\n')) {
		if (!/плинтус/iu.test(line) || !/коридор/iu.test(line) || !/кухн/iu.test(line) || !line.includes('+')
			|| /всего|суммарно|из них|дополнительно|отдельно|ещ[её]/iu.test(line)) continue
		const lengths = [...line.matchAll(/(\d+(?:[,.]\d+)?)\s*(?:пог\.?\s*)?(?:метр[а-я]*|м)(?![а-яё\d])/giu)]
			.map(match => Number(match[1].replace(',', '.')))
		if (lengths.length !== 2) continue
		const [first, kitchen] = lengths
		if (first <= kitchen || kitchen <= 0) continue
		const [totalText, kitchenText, hallText] = [first, kitchen, round(first - kitchen)]
			.map(length => length.toLocaleString('ru-RU', { maximumFractionDigits: 4 }))
		return {
			question: `Плинтусы: ${totalText} м включают ${kitchenText} м на кухне?`,
			options: [
				`Всего ${totalText} м плинтуса: ${hallText} м в коридоре и ${kitchenText} м на кухне.`,
				`Плинтус: ${totalText} м в коридоре и ещё ${kitchenText} м на кухне.`
			]
		}
	}
}

export async function createAiReply(input: AiRequest): Promise<AiReply> {
	const url = new URL(`${env.aiBaseUrl.replace(/\/+$/, '')}/chat/completions`)
	const anonymousOvh = url.origin === 'https://oai.endpoints.kepler.ai.cloud.ovh.net' && url.pathname === '/v1/chat/completions'
	if (!env.aiApiKey && !anonymousOvh) throw new AppError('Сметовик пока не настроен. Задайте AI_API_KEY на сервере.', 503)
	const deadline = isGigaChatEndpoint(url) ? AbortSignal.timeout(30_000) : undefined
	const catalogSignal = deadline ?? AbortSignal.timeout(10_000)
	const catalog = await loadCatalog(catalogSignal).catch(error => {
		if (catalogSignal.aborted) throw new AppError('Справочник расценок не успел загрузиться из Supabase.', 504)
		throw error
	})
	const categories = [...new Set(catalog.map(rate => rate.category).filter(Boolean))]
	let matches = findCatalogContext(catalog, input.message)
	if (!matches.length) {
		const previous = input.history.slice().reverse().find(message => message.role === 'user')
		if (previous) matches = findCatalogContext(catalog, previous.content)
	}
	const directMatches = matches
	const signal = deadline ?? AbortSignal.timeout(45000)
	const requiredClarification = clarifyBaseboardLength(input.message)
	let reply = await askModel(url, input, categories, matches, signal, false, requiredClarification)
	if (reply.catalogTopics?.length) {
		const extra = findCatalogContext(catalog, reply.catalogTopics.join(' '))
		if (extra.some(rate => !matches.some(match => match.id === rate.id))) {
			matches = [...new Map([...extra, ...matches].map(rate => [rate.id, rate])).values()]
			reply = await askModel(url, input, categories, matches, signal, true, requiredClarification)
		}
	}
	const plans = (reply.plans ?? input.plans).map(measureRoom)
	if (new Set(plans.map(plan => plan.name)).size !== plans.length) {
		throw new AppError('У помещений на плане совпадают названия. Уточните их в чате.', 422)
	}
	const proposedOperations = requiredClarification ? reply.operations.filter(operation => {
		if (operation.type !== 'addWork' && operation.type !== 'updateWork') return true
		const rateName = catalog.find(rate => rate.id === operation.catalogId)?.name
		const existingName = operation.type === 'updateWork'
			? input.estimate.places.find(place => place.id === operation.placeId)?.works.find(work => work.id === operation.workId)?.name
			: undefined
		return ![operation.name, existingName, rateName, ...(operation.search ?? [])].some(label => label && /плинтус/iu.test(label))
	}) : reply.operations
	const operations = proposedOperations.map((operation): DraftOperation => {
		if (operation.type !== 'addWork' && operation.type !== 'updateWork') return operation
		if (operation.type === 'addWork' && operation.estimateAs === 'bathtubSeal') {
			return { type: 'addWork', placeId: operation.placeId, ...estimateBathtubSeal(catalog) }
		}
		const { search, catalogId, quantity, ...work } = operation
		const measure = typeof quantity === 'object' ? quantity.measure : undefined
		const amount = typeof quantity === 'object'
			? plans.find(plan => plan.name === quantity.room)?.metrics[quantity.measure]
			: quantity
		if (typeof quantity === 'object' && !amount) {
			throw new AppError(`Недостаточно данных для расчёта объёма в помещении «${quantity.room}». Уточните размеры.`, 422)
		}
		if (work.type === 'addWork') {
			if (!amount) throw new AppError('Для работы не указан объём.', 422)
			const unit = measure ? measure === 'perimeter' ? 'пог. м' : 'м²' : work.unit
			const rates = work.price === undefined || search || catalogId !== undefined
				? findRates(catalog, work.name, search ?? [], unit, catalogId)
				: undefined
			return { ...work, unit, quantity: amount, ...rates }
		}
		const existing = input.estimate.places.find(place => place.id === work.placeId)?.works.find(item => item.id === work.workId)
		const lookup = search || catalogId !== undefined
		if (measure && lookup) work.unit = measure === 'perimeter' ? 'пог. м' : 'м²'
		if (measure && !lookup) {
			if (!compatibleUnit(work.unit ?? existing?.unit ?? '', measure)) throw new AppError('Единица работы не соответствует рассчитанному объёму.', 422)
		}
		const requestedName = work.name ?? search?.[0] ?? existing?.name ?? ''
		const unit = work.unit ?? existing?.unit
		return { ...work, quantity: amount ?? undefined, ...(lookup && findRates(catalog, requestedName, search ?? [], unit, catalogId)) }
	})
	const listRequest = !input.referenceEstimates?.length && !operations.length && /(?:покаж|перечисл|вывед|подбер|найди|какие)/iu.test(input.message)
		&& /(?:справоч|расцен|вариант|все работ|все позици)/iu.test(input.message)
	const showCatalog = reply.showCatalog || (listRequest && matches.length > 0)
	return { message: reply.message, plans, operations, discardDraft: reply.discardDraft, clarification: requiredClarification ?? reply.clarification, ...(showCatalog && { catalog: directMatches.length ? directMatches : matches }) }
}
