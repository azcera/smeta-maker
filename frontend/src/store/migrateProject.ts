import { nanoid } from 'nanoid'
import type { NormalizedWork } from '../types'
import { emptyProject, type Project, type ProjectData } from './project'

interface LegacyState extends Partial<ProjectData> {
	dbWorks?: NormalizedWork[]
	isSearchMethod?: boolean
	isTourCompleted?: boolean
	dbUnits?: string[]
	dbUpdateTime?: number | null
}

export function migrateProject(persisted: unknown) {
	const {
		objectName = '',
		places = [],
		transportCost = emptyProject.transportCost,
		trashCost = emptyProject.trashCost,
		isTransportCost = false,
		isTrashCost = false,
		importedTable = null,
		dbWorks = [],
		isSearchMethod = true,
		isTourCompleted = false,
		dbUnits = [],
		dbUpdateTime = null
	} = persisted as LegacyState
	const projects: Record<string, Project> = {}
	if (objectName.trim() || places.length || importedTable || isTransportCost || isTrashCost ||
		(transportCost && transportCost !== emptyProject.transportCost) ||
		(trashCost && trashCost !== emptyProject.trashCost)) {
		const id = nanoid()
		projects[id] = {
			id,
			updatedAt: Date.now(),
			data: {
				objectName: objectName.trim() || 'Моя смета',
				places, transportCost, trashCost, isTransportCost, isTrashCost, importedTable,
				includePlaceTotals: emptyProject.includePlaceTotals
			}
		}
	}
	return {
		projects,
		dbWorks, isSearchMethod, isTourCompleted, dbUnits, dbUpdateTime
	}
}
