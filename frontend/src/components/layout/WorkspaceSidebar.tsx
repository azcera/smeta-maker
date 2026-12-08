import {
	ChevronDown, CircleHelp, FileSpreadsheet, Folder, GripVertical, List, LogOut, Menu, Moon, PanelLeftClose, Plus, Settings,
	Sparkles, Sun, Trash2, Upload, X, type LucideIcon
} from 'lucide-react'
import { useId, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { NavLink, useLocation, useMatch, useNavigate } from 'react-router-dom'
import { signOut } from '../../api/authApi'
import { useWorkspaceExport } from '../../pages/home/hooks/useWorkspaceExport'
import { ProjectLink } from '../../pages/projects/ProjectLink'
import { ProjectNameDialog } from '../../pages/projects/ProjectNameDialog'
import { hasLegacyEstimates, moveLegacyEstimates, trainingProjectId, useSmetaStore } from '../../store/smetaStore'
import { useEscape } from '../../utils/hooks/useEscape'
import { changeTheme } from '../changeTheme'
import ClearEstimateModal from '../ClearEstimateModal'
import Modal from '../Modal'
import { playTour } from '../playTour'

interface Props {
	docked: boolean
	mobile: boolean
	drawerOpen: boolean
	onDrawerChange: (open: boolean) => void
}

const railWidth = 68
const minExpandedWidth = 192
const maxWidthPercent = 25
const projectDate = new Intl.DateTimeFormat('ru-RU', { dateStyle: 'medium', timeStyle: 'short' })
const sidebarItem = 'flex h-12 w-full min-w-0 items-center gap-3 overflow-hidden rounded-xl pl-[17px] pr-2 text-left text-sm font-medium focus-visible:outline-blue-500 disabled:opacity-40'
const sidebarLink = `${sidebarItem} hover:bg-slate-200 aria-[current=page]:bg-blue-100 aria-[current=page]:text-blue-950 dark:hover:bg-neutral-800 dark:aria-[current=page]:bg-blue-950 dark:aria-[current=page]:text-blue-100`
const headerAction = 'grid size-9 shrink-0 place-items-center rounded-lg hover:bg-slate-200 focus-visible:outline-blue-500 disabled:opacity-40 dark:hover:bg-neutral-800'

function menuIcon(Icon: LucideIcon) {
	return <Icon size={20} className='shrink-0' aria-hidden='true' />
}

export function WorkspaceSidebar({ docked, mobile, drawerOpen, onDrawerChange }: Props) {
	const sidebarId = useId()
	const navigate = useNavigate()
	const location = useLocation()
	const routeProject = useMatch('/projects/:projectId/*')?.params.projectId
	const {
		projects, activeProjectId, objectName, createProject, openProject, isDark, places, importedTable, isTransportCost, isTrashCost, showTour
	} = useSmetaStore()
	const { save, saving } = useWorkspaceExport()
	const fromProject = location.pathname.startsWith('/catalog/rates') && location.state?.projectId
	const candidate = routeProject ?? fromProject
	const projectId = typeof candidate === 'string' && (Object.hasOwn(projects, candidate) ||
		(candidate === trainingProjectId && showTour)) ? candidate : undefined
	const projectPath = projectId ? `/projects/${projectId}` : undefined
	const projectReady = Boolean(projectId && projectId === activeProjectId)
	const projectName = projectId
		? (projectReady ? objectName : projects[projectId]?.data.objectName)?.trim() || (projectId === trainingProjectId ? 'Учебный объект' : 'Без названия')
		: undefined
	const canExport = projectReady && places.some(place => place.works.length)
	const canClear = projectReady && Boolean(places.length || importedTable || isTransportCost || isTrashCost)
	const sortedProjects = Object.values(projects).sort((a, b) => b.updatedAt - a.updatedAt)
	const slotRef = useRef<HTMLDivElement>(null)
	const toggleRef = useRef<HTMLButtonElement>(null)
	const createRef = useRef<HTMLButtonElement>(null)
	const clearRef = useRef<HTMLButtonElement>(null)
	const [collapsed, setCollapsed] = useState(false)
	const [projectsExpanded, setProjectsExpanded] = useState(true)
	const [creating, setCreating] = useState(false)
	const [widthPercent, setWidthPercent] = useState(maxWidthPercent)
	const [legacyAvailable, setLegacyAvailable] = useState(hasLegacyEstimates)
	const [migrateOpen, setMigrateOpen] = useState(false)
	const [pending, setPending] = useState(false)
	const [error, setError] = useState('')
	const [resizing, setResizing] = useState(false)
	const [clearingProject, setClearingProject] = useState<string>()
	const expanded = docked ? !collapsed : drawerOpen
	const showProjects = expanded && projectsExpanded

	useLayoutEffect(() => {
		if (!routeProject && projectId) openProject(projectId)
	}, [openProject, projectId, routeProject])

	useLayoutEffect(() => {
		if (mobile && drawerOpen) toggleRef.current?.focus({ preventScroll: true })
	}, [mobile, drawerOpen])

	function closeDrawer() {
		if (!mobile) toggleRef.current?.focus()
		onDrawerChange(false)
	}

	async function run(action: () => Promise<void>) {
		setPending(true)
		setError('')
		try {
			await action()
		} catch (cause) {
			setError(cause instanceof Error ? cause.message : 'Не удалось выполнить действие.')
		} finally {
			setPending(false)
		}
	}

	function closeClear() {
		setClearingProject(undefined)
		clearRef.current?.focus()
	}

	useEscape(closeDrawer, drawerOpen, 'control')

	function toggleMenu() {
		if (docked) setCollapsed(value => !value)
		else if (drawerOpen) closeDrawer()
		else {
			toggleRef.current?.focus()
			onDrawerChange(true)
		}
	}

	function resizeSidebar(percent: number, containerWidth: number) {
		const next = Math.min(maxWidthPercent, percent)
		if (next * containerWidth / 100 < minExpandedWidth) {
			setCollapsed(true)
		} else {
			setWidthPercent(next)
			setCollapsed(false)
		}
	}

	const labelClass = `min-w-0 truncate whitespace-nowrap motion-safe:transition-opacity motion-safe:duration-150 ${expanded ? 'opacity-100' : 'opacity-0'}`
	const itemClass = sidebarLink
	const toggleLabel = mobile ? 'Закрыть меню' : expanded ? 'Свернуть меню' : 'Развернуть меню'
	const themeLabel = isDark ? 'Включить светлую тему' : 'Включить тёмную тему'
	const appAction = mobile ? `${headerAction} min-h-14 w-full content-center gap-1 text-xs` : headerAction

	return (
		<>
			{!docked && (
				<div
					className={`absolute inset-0 z-30 motion-safe:transition-opacity motion-safe:duration-180 ${mobile ? 'bg-slate-950/30 backdrop-blur-sm dark:bg-black/40' : 'bg-slate-950/45 backdrop-blur-xs dark:bg-black/60'} ${drawerOpen ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
					aria-hidden='true'
					onClick={closeDrawer}
				/>
			)}
			<div
				ref={slotRef}
				className={`${docked ? 'relative z-10' : ''} h-full shrink-0 ${resizing ? '' : 'motion-safe:transition-[width] motion-safe:duration-180 motion-safe:ease-out'}`}
				style={{ width: mobile ? 0 : docked && expanded ? `clamp(${minExpandedWidth}px, ${widthPercent}%, 25%)` : railWidth }}
			>
				<aside
					id={mobile ? 'mobile-workspace-menu' : sidebarId}
					hidden={mobile && !drawerOpen}
					aria-label='Меню Сметовика'
					role={drawerOpen ? 'dialog' : undefined}
					aria-modal={drawerOpen || undefined}
					className={`flex h-full flex-col overflow-hidden border-r border-slate-200 bg-white dark:border-neutral-800 dark:bg-neutral-900 ${
						docked ? 'relative w-full' : mobile
							? 'absolute inset-y-0 left-0 z-40 w-[min(20rem,85%)] shadow-2xl'
							: `absolute inset-y-0 left-0 z-40 motion-safe:transition-[width,box-shadow] motion-safe:duration-180 motion-safe:ease-out ${drawerOpen ? 'w-[min(20rem,80%)] shadow-2xl' : 'w-[68px]'}`
					}`}
				>
					<header
						className='@container shrink-0 border-b border-slate-200 px-2 py-2 dark:border-neutral-800'
						style={mobile ? { paddingTop: 'calc(0.5rem + env(safe-area-inset-top, 0px))' } : undefined}
					>
						<div className='flex flex-wrap items-center gap-x-1'>
							<button
								ref={toggleRef}
								type='button'
								aria-controls={`${sidebarId}-nav`}
								aria-expanded={expanded}
								aria-label={toggleLabel}
								title={toggleLabel}
								onClick={toggleMenu}
								className='grid size-12 shrink-0 place-items-center rounded-xl hover:bg-slate-200 dark:hover:bg-neutral-800'
							>
								{menuIcon(expanded ? (docked ? PanelLeftClose : X) : Menu)}
							</button>
							{expanded && <span className='min-w-0 flex-1 truncate text-lg font-bold'>Сметовик</span>}
							<div role='group' aria-label='Приложение' className={`gap-1 ${
								mobile ? 'grid w-full grid-cols-3' : `flex items-center justify-center ${expanded ? 'w-full @min-[17rem]:w-auto' : 'w-full flex-col'}`
							}`}>
								<button type='button' aria-label='Обучение' title='Обучение' className={appAction} onClick={() => playTour(navigate)}>
									{menuIcon(CircleHelp)}
									{mobile && 'Обучение'}
								</button>
								<button type='button' aria-label={themeLabel} title={themeLabel} className={appAction} onClick={() => changeTheme(!isDark)}>
									{menuIcon(isDark ? Sun : Moon)}
									{mobile && 'Тема'}
								</button>
								<button type='button' aria-label='Выход' title='Выход' disabled={pending} className={appAction} onClick={() => {
									if (drawerOpen) closeDrawer()
									void run(signOut)
								}}>
									{menuIcon(LogOut)}
									{mobile && 'Выход'}
								</button>
							</div>
						</div>
					</header>

					<nav
						id={`${sidebarId}-nav`}
						aria-label='Навигация и действия'
						className='app-scroll no-scrollbar flex min-h-0 flex-1 flex-col gap-3 px-1.5 py-3'
						style={mobile ? { paddingBottom: 'calc(0.75rem + env(safe-area-inset-bottom, 0px))' } : undefined}
					>
						<section aria-label='Смета и инструменты' className='shrink-0 space-y-1'>
							<button ref={createRef} type='button' title='Новый проект' className={itemClass} onClick={() => setCreating(true)}>
								{menuIcon(Plus)}<span className={labelClass}>Новый проект</span>
							</button>
							{projectPath && (
								<NavLink to={projectPath} end title='Смета' className={itemClass}>
									{menuIcon(FileSpreadsheet)}<span className={labelClass}>Смета</span>
								</NavLink>
							)}
							<NavLink to='/catalog/rates' state={projectId ? { projectId } : null} title='Расценки' className={itemClass}>
								{menuIcon(List)}<span className={labelClass}>Расценки</span>
							</NavLink>
							<NavLink id={mobile ? undefined : 'workspace-ai-link'} to={projectPath ? `${projectPath}/settings/ai` : '/ai'} end title='Чат с нейросетью' className={itemClass}>
								{menuIcon(Sparkles)}<span className={labelClass}>Чат с нейросетью</span>
							</NavLink>
						</section>

						<section aria-label='Действия с проектом' className={`shrink-0 border-y border-slate-200 py-2 dark:border-neutral-800 ${mobile ? 'grid grid-cols-3 gap-1' : 'space-y-1'}`}>
							{expanded && projectName && (
								<h2 title={projectName} className='col-span-3 truncate px-3 py-1 text-sm font-semibold'>{projectName}</h2>
							)}
							{projectPath ? (
								<NavLink id='settingsButton' to={`${projectPath}/settings`} end aria-label='Настройки проекта' title='Настройки проекта' className={mobile ? appAction : itemClass}>
									{menuIcon(Settings)}<span className={labelClass}>{mobile ? 'Настройки' : 'Настройки проекта'}</span>
								</NavLink>
							) : (
								<button type='button' disabled aria-label='Настройки проекта' title='Настройки проекта' className={mobile ? appAction : itemClass}>
									{menuIcon(Settings)}<span className={labelClass}>{mobile ? 'Настройки' : 'Настройки проекта'}</span>
								</button>
							)}
							<button
								id='generate-estimate'
								type='button'
								disabled={!canExport || saving}
								aria-label={saving ? 'Создание…' : 'Сформировать смету'}
								title='Сформировать смету'
								className={mobile ? appAction : `${sidebarItem} bg-blue-600 text-white transition-colors enabled:hover:bg-blue-700`}
								onClick={() => {
									if (!projectPath) return
									if (drawerOpen) closeDrawer()
									save(projectPath)
								}}
							>
								{menuIcon(FileSpreadsheet)}<span className={`${labelClass} ${mobile ? 'max-[319px]:text-[11px]' : ''}`}>{saving ? 'Создание…' : mobile ? 'Сформировать' : 'Сформировать смету'}</span>
							</button>
							<button
								ref={clearRef}
								type='button'
								disabled={!canClear}
								aria-label='Очистить смету'
								title='Очистить смету'
								className={`${mobile ? appAction : itemClass} text-red-700 dark:text-red-400`}
								onClick={() => {
									if (drawerOpen) closeDrawer()
									setClearingProject(projectId)
								}}
							>
								{menuIcon(Trash2)}<span className={labelClass}>{mobile ? 'Очистить' : 'Очистить смету'}</span>
							</button>
						</section>

						<section aria-label='Проекты' className={`flex flex-1 flex-col ${showProjects && (sortedProjects.length || legacyAvailable) ? 'min-h-40' : 'min-h-12'}`}>
							<button type='button' id='workspace-projects' className={`${itemClass} shrink-0`} aria-controls={`${sidebarId}-projects`} aria-expanded={showProjects} disabled={!expanded} title='Проекты' onClick={() => setProjectsExpanded(value => !value)}>
								{menuIcon(Folder)}<span className={`${labelClass} flex-1`}>Проекты</span>
								{expanded && <ChevronDown size={16} aria-hidden='true' className={`shrink-0 motion-safe:transition-transform ${showProjects ? '' : '-rotate-90'}`} />}
							</button>
							<div id={`${sidebarId}-projects`} hidden={!showProjects} className='app-scroll no-scrollbar flex-1 space-y-1'>
								{legacyAvailable && (
									<button type='button' title='Перенести прежние сметы' className={itemClass} onClick={() => setMigrateOpen(true)}>
										{menuIcon(Upload)}<span className={labelClass}>Перенести прежние сметы</span>
									</button>
								)}
								<ul className='space-y-1'>
									{sortedProjects.map(project => (
										<li key={project.id}>
											<ProjectLink projectId={project.id} name={project.data.objectName} title={project.data.objectName} className={`${itemClass} no-touch-selection`}>
												{menuIcon(Folder)}
												<span className='min-w-0'>
													<span className='block truncate'>{project.data.objectName.trim() || 'Без названия'}</span>
													<time dateTime={new Date(project.updatedAt).toISOString()} className='block truncate text-xs text-slate-600 dark:text-neutral-400'>
														{projectDate.format(project.updatedAt)}
													</time>
												</span>
											</ProjectLink>
										</li>
									))}
								</ul>
							</div>
						</section>
					</nav>
				</aside>

				{docked && (
					<div
						role='separator'
						tabIndex={0}
						aria-label='Ширина бокового меню'
						aria-orientation='vertical'
						aria-valuemin={0}
						aria-valuemax={maxWidthPercent}
						aria-valuenow={expanded ? Math.round(widthPercent) : 0}
						aria-valuetext={expanded ? `${Math.round(widthPercent)}%` : 'Только иконки'}
						title='Потяните, чтобы изменить ширину меню'
						className='absolute inset-y-0 -right-1 z-10 w-2 cursor-col-resize touch-none outline-none hover:bg-blue-500/60 focus-visible:bg-blue-500'
						onPointerDown={event => {
							if (event.button !== 0 || !event.isPrimary) return
							event.preventDefault()
							setResizing(true)
							event.currentTarget.focus()
							event.currentTarget.setPointerCapture(event.pointerId)
						}}
						onLostPointerCapture={() => setResizing(false)}
						onPointerMove={event => {
							if (!event.currentTarget.hasPointerCapture(event.pointerId)) return
							const bounds = slotRef.current?.parentElement?.getBoundingClientRect()
							if (bounds) resizeSidebar((event.clientX - bounds.left) * 100 / bounds.width, bounds.width)
						}}
						onKeyDown={event => {
							const width = slotRef.current?.parentElement?.clientWidth
							if (!width || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
							event.preventDefault()
							if (event.key === 'Home') setCollapsed(true)
							else if (event.key === 'End') resizeSidebar(maxWidthPercent, width)
							else if (!expanded && event.key === 'ArrowRight') resizeSidebar(Math.ceil(minExpandedWidth * 100 / width), width)
							else if (expanded) resizeSidebar(widthPercent + (event.key === 'ArrowRight' ? 1 : -1), width)
						}}
					>
						<GripVertical
							size={14}
							aria-hidden='true'
							className='pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded bg-white text-slate-500 dark:bg-neutral-900 dark:text-neutral-400'
						/>
					</div>
				)}
			</div>
			{creating && createPortal(
				<ProjectNameDialog
					onClose={() => {
						setCreating(false)
						createRef.current?.focus()
					}}
					onSave={name => {
						const id = createProject(name)
						setCreating(false)
						navigate(`/projects/${id}`)
					}}
				/>,
				document.body
			)}
			{migrateOpen && createPortal(
				<Modal
					isOpen
					title='Перенести прежние сметы?'
					description='Перенесите сметы, только если они принадлежат вам. Они будут доступны в этом аккаунте в данном браузере.'
					onClose={() => setMigrateOpen(false)}
					buttons={{
						grey: { title: 'Отмена', onClick: () => setMigrateOpen(false) },
						blue: { title: 'Перенести', disabled: pending, onClick: () => void run(async () => {
							await moveLegacyEstimates()
							setLegacyAvailable(false)
							setMigrateOpen(false)
						}) }
					}}
				/>,
				document.body
			)}
			{error && createPortal(
				<Modal isOpen title='Ошибка' description={error} onClose={() => setError('')} buttons={{ blue: { title: 'Ок', onClick: () => setError('') } }} />,
				document.body
			)}
			{projectId && clearingProject === projectId && projectReady && createPortal(
				<ClearEstimateModal isOpen onClose={closeClear} />,
				document.body
			)}
		</>
	)
}
