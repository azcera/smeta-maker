import type { Place } from '../types'

export interface ProjectData {
	objectName: string
	places: Place[]
	transportCost: number
	trashCost: number
	isTransportCost: boolean
	isTrashCost: boolean
	includePlaceTotals: boolean
	importedTable: string | null
}

export interface Project {
	id: string
	updatedAt: number
	data: ProjectData
}

export const emptyProject: ProjectData = {
	objectName: '',
	places: [],
	transportCost: 10000,
	trashCost: 10000,
	isTransportCost: false,
	isTrashCost: false,
	includePlaceTotals: true,
	importedTable: null
}
