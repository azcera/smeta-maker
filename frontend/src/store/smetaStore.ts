import { nanoid } from 'nanoid'
import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { fetchWorks, getLastUpdateTime, normalizeDbWork } from '../api/smetaApi'
import type { NormalizedWork, Place, PlacesArray, Work } from '../types'

export const trainingProjectId = 'training'
const legacyStorageKey = 'smeta-storage'
const themeStorageKey = 'smeta-theme'
let storageAccount: string | null = null
let skipAccountWrite = false

function withoutSavingAccount(update: () => void) {
	const previous = skipAccountWrite
	skipAccountWrite = true
	try {
		update()
	} finally {
		skipAccountWrite = previous
	}
}

function parseTheme(value: string | null) {
	if (value === 'dark') return true
	if (value === 'light') return false
}

function readStoredTheme() {
	try {
		return parseTheme(localStorage.getItem(themeStorageKey))
	} catch {
		return undefined
	}
}

let browserTheme = readStoredTheme()
export const systemTheme = globalThis.matchMedia?.('(prefers-color-scheme: dark)')

function rememberTheme(isDark: boolean) {
	browserTheme = isDark
	try {
		localStorage.setItem(themeStorageKey, isDark ? 'dark' : 'light')
	} catch {
		// Theme switching still works when browser storage is unavailable.
	}
}

interface ProjectData {
	objectName: string
	places: Place[]
	transportCost: number
	trashCost: number
	isTransportCost: boolean
	isTrashCost: boolean
	includePlaceTotals: boolean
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
	includePlaceTotals: true,
	importedTable: null
}

interface SmetaStore extends ProjectData {
	projects: Record<string, Project>
	activeProjectId: string | null
	createProject: (name: string, initialData?: Partial<ProjectData>) => string
	renameProject: (id: string, name: string) => void
	deleteProject: (id: string) => void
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

	defaultIncludePlaceTotals: boolean
	setIncludePlaceTotals: (value: boolean) => void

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

	categoryView: 'icons' | 'text'
	setCategoryView: (value: SmetaStore['categoryView']) => void

	isReorder: boolean
	setIsReorder: (value: boolean) => void

	moveWork: (workId: string, sourceId: string, targetId: string, targetIndex: number) => void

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
			defaultIncludePlaceTotals: emptyProject.includePlaceTotals,
			createProject: (name, initialData) => {
				const id = nanoid()
				set(state => ({
					projects: {
						...state.projects,
						[id]: {
							id,
							updatedAt: Date.now(),
							data: { ...emptyProject, includePlaceTotals: state.defaultIncludePlaceTotals, ...initialData, objectName: name }
						}
					}
				}))
				return id
			},
			renameProject: (id, name) => set(state => {
				const project = state.projects[id]
				if (!project || project.data.objectName === name) return state
				return {
					...(state.activeProjectId === id ? { objectName: name } : {}),
					projects: {
						...state.projects,
						[id]: { ...project, updatedAt: Date.now(), data: { ...project.data, objectName: name } }
					}
				}
			}),
			deleteProject: id => set(state => {
				if (!Object.hasOwn(state.projects, id)) return state
				const projects = { ...state.projects }
				delete projects[id]
				return state.activeProjectId === id
					? { ...emptyProject, projects, activeProjectId: null, collapsedIds: [], isReorder: false }
					: { projects }
			}),
			openProject: id => {
				const state = get()
				if (state.activeProjectId === id) return
				const data = id === trainingProjectId && state.showTour
					? { ...emptyProject, objectName: 'Учебный объект' }
					: state.projects[id]?.data
				if (data) set({
					...data,
					includePlaceTotals: data.includePlaceTotals ?? emptyProject.includePlaceTotals,
					activeProjectId: id,
					collapsedIds: [],
					isReorder: false
				})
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
					...(changes.includePlaceTotals !== undefined && { defaultIncludePlaceTotals: changes.includePlaceTotals }),
					projects: {
						...state.projects,
						[project.id]: { ...project, data: { ...project.data, ...changes }, updatedAt: Date.now() }
					}
				}
			}),
			setObjectName: name => get().updateProject({ objectName: name }),

			setTransportCost: value => get().updateProject({ transportCost: value }),

			setTrashCost: value => get().updateProject({ trashCost: value }),

			isDark: browserTheme ?? systemTheme?.matches ?? false,
			setDark: value => {
				rememberTheme(value)
				withoutSavingAccount(() => set({ isDark: value }))
			},

			setIsTransportCost: value =>
				get().updateProject({
					isTransportCost: value
				}),

			setIsTrashCost: value =>
				get().updateProject({
					isTrashCost: value
				}),

			setIncludePlaceTotals: value => get().updateProject({ includePlaceTotals: value }),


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

			dbUnits: ['комплекс', 'шт.', 'м', 'м²', 'м³'],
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
				const arrayPlace: Place[] = []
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

			moveWork: (workId, sourceId, targetId, targetIndex) =>
				get().updateProject(state => {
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
				}),

			isSearchMethod: true,
			setIsSearchMethod: value => set({ isSearchMethod: value }),

			categoryView: 'icons',
			setCategoryView: value => set({ categoryView: value }),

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

						dbUnits: [...new Set([...units, 'комплекс'])],
						dbUnitsLoaded: true,

						dbUpdateTime: serverTime
					})
				} catch (err) {
					console.error('Не удалось проверить обновления базы', err)
				}
			},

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
			name: legacyStorageKey,
			skipHydration: true,
			storage: createJSONStorage(() => ({
				getItem: key => localStorage.getItem(key),
				setItem: (key, value) => {
					if (storageAccount && !skipAccountWrite) localStorage.setItem(key, value)
				},
				removeItem: key => localStorage.removeItem(key)
			})),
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
					dbWorks = [],
					isSearchMethod = true,
					isTourCompleted = false,
					dbUnits = [],
					dbUpdateTime = null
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
							places, transportCost, trashCost, isTransportCost, isTrashCost, importedTable,
							includePlaceTotals: emptyProject.includePlaceTotals
						}
					}
				}
				return {
					projects,
					dbWorks, isSearchMethod, isTourCompleted, dbUnits, dbUpdateTime
				}
			},
			merge: (persisted, current) => {
				const saved = (persisted ?? {}) as Partial<SmetaStore>
				return {
					...current,
					projects: saved.projects ?? current.projects,
					defaultIncludePlaceTotals: saved.defaultIncludePlaceTotals ?? current.defaultIncludePlaceTotals,
					dbWorks: saved.dbWorks ?? current.dbWorks,
					isSearchMethod: saved.isSearchMethod ?? current.isSearchMethod,
					categoryView: saved.categoryView === 'text' ? 'text' : 'icons',
					isTourCompleted: saved.isTourCompleted ?? current.isTourCompleted,
					dbUnits: saved.dbUnits ?? current.dbUnits,
					dbUpdateTime: saved.dbUpdateTime ?? current.dbUpdateTime
				}
			},
			partialize: state => ({
				projects: state.projects,
				defaultIncludePlaceTotals: state.defaultIncludePlaceTotals,
				dbWorks: state.dbWorks,
				isSearchMethod: state.isSearchMethod,
				categoryView: state.categoryView,
				isTourCompleted: state.isTourCompleted,
				dbUnits: state.dbUnits,
				dbUpdateTime: state.dbUpdateTime
			})
		}
	)
)

export async function selectStorageAccount(account: string | null) {
	if (storageAccount === account) return
	withoutSavingAccount(() => {
		const { isDark } = useSmetaStore.getState()
		useSmetaStore.setState({ ...useSmetaStore.getInitialState(), isDark }, true)
	})
	storageAccount = account
	if (account) {
		useSmetaStore.persist.setOptions({ name: `${legacyStorageKey}:${account}` })
		await useSmetaStore.persist.rehydrate()
	}
}

export function syncBrowserTheme(event: StorageEvent) {
	if (event.key !== themeStorageKey && event.key !== null) return
	browserTheme = parseTheme(event.newValue)
	syncSystemTheme()
}

export function syncSystemTheme() {
	const isDark = browserTheme ?? systemTheme?.matches ?? false
	if (useSmetaStore.getState().isDark !== isDark) {
		withoutSavingAccount(() => useSmetaStore.setState({ isDark }))
	}
}

export function hasLegacyEstimates() {
	try {
		return localStorage.getItem(legacyStorageKey) !== null
	} catch {
		return false
	}
}

export async function moveLegacyEstimates() {
	const account = storageAccount
	const raw = localStorage.getItem(legacyStorageKey)
	if (!account || !raw) return
	const { state, version } = JSON.parse(raw)
	const options = useSmetaStore.persist.getOptions()
	if (version !== undefined && version !== 0 && version !== options.version) {
		throw new Error('Версия прежних смет не поддерживается.')
	}
	const data = version === options.version ? state : await options.migrate?.(state, 0)
	if (storageAccount !== account) throw new Error('Аккаунт изменился.')
	const projects = useSmetaStore.getState().projects
	useSmetaStore.setState({ projects: { ...data?.projects, ...projects } })
	localStorage.removeItem(legacyStorageKey)
}
