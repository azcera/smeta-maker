import { useSmetaStore } from '../store/smetaStore'
import type { PlacesArray } from '../types'
import { accountFetch } from './authApi'
import { checkCatalogUpdate } from './catalogApi'

export { fetchWorks, normalizeDbWork } from './catalogApi'

export async function getLastUpdateTime(): Promise<number | null> {
	return checkCatalogUpdate(useSmetaStore.getState)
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
	places: PlacesArray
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
