import { useSmetaStore } from '../store/smetaStore'
import type { DbWork, NormalizedWork } from '../types'

import { API_URL } from './apiUrl'
import { accountFetch } from './authApi'

/** Получить все работы из БД */
export async function fetchWorks(): Promise<{
	works: DbWork[]
	units: string[]
}> {
	const [resWorks, resUnits] = await Promise.all([
		fetch(`${API_URL}/works`),
		fetch(`${API_URL}/units`)
	])
	if (!resWorks.ok) throw new Error('Не удалось загрузить список работ')
	if (!resUnits.ok) throw new Error('Не удалось загрузить список единиц измерения')
	const [dataWorks, dataUnits] = await Promise.all([resWorks.json(), resUnits.json()])
	if (!Array.isArray(dataWorks) || !Array.isArray(dataUnits)) {
		throw new Error('Каталог вернул данные в неподдерживаемом формате')
	}
	return {
		works: dataWorks,
		units: dataUnits.map(row => row?.izmer).filter((unit): unit is string => typeof unit === 'string')
	}
}

/** Нормализация одной работы */
export function normalizeDbWork(item: DbWork): NormalizedWork {
	return {
		id: item._id,
		name: item.vid || 'Без названия',
		unit: item.izmer || 'шт.',
		price: Number(String(item.price).replace(/\s/g, '').replace(',', '.')) || 0,
		category: item.kategor || ''
	}
}

// if true => last time update
export async function getLastUpdateTime(): Promise<number | null> {
	const res = await fetch(`${API_URL}/last-update`)

	if (!res.ok) {
		throw new Error('Не удалось загрузить время обновления')
	}

	const data = await res.json()

	if (!data || Array.isArray(data) || !data.updated_at) {
		throw new Error('Не удалось загрузить время обновления')
	}

	const serverTime = new Date(data.updated_at).getTime()

	if (!Number.isFinite(serverTime)) {
		throw new Error('Не удалось прочитать время обновления')
	}

	const { dbUpdateTime, dbWorks } = useSmetaStore.getState()

	// Если локального времени нет или серверная база новее
	if (dbUpdateTime === null || dbWorks.length === 0 || serverTime > dbUpdateTime) {
		return serverTime
	}

	return null
}

export interface SmetaPreviewRow {
	number: number
	height?: number
	framed?: boolean
	cells: {
		column: number
		span: number
		text: string
		background?: string
		color?: string
		align: 'left' | 'center' | 'right'
		verticalAlign?: 'top' | 'middle' | 'bottom'
		fontSize?: number
		serif?: boolean
		bold?: boolean
		italic?: boolean
		underline: boolean
	}[]
}

export interface GeneratedSmeta {
	filename: string
	preview: SmetaPreviewRow[]
	columnWidths?: number[]
	xlsx: string
}

export async function generateSmeta(payload: {
	object: string
	places: Record<
		string,
		{ name: string; unit: string; quantity: number; price: number }[]
	>
	includePlaceTotals?: boolean
	transportCost?: number
	trashCost?: number
}): Promise<GeneratedSmeta> {
	const res = await accountFetch('/make-smeta', {
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ ...payload, includePreview: true })
	})

	if (!res.ok) {
		const err = await res.json().catch(() => ({}))
		throw new Error(err.error || 'Ошибка генерации сметы')
	}

	return res.json()
}
