import type { ProjectData } from '../store/project'
import type { Work, WorkItem } from '../types'

export function worksTotal(works: Work[], unpriced?: ReadonlySet<string>) {
	return works.reduce((sum, work) =>
		sum + (unpriced?.has(work.id) ? 0 : work.quantity * work.price), 0)
}

type Estimate = Pick<ProjectData, 'places' | 'isTransportCost' | 'transportCost' | 'isTrashCost' | 'trashCost'>

export function estimateTotal(estimate: Estimate, unpriced?: ReadonlySet<string>) {
	const { places, isTransportCost, transportCost, isTrashCost, trashCost } = estimate
	return places.reduce((sum, place) => sum + worksTotal(place.works, unpriced), 0)
		+ (isTransportCost ? transportCost : 0)
		+ (isTrashCost ? trashCost : 0)
}

export function exportPayload(project: ProjectData) {
	const { objectName, places, includePlaceTotals, isTransportCost, transportCost, isTrashCost, trashCost } = project
	const worksByPlace = new Map<string, WorkItem[]>()
	for (const place of places) {
		if (!place.works.length) continue
		const works = worksByPlace.get(place.name) ?? []
		worksByPlace.set(place.name, works)
		for (const { name, unit, quantity, price } of place.works) {
			works.push({ name, unit, quantity, price })
		}
	}
	return {
		object: objectName,
		places: Object.fromEntries(worksByPlace),
		includePlaceTotals,
		transportCost: isTransportCost && transportCost !== 0 ? transportCost : undefined,
		trashCost: isTrashCost && trashCost !== 0 ? trashCost : undefined
	}
}
