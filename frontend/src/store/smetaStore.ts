import { nanoid } from 'nanoid'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { fetchWorks, getLastUpdateTime, normalizeDbWork } from '../api/smetaApi'
import type { NormalizedWork, Place, PlacesArray, Work } from '../types'

export type ViewTypes = 'TOTAL' | 'QUANTITY'
export const trainingProjectId = 'training'

interface ProjectData {
	objectName: string
	places: Place[]
	transportCost: number
	trashCost: number
	isTransportCost: boolean
	isTrashCost: boolean
	importedTable: string | null
}

interface Project {
	id: string
	updatedAt: number
	data: ProjectData
}

const emptyProject: ProjectData = {
	objectName: '',
	places: [],
	transportCost: 10000,
	trashCost: 10000,
	isTransportCost: false,
	isTrashCost: false,
	importedTable: null
}

interface SmetaStore extends ProjectData {
	projects: Record<string, Project>
	activeProjectId: string | null
	createProject: (name: string) => string
	openProject: (id: string) => void
	updateProject: (
		update: Partial<ProjectData> | ((state: SmetaStore) => Partial<ProjectData>)
	) => void

	setObjectName: (name: string) => void

	setTransportCost: (value: number) => void

	setTrashCost: (value: number) => void

	isDark: boolean
	setDark: (value: boolean) => void

	setIsTransportCost: (value: boolean) => void

	setIsTrashCost: (value: boolean) => void

	viewType: ViewTypes
	setViewType: (value: ViewTypes) => void

	addPlace: (name: string) => string // возвращает id
	removePlace: (placeId: string) => void
	renamePlace: (placeId: string, name: string) => void

	dbUnits: string[]
	dbUnitsLoaded: boolean

	dbWorks: NormalizedWork[]
	dbWorksLoaded: boolean
	addWork: (placeId: string, work: Omit<Work, 'id'>) => void
	updateWork: (placeId: string, workId: string, data: Partial<Work>) => void
	removeWork: (placeId: string, workId: string) => void
	addParsedWorks: (parsedWorks: PlacesArray, changes: Partial<Omit<ProjectData, 'places'>>) => void

	isSearchMethod: boolean
	setIsSearchMethod: (value: boolean) => void

	isReorder: boolean
	setIsReorder: (value: boolean) => void

	reorderWork: (placeId: string, oldIndex: number, newIndex: number) => void

	clearAll: () => void

	tourStep: number | null
	isTourCompleted: boolean
	showTour: boolean

	setTourStep: (value: number | null) => void
	setIsTourCompleted: (value: boolean) => void
	setShowTour: (value: boolean) => void

	dbUpdateTime: number | null
	setDbUpdateTime: (value: number) => void

	checkUpdates: () => Promise<void>

	isSolidView: boolean
	setIsSolidView: (value: boolean) => void

	collapsedIds: string[]
	setCollapsedIds: (value: string[]) => void
	toggleCollapse: (id: string) => void
	removeCollapse: (id: string) => void
}

export const useSmetaStore = create<SmetaStore>()(
	persist(
		(set, get) => ({
			...emptyProject,
			projects: {},
			activeProjectId: null,
			createProject: name => {
				const id = nanoid()
				const data = { ...emptyProject, objectName: name }
				set(state => ({
					projects: { ...state.projects, [id]: { id, updatedAt: Date.now(), data } }
				}))
				return id
			},
			openProject: id => {
				const state = get()
				if (state.activeProjectId === id) return
				const data = id === trainingProjectId && state.showTour
					? { ...emptyProject, objectName: 'Учебный объект' }
					: state.projects[id]?.data
				if (data) set({ ...data, activeProjectId: id, collapsedIds: [], isReorder: false })
			},
			updateProject: update => set(state => {
				const changes = typeof update === 'function' ? update(state) : update
				if (Object.keys(changes).every(key =>
					Object.is(changes[key as keyof ProjectData], state[key as keyof ProjectData])
				)) return state

				const project = state.activeProjectId && state.projects[state.activeProjectId]
				if (!project) return changes

				return {
					...changes,
					projects: {
						...state.projects,
						[project.id]: { ...project, data: { ...project.data, ...changes }, updatedAt: Date.now() }
					}
				}
			}),
			setObjectName: name => get().updateProject({ objectName: name }),

			setTransportCost: value => get().updateProject({ transportCost: value }),

			setTrashCost: value => get().updateProject({ trashCost: value }),

			isDark: true,
			setDark: value => set({ isDark: value }),

			setIsTransportCost: value =>
				get().updateProject({
					isTransportCost: value
				}),

			setIsTrashCost: value =>
				get().updateProject({
					isTrashCost: value
				}),

			viewType: 'TOTAL',
			setViewType(value) {
				set({
					viewType: value
				})
			},

			addPlace: name => {
				const id = nanoid()
				get().updateProject(state => ({
					places: [...state.places, { id, name, works: [] }],
					importedTable: null
				}))
				return id
			},

			removePlace: placeId =>
				get().updateProject(state => ({
					places: state.places.filter(p => p.id !== placeId),
					importedTable: null
				})),

			renamePlace: (placeId, name) =>
				get().updateProject(state => ({
					places: state.places.map(p =>
						p.id === placeId ? { ...p, name } : p
					),
					importedTable: null
				})),

			isReorder: false,
			setIsReorder: value => set({ isReorder: value }),

			dbUnits: [],
			dbUnitsLoaded: false,

			dbWorks: [],
			dbWorksLoaded: false,

			addWork: (placeId, work) =>
				get().updateProject(state => ({
					places: state.places.map(p =>
						p.id === placeId
							? {
									...p,
									works: [...p.works, { ...work, id: nanoid() }]
								}
							: p
					),
					importedTable: null
				})),

			addParsedWorks: (parsedWorks, changes) => {
				let arrayPlace: Place[] = []
				Object.entries(parsedWorks).forEach(place =>
					arrayPlace.push({
						id: nanoid(),
						name: place[0],
						works: place[1].map(item => {
							return {
								id: nanoid(),
								name: item.name,
								price: item.price,
								quantity: item.quantity,
								unit: item.unit
							}
						})
					})
				)
				get().updateProject({
					...changes,
					places: arrayPlace
				})
			},

			updateWork: (placeId, workId, data) =>
				get().updateProject(state => ({
					places: state.places.map(p =>
						p.id === placeId
							? {
									...p,
									works: p.works.map(w =>
										w.id === workId ? { ...w, ...data } : w
									)
								}
							: p
					),
					importedTable: null
				})),

			removeWork: (placeId, workId) =>
				get().updateProject(state => ({
					places: state.places.map(p =>
						p.id === placeId
							? { ...p, works: p.works.filter(w => w.id !== workId) }
							: p
					),
					importedTable: null
				})),

			reorderWork: (placeId, oldIndex, newIndex) =>
				get().updateProject(state => {
					const places = state.places.map(place => {
						if (place.id !== placeId) return place

						const works = [...place.works]
						const [moved] = works.splice(oldIndex, 1)
						works.splice(newIndex, 0, moved)

						return { ...place, works }
					})

					return { places, importedTable: null }
				}),

			isSearchMethod: true,
			setIsSearchMethod: value => set({ isSearchMethod: value }),

			clearAll: () => {
				get().updateProject({
					places: [],
					transportCost: 0,
					trashCost: 0,
					isTransportCost: false,
					isTrashCost: false,
					importedTable: null
				})
				set({ collapsedIds: [] })
			},
			tourStep: null,
			isTourCompleted: false,

			setTourStep: value =>
				set({
					tourStep: value
				}),
			setIsTourCompleted: value =>
				set({
					isTourCompleted: value
				}),
			showTour: false,
			setShowTour: value =>
				set(state => ({
					showTour: value,
					activeProjectId: !value && state.activeProjectId === trainingProjectId
						? null
						: state.activeProjectId
				})),
			dbUpdateTime: null,
			setDbUpdateTime: value => set({ dbUpdateTime: value }),

			checkUpdates: async () => {
				try {
					const serverTime = await getLastUpdateTime()

					// Обновление не требуется
					if (serverTime === null) return

					// Загружаем обе базы параллельно
					const { works, units } = await fetchWorks()

					// Сохраняем данные только после успешной загрузки обеих баз
					set({
						dbWorks: works.map(normalizeDbWork),
						dbWorksLoaded: true,

						dbUnits: [...units, 'комплекс'],
						dbUnitsLoaded: true,

						dbUpdateTime: serverTime
					})
				} catch (err) {
					console.error('Не удалось проверить обновления базы', err)
				}
			},

			isSolidView: false,
			setIsSolidView: value =>
				set({
					isSolidView: value
				}),
			collapsedIds: [],
			setCollapsedIds: value => set({ collapsedIds: value }),
			toggleCollapse: id => {
				const collapsedIds = get().collapsedIds
				const newList = collapsedIds.includes(id)
					? collapsedIds.filter(item => item !== id)
					: [...collapsedIds, id]
				set({
					collapsedIds: newList
				})
			},
			removeCollapse: id =>
				set({
					collapsedIds: get().collapsedIds.filter(item => item !== id)
				})
		}),

		{
			name: 'smeta-storage',
			version: 1,
			migrate: persisted => {
				const {
					objectName = '',
					places = [],
					transportCost = emptyProject.transportCost,
					trashCost = emptyProject.trashCost,
					isTransportCost = false,
					isTrashCost = false,
					importedTable = null,
					isDark = true,
					viewType = 'TOTAL',
					dbWorks = [],
					isSearchMethod = true,
					isTourCompleted = false,
					dbUnits = [],
					dbUpdateTime = null,
					isSolidView = false
				} = persisted as Partial<SmetaStore>
				const projects: SmetaStore['projects'] = {}
				if (objectName.trim() || places.length || importedTable || isTransportCost || isTrashCost ||
					(transportCost && transportCost !== emptyProject.transportCost) ||
					(trashCost && trashCost !== emptyProject.trashCost)) {
					const id = nanoid()
					projects[id] = {
						id,
						updatedAt: Date.now(),
						data: {
							objectName: objectName.trim() || 'Моя смета',
							places, transportCost, trashCost, isTransportCost, isTrashCost, importedTable
						}
					}
				}
				return {
					projects,
					isDark, viewType, dbWorks, isSearchMethod, isTourCompleted, dbUnits, dbUpdateTime, isSolidView
				}
			},
			partialize: state => ({
				projects: state.projects,
				isDark: state.isDark,
				viewType: state.viewType,
				dbWorks: state.dbWorks,
				isSearchMethod: state.isSearchMethod,
				isTourCompleted: state.isTourCompleted,
				dbUnits: state.dbUnits,
				dbUpdateTime: state.dbUpdateTime,
				isSolidView: state.isSolidView
			})
		}
	)
)
