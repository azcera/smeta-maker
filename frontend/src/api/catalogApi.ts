import type { DbWork, NormalizedWork } from '../types'
import { API_URL } from './apiUrl'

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

export async function checkCatalogUpdate(readCache: () => { dbUpdateTime: number | null; dbWorks: NormalizedWork[] }): Promise<number | null> {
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

	const { dbUpdateTime, dbWorks } = readCache()

	// Если локального времени нет или серверная база новее
	if (dbUpdateTime === null || dbWorks.length === 0 || serverTime > dbUpdateTime) {
		return serverTime
	}

	return null
}
