import { House, Pencil, Plus, Settings } from 'lucide-react'
import { useEffect, useRef, useState, type MouseEvent } from 'react'
import {
	Link,
	useLocation,
	useNavigate
} from 'react-router-dom'
import { AiChatLink } from '../../components/AiChatLink'
import { useDesktopWorkspace } from '../../components/layout/workspaceMode'
import PlaceModal from '../../components/PlaceModal'
import { useSmetaStore } from '../../store/smetaStore'
import type { Place } from '../../types'
import { useEscape } from '../../utils/hooks/useEscape'
import { ProjectNameDialog } from '../projects/ProjectNameDialog'
import { useProjectPath } from '../projects/useProjectPath'
import { BottomActionBar } from './components/BottomActionBar'
import { PlaceList } from './components/PlaceList'
import { useSmartScrollToBottom } from './hooks/useSmartScrollToBottom'
import { useWorkspaceExport } from './hooks/useWorkspaceExport'

const draftPlaces: Place[] = []

export default function HomePage({ draft = false }: { draft?: boolean }) {
	const navigate = useNavigate()
	const location = useLocation()
	const desktop = useDesktopWorkspace()
	const projectPath = useProjectPath()
	const { save, saving } = useWorkspaceExport()
	const {
		places: projectPlaces,
		objectName,
		transportCost,
		trashCost,
		isDark,
		removePlace,
		isTransportCost,
		isTrashCost,
		setIsReorder,
		isReorder,
		showTour,
		createProject,
		setObjectName
	} = useSmetaStore()

	const addFirstPlace = !draft && location.state?.addFirstPlace === true
	const [showAddPlace, setShowAddPlace] = useState(addFirstPlace)
	const [showNameDialog, setShowNameDialog] = useState(false)
	const places = draft ? draftPlaces : projectPlaces

	useEffect(() => {
		if (addFirstPlace) navigate('.', { replace: true, state: null })
	}, [addFirstPlace, navigate])

	useEscape(() => {
		if (isReorder) setIsReorder(false)
		else navigate('/')
	}, !draft)

	useEffect(() => {
		document.title = draft ? 'Сметовик | Новый проект' : 'Сметовик | Смета'
	}, [draft])

	const scrollContainerRef = useRef<HTMLDivElement>(null)
	const scrollTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
	const [isScrolling, setIsScrolling] = useState(false)

	useSmartScrollToBottom(scrollContainerRef)
	useEffect(() => () => clearTimeout(scrollTimer.current), [])

	function handleScroll() {
		if (desktop) return
		setIsScrolling(true)
		clearTimeout(scrollTimer.current)
		scrollTimer.current = setTimeout(() => setIsScrolling(false), 200)
	}

	function finishReordering(event: MouseEvent<HTMLDivElement>) {
		if (!isReorder || showTour || !(event.target instanceof Element)) return
		if (event.target.closest('button, a:not([data-work-link]), input, textarea, select, [role="dialog"]')) return
		setIsReorder(false)
	}

	const hasWorks = places.some(place => place.works.length)
	const total = draft ? 0 :
		places.reduce((sum, place) => {
			return sum + place.works.reduce((s, w) => s + w.quantity * w.price, 0)
		}, 0) +
		(isTransportCost ? transportCost : 0) +
		(isTrashCost ? trashCost : 0)

	function createProjectAndAddPlace(name: string) {
		const id = createProject(name)
		setShowNameDialog(false)
		navigate(`/projects/${id}`, { state: { addFirstPlace: true } })
	}

	const headerActionClass = 'grid size-12 shrink-0 place-items-center rounded-xl hover:bg-slate-200 dark:hover:bg-neutral-800'

	return (
		<div
			id='homePage'
			onClick={finishReordering}
			className={`workspace-page max-w-md lg:max-w-4xl xl:max-w-5xl mx-auto flex flex-col h-full overflow-hidden relative w-full ${
				isDark ? 'bg-neutral-950' : 'bg-slate-100'
			}`}
			style={{ paddingTop: 'calc(0.75rem + env(safe-area-inset-top, 0px))' }}
		>
			<header className={`relative z-20 flex shrink-0 items-center gap-1 ${desktop ? 'px-4 py-3 lg:px-7' : 'px-3 pb-1'}`}>
				{!desktop && (
					<Link to='/' aria-label='На главную' onClick={() => setIsReorder(false)} className={headerActionClass}>
						<House size={22} aria-hidden='true' />
					</Link>
				)}
				<h1 className={`min-w-0 flex-1 font-bold ${desktop ? 'text-2xl' : 'text-lg leading-6'}`}>
					{draft ? 'Новый проект' : (
						<button
							id='project-name-button'
							type='button'
							title='Переименовать проект'
							className='flex max-w-full items-center gap-2 rounded-xl px-1 text-left hover:text-blue-700 dark:hover:text-blue-400'
							onClick={() => setShowNameDialog(true)}
						>
							<span className='truncate'>{objectName.trim() || 'Смета'}</span>
							<Pencil size={16} aria-hidden='true' className='shrink-0' />
							<span className='sr-only'> — переименовать проект</span>
						</button>
					)}
				</h1>
				{!desktop && (
					<>
						<AiChatLink to={`${projectPath}/settings/ai`} onClick={() => setIsReorder(false)} />
						<Link id='settingsButton' to={`${projectPath}/settings`} aria-label='Настройки проекта' title='Настройки проекта' onClick={() => setIsReorder(false)} className={headerActionClass}>
							<Settings size={22} aria-hidden='true' />
						</Link>
					</>
				)}
			</header>
			<div
				ref={scrollContainerRef}
				onScroll={handleScroll}
				className={`app-scroll no-scrollbar flex min-h-0 w-full flex-1 flex-col items-center space-y-4 px-4 ${desktop ? 'pb-6 lg:px-7' : 'pb-[calc(7.5rem+max(env(safe-area-inset-bottom,0px),8px))]'}`}
			>
				<PlaceList
					places={places}
					isDark={isDark}
					onRemovePlace={removePlace}
					onAddWorkClick={id => navigate(`${projectPath}/works/new?placeId=${id}`)}
				/>
				<button
					id='addPlaceButton'
					type='button'
					aria-label='Добавить помещение'
					onClick={() => draft ? setShowNameDialog(true) : setShowAddPlace(true)}
					className='flex min-h-14 w-full shrink-0 items-center justify-center gap-2 rounded-2xl border border-dashed border-slate-300 bg-white px-4 font-semibold hover:bg-slate-50 dark:border-neutral-700 dark:bg-neutral-900 dark:hover:bg-neutral-800'
				>
					<Plus size={22} aria-hidden='true' />
					Помещение
				</button>
			</div>

			{desktop ? (
				<footer className='flex shrink-0 items-center justify-between gap-4 border-t border-slate-200 px-4 py-4 font-semibold lg:px-7 dark:border-neutral-800'>
					<span>Итого</span>
					<span className='tabular-nums'>{total.toLocaleString('ru-RU')} ₽</span>
				</footer>
			) : (
				<BottomActionBar total={total} showTotal={!isScrolling} hasWorks={hasWorks} saving={saving} onSaveClick={() => save(projectPath)} />
			)}

			<PlaceModal
				open={showAddPlace}
				onClose={() => setShowAddPlace(false)}
			/>

			{showNameDialog && (
				<ProjectNameDialog
					initialName={draft ? undefined : objectName}
					onClose={() => setShowNameDialog(false)}
					onSave={draft ? createProjectAndAddPlace : name => {
						setObjectName(name)
						setShowNameDialog(false)
						document.getElementById('project-name-button')?.focus()
					}}
				/>
			)}
		</div>
	)
}
