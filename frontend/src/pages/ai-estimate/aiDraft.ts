import { nanoid } from 'nanoid'
import type { AiReply, AiRequest, DraftOperation } from '../../../../backend/src/modules/ai/ai.schema'
import { useSmetaStore } from '../../store/smetaStore'
import type { Place, Work } from '../../types'

export type { AiReply, AiRequest, DraftOperation, RoomPlan } from '../../../../backend/src/modules/ai/ai.schema'

export type RateChoice = { value: string; manualPrice?: string }
export type Estimate = AiRequest['estimate']
export const formatNumber = (value: number) => value.toLocaleString('ru-RU', { maximumFractionDigits: 4 })
export const formatMoney = (value: number) => `${value.toLocaleString('ru-RU', { maximumFractionDigits: 2 })} ₽`

export function readEstimate(): Estimate {
	const { objectName, places, transportCost, trashCost, isTransportCost, isTrashCost } = useSmetaStore.getState()
	return { objectName, places, transportCost, trashCost, isTransportCost, isTrashCost }
}

export async function askAi(input: AiRequest, signal: AbortSignal): Promise<AiReply> {
	const body = JSON.stringify(input)
	if (input.referenceEstimates?.length && new TextEncoder().encode(body).byteLength > 256 * 1024) {
		throw new Error('Запрос с данными других смет слишком большой. Укажите меньше смет или начните новый чат.')
	}
	const response = await fetch(`${import.meta.env.VITE_API_URL ?? '/api'}/ai/estimate`, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body,
		signal
	})
	const result = await response.json().catch(() => null)
	if (!response.ok || !result) throw new Error(result?.error ?? 'Не удалось получить ответ от ИИ.')
	return result
}

const describe = (work: Work) => `${work.name} · ${formatNumber(work.quantity)} ${work.unit} × ${formatMoney(work.price)} = ${formatMoney(work.quantity * work.price)}`

function resolveRate(operation: Extract<DraftOperation, { type: 'addWork' | 'updateWork' }>, choice: RateChoice | undefined) {
	if (!operation.rates) return {}
	const value = choice?.value ?? String(operation.suggestedRate ?? '')
	if (value === 'skip') return 'skip'
	if (value === 'manual') {
		const price = Number(choice?.manualPrice?.replace(',', '.'))
		if (choice?.manualPrice?.trim() && Number.isFinite(price) && price >= 0 && price <= 1e9) {
			return { price, fromDb: false }
		}
	}
	const selected = operation.rates.find(rate => String(rate.id) === value)
	return selected ? { name: selected.name, unit: selected.unit, price: operation.price ?? selected.price, fromDb: operation.price === undefined } : null
}

export function buildDraft(base: Estimate, operations: DraftOperation[], choices: Record<number, RateChoice>) {
	const estimate = structuredClone(base)
	const aliases = new Map<string, string>()
	const changes: string[] = []
	let unresolved = false

	function findPlace(id: string): Place {
		const found = estimate.places.find(place => place.id === (aliases.get(id) ?? id))
		if (!found) throw new Error('Помощник указал неизвестное помещение. Уточните запрос в чате.')
		return found
	}
	function checkPlaceName(name: string, except?: string) {
		if (estimate.places.some(place => place.id !== except && place.name.trim().toLowerCase() === name.toLowerCase())) {
			throw new Error(`Помещение «${name}» уже есть в смете. Уточните, какую комнату изменить.`)
		}
	}

	for (const [index, operation] of operations.entries()) {
		if (operation.type === 'adjustWorks') {
			const { field, targets, multiply, add = 0 } = operation
			const selected = new Set<Work>()
			if (targets) {
				for (const { placeId, workIds } of targets) {
					const place = findPlace(placeId)
					if (workIds?.some(id => !place.works.some(work => work.id === id))) throw new Error('В списке для массового изменения есть неизвестная работа.')
					for (const item of place.works) if (!workIds || workIds.includes(item.id)) selected.add(item)
				}
			} else {
				for (const place of estimate.places) for (const item of place.works) selected.add(item)
			}
			for (const place of estimate.places) {
				for (const item of place.works) {
					if (!selected.has(item)) continue
					const precision = field === 'price' ? 100 : 10000
					const value = Math.round((item[field] * multiply + add) * precision) / precision
					const valid = field === 'price' ? value >= 0 && value <= 1e9 : value > 0 && value <= 1e8
					if (!valid) throw new Error(`Недопустимое значение после пересчёта позиции «${item.name}».`)
					if (item[field] === value) continue
					const before = describe(item)
					item[field] = value
					if (field === 'price') item.fromDb = false
					changes.push(`${place.name} · ${before} → ${describe(item)}`)
				}
			}
			continue
		}
		if (operation.type === 'settings') {
			const { objectName, isTransportCost, transportCost, isTrashCost, trashCost } = operation.values
			if (objectName !== undefined && objectName !== estimate.objectName) changes.push(objectName ? `Название объекта → ${objectName}` : 'Очистить название объекта')
			if (isTransportCost !== undefined || transportCost !== undefined) {
				const enabled = isTransportCost ?? estimate.isTransportCost
				const cost = transportCost ?? estimate.transportCost
				if (enabled !== estimate.isTransportCost || cost !== estimate.transportCost) changes.push(`Транспорт → ${formatMoney(cost)} (${enabled ? 'учитывается' : 'выключен'})`)
			}
			if (isTrashCost !== undefined || trashCost !== undefined) {
				const enabled = isTrashCost ?? estimate.isTrashCost
				const cost = trashCost ?? estimate.trashCost
				if (enabled !== estimate.isTrashCost || cost !== estimate.trashCost) changes.push(`Вынос мусора → ${formatMoney(cost)} (${enabled ? 'учитывается' : 'выключен'})`)
			}
			Object.assign(estimate, operation.values)
			continue
		}
		if (operation.type === 'addPlace') {
			if (!operation.placeId.startsWith('new-') || aliases.has(operation.placeId)) throw new Error('Помощник указал некорректный идентификатор нового помещения.')
			checkPlaceName(operation.name)
			const id = nanoid()
			aliases.set(operation.placeId, id)
			estimate.places.push({ id, name: operation.name, works: [] })
			changes.push(`Добавить помещение «${operation.name}»`)
			continue
		}

		const place = findPlace(operation.placeId)
		if (operation.type === 'movePlace') {
			const before = operation.beforePlaceId ? findPlace(operation.beforePlaceId) : undefined
			if (before === place) continue
			const previous = estimate.places.indexOf(place)
			estimate.places.splice(previous, 1)
			const target = before ? estimate.places.indexOf(before) : estimate.places.length
			estimate.places.splice(target, 0, place)
			if (target !== previous) changes.push(`Переместить «${place.name}» на ${target + 1}-е место`)
			continue
		}
		if (operation.type === 'renamePlace') {
			if (place.name === operation.name) continue
			checkPlaceName(operation.name, place.id)
			changes.push(`Переименовать «${place.name}» → «${operation.name}»`)
			place.name = operation.name
			continue
		}
		if (operation.type === 'removePlace') {
			estimate.places = estimate.places.filter(item => item.id !== place.id)
			changes.push(`Удалить помещение «${place.name}» и его работы (${place.works.length})`)
			continue
		}

		if (operation.type === 'addWork') {
			const rate = resolveRate(operation, choices[index])
			if (rate === 'skip') continue
			const price = rate?.price ?? operation.price
			if (!rate || price === undefined) {
				unresolved = true
				continue
			}
			const item: Work = { id: nanoid(), name: operation.name, unit: operation.unit, quantity: operation.quantity, ...rate, price }
			place.works.push(item)
			changes.push(`${place.name} · Добавить ${describe(item)}`)
			continue
		}

		const workIndex = place.works.findIndex(item => item.id === operation.workId)
		if (workIndex === -1) throw new Error('Помощник указал неизвестную позицию. Уточните запрос в чате.')
		const current = place.works[workIndex]
		if (operation.type === 'removeWork') {
			place.works.splice(workIndex, 1)
			changes.push(`${place.name} · Удалить ${describe(current)}`)
		} else if (operation.type === 'moveWork') {
			const destination = findPlace(operation.toPlaceId)
			if (destination.id === place.id && operation.beforeWorkId === current.id) continue
			place.works.splice(workIndex, 1)
			const target = operation.beforeWorkId ? destination.works.findIndex(item => item.id === operation.beforeWorkId) : destination.works.length
			if (target < 0) throw new Error('Помощник указал неизвестную позицию для переноса.')
			destination.works.splice(target, 0, current)
			changes.push(`Переместить «${current.name}» в «${destination.name}» (${target + 1}-я позиция)`)
		} else {
			const rate = resolveRate(operation, choices[index])
			if (rate === 'skip') continue
			if (!rate) {
				unresolved = true
				continue
			}
			const item: Work = {
				...current,
				name: operation.name ?? current.name,
				unit: operation.unit ?? current.unit,
				quantity: operation.quantity ?? current.quantity,
				price: operation.price ?? current.price,
				fromDb: operation.price === undefined ? current.fromDb : false,
				...rate
			}
			place.works[workIndex] = item
			if (JSON.stringify(item) !== JSON.stringify(current)) changes.push(`${place.name} · ${describe(current)} → ${describe(item)}`)
		}
	}

	const worksTotal = estimate.places.reduce((sum, place) => sum + place.works.reduce((total, work) => total + work.quantity * work.price, 0), 0)
	const total = worksTotal + (estimate.isTransportCost ? estimate.transportCost : 0) + (estimate.isTrashCost ? estimate.trashCost : 0)
	return { estimate, changes, unresolved, total }
}
