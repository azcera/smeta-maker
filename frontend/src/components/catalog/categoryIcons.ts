import { createLucideIcon } from 'lucide-react'

export const ConcreteMixer = createLucideIcon('concrete-mixer', [
	['path', { d: 'm3 7 4-4 3 3-4 4z', key: 'drum-opening' }],
	['path', { d: 'm10 6 4 1 4 4a3 3 0 0 1 0 4l-2 2a3 3 0 0 1-4 0l-4-4-2-3', key: 'drum' }],
	['path', { d: 'm11 16-3 4m9-4 3 4H8', key: 'stand' }],
	['circle', { cx: 6, cy: 20, r: 2, key: 'wheel' }]
])

export const Drywall = createLucideIcon('drywall', [
	['path', { d: 'M18 7h3v14H7v-4', key: 'back-sheet' }],
	['rect', { x: 3, y: 3, width: 15, height: 14, rx: 1, key: 'front-sheet' }],
	['path', { d: 'M7 7h.01M14 7h.01M7 13h.01M14 13h.01', key: 'screws' }]
])

export const LogCabin = createLucideIcon('log-cabin', [
	['path', { d: 'm2 10 10-7 10 7M4 9v12h16V9', key: 'cabin' }],
	['path', { d: 'M9 21v-7h6v7M4 12h16M4 16h5m6 0h5', key: 'logs-and-door' }]
])

export const Roof = createLucideIcon('roof', [
	['path', { d: 'M16 9V5h3v7', key: 'chimney' }],
	['path', { d: 'm2 15 10-10 10 10-2 2-8-8-8 8z', key: 'roofline' }]
])

export const ScreedFloat = createLucideIcon('screed-float', [
	['path', { d: 'M8 14v-3a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v3', key: 'handle' }],
	['path', { d: 'M2 14h20l-3 4H5z', key: 'blade' }]
])

export const FacadeScaffolding = createLucideIcon('facade-scaffolding', [
	['path', { d: 'm2 10 8-7 8 7M4 9v11h10m-7 0v-5h4v5', key: 'house' }],
	['path', { d: 'M14 10h8m-8 5h8m-8 5h8M14 10v11m8-11v11m-8-6 8 5', key: 'scaffolding' }]
])
