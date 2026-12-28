import { estimateTotal } from '../../utils/estimate'
import { ArrowRight, Download, Pencil, Plus, Settings2, Sparkles, SquarePlus } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import {
	Link,
	useLocation,
	useNavigate
} from 'react-router-dom'
import { useWorkspaceExport } from './hooks/useWorkspaceExport'
import { AiChatLink } from '../../components/AiChatLink'
import { MobileMenuButton } from '../../components/layout/MobileMenuButton'
import { useDesktopWorkspace } from '../../components/layout/workspaceMode'
import PlaceModal from '../../components/PlaceModal'
import { controlClass, primaryActionClass, secondaryActionClass } from '../../components/ui/buttonStyles'
import { useSmetaStore } from '../../store/smetaStore'
import type { Place } from '../../types'
import { useEscape } from '../../utils/hooks/useEscape'
import { ProjectNameDialog } from '../projects/ProjectNameDialog'
import { useProjectPath } from '../projects/useProjectPath'
import { BottomActionBar } from './components/BottomActionBar'
import { PlaceList } from './components/PlaceList'
import { useSmartScrollToBottom } from './hooks/useSmartScrollToBottom'

const draftPlaces: Place[] = []

export default function HomePage({ draft = false }: { draft?: boolean }) {
	const navigate = useNavigate()
	const location = useLocation()
	const desktop = useDesktopWorkspace()
	const { save, saving } = useWorkspaceExport()
	const projectPath = useProjectPath()
	const aiPath = draft ? '/ai' : `${projectPath}/settings/ai`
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
	}, !draft && !showTour)

	useEffect(() => {
		document.title = draft ? 'Сметовик | Новый проект' : 'Сметовик | Смета'
	}, [draft])

	const scrollContainerRef = useRef<HTMLDivElement>(null)
	useSmartScrollToBottom(scrollContainerRef)

	const workCount = places.reduce((count, place) => count + place.works.length, 0)
	useEffect(() => () => setIsReorder(false), [setIsReorder])
	useEffect(() => {
		if (desktop && isReorder && !showTour) setIsReorder(false)
	}, [desktop, isReorder, setIsReorder, showTour])

	const total = draft ? 0 : estimateTotal({ places, isTransportCost, transportCost, isTrashCost, trashCost })

	function createProjectAndAddPlace(name: string) {
		const id = createProject(name)
		setShowNameDialog(false)
		navigate(`/projects/${id}`, { state: { addFirstPlace: true } })
	}

	const empty = !places.length
	const addRoom = () => draft ? setShowNameDialog(true) : setShowAddPlace(true)

	const addButton = (
		<button id="addPlaceButton" onClick={addRoom} className={`${primaryActionClass} shrink-0 self-stretch sm:self-center`}>
			<Plus size={20} />Добавить помещение
		</button>
	)

	return (
		<div
			id='homePage'
			data-sorting={(!desktop && isReorder) || undefined}
			className={`workspace-page max-w-md lg:max-w-4xl xl:max-w-5xl mx-auto flex flex-col h-full overflow-hidden relative w-full ${
				isDark ? 'bg-neutral-950' : 'bg-white'
			}`}
			style={{ paddingTop: 'calc(0.75rem + env(safe-area-inset-top, 0px))' }}
		>
			<header className={`relative z-20 flex shrink-0 items-center gap-1 ${desktop ? 'px-4 py-3 lg:px-7' : 'px-3 pb-1'}`}>
				<MobileMenuButton onClick={() => setIsReorder(false)} />
				<h1 className={`min-w-0 flex-1 font-bold ${desktop ? 'text-2xl' : 'text-lg leading-6'}`}>
					{draft ? 'Новый проект' : (
						<button
							id='project-name-button'
							type='button'
							title='Переименовать проект'
							className={`${controlClass} flex max-w-full items-center gap-2 rounded-xl px-1 text-left hover:text-blue-700 dark:hover:text-blue-400`}
							onClick={() => setShowNameDialog(true)}
						>
							<span className='truncate'>{objectName.trim() || 'Смета'}</span>
							<Pencil size={16} aria-hidden='true' className='shrink-0' />
							<span className='sr-only'> — переименовать проект</span>
						</button>
					)}
				</h1>
				{desktop && !draft && !showTour && (
					<>
						{workCount > 0 && (
							<button aria-label="Экспорт" id="generate-estimate" className={secondaryActionClass} disabled={saving} onClick={() => save(projectPath)}>
								<Download size={18} />{saving ? 'Создание…' : 'Экспорт'}
							</button>
						)}
						<Link aria-label="Настройки проекта" id="settingsButton" className={secondaryActionClass} to={`${projectPath}/settings`}>
							<Settings2 size={18} />Настройки
						</Link>
					</>
				)}
				{!empty && !isReorder && (!desktop || showTour) && <AiChatLink to={aiPath} onClick={() => setIsReorder(false)} />}
				{desktop && !empty && addButton}
			</header>
			{!draft && <div id='reorder-tour-slot' className='tour-slot mx-4 empty:hidden' />}
			<div
				ref={scrollContainerRef}
				className={`app-scroll no-scrollbar flex min-h-0 w-full flex-1 flex-col items-center space-y-4 px-4 ${desktop || empty ? 'pb-6 lg:px-7' : 'mobile-estimate-list'}`}
			>
				{empty ? (
					<section className="project-start">
						<img src={`${import.meta.env.BASE_URL}room-plan.svg`} alt="" />
						<div>
							<h2>С чего начнём смету?</h2>
							<p>Выберите удобный способ для первого помещения.</p>
							<button className="start-choice ui-control" id="addPlaceButton" onClick={addRoom}>
								<SquarePlus /><span><b>Добавить помещение</b>Ввести размеры и выбрать работы</span><ArrowRight />
							</button>
							<Link className="start-choice ui-control" id="workspace-ai-link" to={aiPath}>
								<Sparkles /><span><b>Составить с ИИ</b>Описать ремонт своими словами</span><ArrowRight />
							</Link>
						</div>
					</section>
				) : (
					<>
						<PlaceList
							places={places}
							isDark={isDark}
							onRemovePlace={removePlace}
							onAddWorkClick={id => navigate(`${projectPath}/works/new?placeId=${id}`)}
						/>
						{!desktop && !isReorder && addButton}
					</>
				)}
			</div>

			{!empty && (desktop ? (
				<footer className='flex shrink-0 items-center justify-between gap-4 border-t border-slate-200 px-4 py-4 font-semibold lg:px-7 dark:border-neutral-800'>
					<span>Итого по проекту</span>
					<span className='text-xl tabular-nums'>{total.toLocaleString('ru-RU')} ₽</span>
				</footer>
			) : (
				<BottomActionBar
					scrollRef={scrollContainerRef}
					total={total}
					canEdit={!showTour && (workCount > 0 || isReorder)}
					editing={isReorder}
					onToggle={() => setIsReorder(!isReorder)}
				/>
			))}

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
