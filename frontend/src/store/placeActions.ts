import { nanoid } from 'nanoid'
import type { Place, PlacesArray, Work } from '../types'
import type { ProjectData } from './project'

export interface PlaceActions {
	addPlace: (name: string) => string // возвращает id
	removePlace: (placeId: string) => void
	renamePlace: (placeId: string, name: string) => void
	addWork: (placeId: string, work: Omit<Work, 'id'>) => void
	updateWork: (placeId: string, workId: string, data: Partial<Work>) => void
	removeWork: (placeId: string, workId: string) => void
	addParsedWorks: (parsedWorks: PlacesArray, changes: Partial<Omit<ProjectData, 'places'>>) => void
	moveWork: (workId: string, sourceId: string, targetId: string, targetIndex: number) => void
}

type UpdateProject = (change: Partial<ProjectData> | ((project: ProjectData) => Partial<ProjectData>)) => void

export function placeActions(updateProject: UpdateProject): PlaceActions {
	function editPlaces(edit: (places: Place[]) => Place[]) {
		updateProject(({ places }) => ({ places: edit(places), importedTable: null }))
	}

	function editWorks(placeId: string, edit: (works: Work[]) => Work[]) {
		editPlaces(places => places.map(place =>
			place.id === placeId ? { ...place, works: edit(place.works) } : place
		))
	}

	return {
		addPlace: name => {
			const id = nanoid()
			editPlaces(places => [...places, { id, name, works: [] }])
			return id
		},
		removePlace: id => editPlaces(places => places.filter(place => place.id !== id)),
		renamePlace: (id, name) => editPlaces(places =>
			places.map(place => place.id === id ? { ...place, name } : place)
		),
		addWork: (placeId, work) => editWorks(placeId, works => [...works, { ...work, id: nanoid() }]),
		addParsedWorks: (parsedWorks, changes) => {
			const places = Object.entries(parsedWorks).map(([name, works]) => ({
				id: nanoid(),
				name,
				works: works.map(({ name, price, quantity, unit }) => ({ id: nanoid(), name, price, quantity, unit }))
			}))
			updateProject({ ...changes, places })
		},
		updateWork: (placeId, workId, data) => editWorks(placeId, works =>
			works.map(work => work.id === workId ? { ...work, ...data } : work)
		),
		removeWork: (placeId, workId) => editWorks(placeId, works => works.filter(work => work.id !== workId)),
		moveWork: (workId, sourceId, targetId, targetIndex) =>
			updateProject(state => {
				const source = state.places.find(place => place.id === sourceId)
				const target = state.places.find(place => place.id === targetId)
				const work = source?.works.find(item => item.id === workId)
				if (!source || !target || !work) return {}

				const sourceWorks = source.works.filter(item => item.id !== workId)
				const targetWorks = source === target ? sourceWorks : [...target.works]
				const oldIndex = source.works.indexOf(work)
				const insertionIndex = source === target && oldIndex < targetIndex ? targetIndex - 1 : targetIndex
				if (source === target && oldIndex === insertionIndex) return {}

				targetWorks.splice(insertionIndex, 0, work)
				const places = state.places.map(place => {
					if (place === target) return { ...place, works: targetWorks }
					if (place === source) return { ...place, works: sourceWorks }
					return place
				})

				return { places, importedTable: null }
			})
	}
}
