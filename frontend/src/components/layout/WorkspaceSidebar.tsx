import { projectDate, recentProjects } from '../../pages/projects/projectList'
import {
	ChevronDown, CircleHelp, Download, Folder, GripVertical, List, LogOut, Menu, Moon, PanelLeftClose, Plus, Settings,
	FileText, Sparkles, Sun, Upload, X, type LucideIcon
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
import Modal from '../Modal'
import { playTour } from '../playTour'
import { controlClass, iconActionClass, surfaceClass, quietToneClass } from '../ui/buttonStyles'

interface Props {
	docked: boolean
	mobile: boolean
	drawerOpen: boolean
	onDrawerChange: (open: boolean) => void
}

const railWidth = 68
const minExpandedWidth = 192
const maxWidthPercent = 25
const railAction = iconActionClass
const menuRow = `${controlClass} flex min-h-12 w-full min-w-0 items-center gap-2.5 rounded-xl px-3 py-1.5 text-left text-sm leading-tight font-semibold`
const activeAction = 'aria-[current=page]:bg-blue-100 aria-[current=page]:text-blue-950 dark:aria-[current=page]:bg-blue-950 dark:aria-[current=page]:text-blue-200'
const projectRow = `${controlClass} no-touch-selection flex min-h-12 min-w-0 items-center gap-2.5 rounded-xl py-2 text-sm font-semibold`

function menuIcon(Icon: LucideIcon, size = 20) {
	return <Icon size={size} className='shrink-0' aria-hidden='true' />
}

export function WorkspaceSidebar({ docked, mobile, drawerOpen, onDrawerChange }: Props) {
	const sidebarId = useId()
	const navigate = useNavigate()
	const location = useLocation()
	const routeProject = useMatch('/projects/:projectId/*')?.params.projectId
	const {
		projects, activeProjectId, objectName, createProject, openProject, isDark, places, showTour
	} = useSmetaStore()
	const { save, saving } = useWorkspaceExport()
	const fromProject = location.pathname.startsWith('/catalog/rates') && location.state?.projectId
	const candidate = routeProject ?? fromProject
	const projectId = typeof candidate === 'string' && (Object.hasOwn(projects, candidate) ||
		(candidate === trainingProjectId && showTour)) ? candidate : undefined
	const projectPath = projectId ? `/projects/${projectId}` : undefined
	const projectReady = Boolean(projectId && projectId === activeProjectId)
	const canExport = projectReady && places.some(place => place.works.length)
	const sortedProjects = recentProjects(projects)
	const slotRef = useRef<HTMLDivElement>(null)
	const toggleRef = useRef<HTMLButtonElement>(null)
	const createRef = useRef<HTMLButtonElement>(null)
	const [collapsed, setCollapsed] = useState(false)
	const [projectsExpanded, setProjectsExpanded] = useState(true)
	const [creating, setCreating] = useState(false)
	const [widthPercent, setWidthPercent] = useState(maxWidthPercent)
	const [legacyAvailable, setLegacyAvailable] = useState(hasLegacyEstimates)
	const [migrateOpen, setMigrateOpen] = useState(false)
	const [pending, setPending] = useState(false)
	const [error, setError] = useState('')
	const [resizing, setResizing] = useState(false)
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

	const toggleLabel = mobile ? 'Закрыть меню' : expanded ? 'Свернуть меню' : 'Развернуть меню'
	const themeLabel = isDark ? 'Включить светлую тему' : 'Включить тёмную тему'
	const menuAction = `${expanded ? `${menuRow} ${quietToneClass}` : railAction} ${activeAction}`
	const projectAction = expanded
		? `${controlClass} ${quietToneClass} flex min-h-11 items-center gap-1.5 rounded-lg px-1 text-[13px] font-medium [&_svg]:text-blue-600 dark:[&_svg]:text-blue-300`
		: menuAction
	const createAction = expanded
		? `${menuRow} ${surfaceClass}`
		: `${controlClass} ${surfaceClass} grid size-12 shrink-0 place-items-center rounded-xl`
	const appAction = expanded
		? `${controlClass} ${quietToneClass} flex min-h-12 min-w-0 flex-col items-center justify-center gap-1 rounded-xl text-[11px] font-medium @min-[19rem]:text-xs`
		: railAction
	const iconSize = expanded ? 18 : 20
	const dividerBorder = mobile ? 'border-slate-100 dark:border-neutral-800' : 'border-slate-200 dark:border-neutral-800'
	const appTools = (
		<div role='group' aria-label='Приложение' className={`mt-auto grid shrink-0 gap-1 ${dividerBorder} ${mobile ? 'grid-cols-3 border-t pt-2' : expanded ? 'workspace-tools grid-cols-3 border-t px-2 py-3' : 'workspace-tools px-2 pb-3'}`}>
			<button type='button' aria-label='Обучение' title='Обучение' className={appAction} onClick={() => playTour(navigate)}>
				{menuIcon(CircleHelp, iconSize)}
				{expanded && 'Обучение'}
			</button>
			<button type='button' aria-label={themeLabel} title={themeLabel} className={appAction} onClick={() => changeTheme(!isDark)}>
				{menuIcon(isDark ? Sun : Moon, iconSize)}
				{expanded && 'Тема'}
			</button>
			{!mobile && !expanded && <div className={`-mx-2 my-2 border-t ${dividerBorder}`} />}
			<button type='button' aria-label='Выход' title='Выход' disabled={pending} className={appAction} onClick={() => {
				if (drawerOpen) closeDrawer()
				void run(signOut)
			}}>
				{menuIcon(LogOut, iconSize)}
				{expanded && 'Выход'}
			</button>
		</div>
	)

	const projectActions = projectPath && (mobile || location.pathname !== projectPath) && (
		<div role='group' aria-label='Действия с проектом' className={`project-tools flex flex-wrap gap-0.5 ${expanded ? 'border-t border-slate-200 pt-1 dark:border-[#343a43]' : ''}`}>
			<button id='settingsButton' type='button' onClick={() => navigate(`${projectPath}/settings`)}
				aria-current={location.pathname === `${projectPath}/settings` ? 'page' : undefined}
				aria-label='Настройки проекта' title='Настройки проекта' className={`${projectAction} no-touch-selection`}>
				{menuIcon(Settings, expanded ? 16 : iconSize)}
				{expanded && 'Настройки'}
			</button>
			<button
				id='generate-estimate'
				type='button'
				disabled={!canExport || saving}
				aria-label={saving ? 'Создание…' : 'Экспорт'}
				title='Экспорт'
				className={projectAction}
				onClick={() => {
					if (drawerOpen && !showTour) closeDrawer()
					save(projectPath)
				}}
			>
				{menuIcon(Download, expanded ? 16 : iconSize)}
				{expanded && (saving ? 'Создание…' : 'Экспорт')}
			</button>
		</div>
	)

	function renderProject(id: string, name: string, updatedAt?: number) {
		const current = id === projectId
		return (
			<li key={id} inert={!current && !showProjects} className={current ? 'rounded-xl border border-slate-300 bg-white px-2 py-1 dark:border-[#333c49] dark:bg-[#1a1e24]' : 'project-list-row'}>
				<div className='min-w-0'>
					<ProjectLink projectId={id} name={name} title={name} className={`${projectRow} ${current ? 'px-1' : `px-3 ${quietToneClass}`}`}>
						<FileText size={17} className={`shrink-0 ${current ? 'text-blue-600 dark:text-blue-300' : 'text-slate-500 dark:text-neutral-400'}`} />
						<span className="min-w-0 flex-1">
							<span className="block truncate text-slate-900 dark:text-neutral-200">{name.trim() || 'Без названия'}</span>
							{updatedAt !== undefined && (
								<time dateTime={new Date(updatedAt).toISOString()} className='mt-0.5 block truncate text-[11px] font-medium text-slate-600 dark:text-neutral-400'>
									{projectDate.format(updatedAt)}
								</time>
							)}
						</span>
					</ProjectLink>
				</div>
				{current && projectActions}
			</li>
		)
	}

	const projectList = (
		<section aria-label='Проекты' className={expanded ? `flex min-h-40 flex-1 flex-col border-t pt-2 ${dividerBorder}` : 'shrink-0'}>
			<button type='button' id='workspace-projects' className={`${menuAction} shrink-0`} aria-label='Проекты' aria-controls={`${sidebarId}-projects`} aria-expanded={showProjects} disabled={!expanded} title='Проекты' onClick={() => setProjectsExpanded(value => !value)}>
				{menuIcon(Folder, iconSize)}{expanded && <span className='flex-1'>Проекты</span>}
				{expanded && <ChevronDown size={16} aria-hidden='true' className={`shrink-0 motion-safe:transition-transform ${showProjects ? '' : '-rotate-90'}`} />}
			</button>
			<div id={`${sidebarId}-projects`} hidden={!expanded} className={`app-scroll px-1 ${dividerBorder}`}>
				{(legacyAvailable || (!sortedProjects.length && !projectId)) && (
					<div className='project-list-row' inert={!showProjects}>
						<div>
							{legacyAvailable ? (
								<button type='button' title='Перенести прежние сметы' className={menuAction} onClick={() => setMigrateOpen(true)}>
									{menuIcon(Upload, iconSize)}<span>Перенести прежние сметы</span>
								</button>
							) : <p className='px-2 py-2 text-sm text-slate-600 dark:text-neutral-400'>Пока нет проектов</p>}
						</div>
					</div>
				)}
				{expanded && (
					<ul>
						{projectId === trainingProjectId && renderProject(trainingProjectId, (projectReady && objectName.trim()) || 'Учебный объект')}
						{sortedProjects.map(project =>
							renderProject(project.id, project.data.objectName, project.updatedAt)
						)}
					</ul>
				)}
			</div>
		</section>
	)

	return (
		<>
			{!docked && (
				<div
					data-menu-backdrop=''
					className={`absolute inset-0 z-30 bg-slate-950/45 motion-safe:transition-opacity motion-safe:duration-180 dark:bg-black/60 ${drawerOpen ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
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
					data-open={mobile ? drawerOpen : undefined}
					inert={mobile && !drawerOpen}
					aria-label='Меню Сметовика'
					role={drawerOpen ? 'dialog' : undefined}
					aria-modal={drawerOpen || undefined}
					className={`workspace-menu @container flex h-full flex-col overflow-hidden border-r border-slate-200 bg-white dark:border-neutral-800 ${mobile ? 'dark:bg-neutral-950' : 'dark:bg-neutral-900'} ${
						mobile ? 'mobile-drawer absolute inset-y-0 left-0 z-40 w-[min(22rem,90%)] touch-pan-y rounded-r-3xl shadow-2xl'
							: docked ? 'relative w-full'
								: `absolute inset-y-0 left-0 z-40 motion-safe:transition-[width,box-shadow] motion-safe:duration-180 motion-safe:ease-out ${drawerOpen ? 'w-[min(20rem,80%)] shadow-2xl' : 'w-[68px]'}`
					}`}
				>
					<header
						className={`shrink-0 ${mobile ? 'px-4 py-2' : 'app-header border-b border-slate-200 px-2 dark:border-neutral-800'}`}
						style={mobile ? { paddingTop: 'calc(1rem + env(safe-area-inset-top, 0px))' } : undefined}
					>
						<div className='flex items-center gap-1'>
							{expanded && (
								<div className='flex min-w-0 flex-1 items-center gap-2'>
									<img src={`${import.meta.env.BASE_URL}favicon.svg`} alt='' width={34} height={34} className='shrink-0 rounded-lg bg-orange-50 dark:bg-orange-950/60' />
									<span className='truncate text-base font-semibold @min-[16rem]:text-xl'>Сметовик</span>
								</div>
							)}
							<button
								ref={toggleRef}
								id='workspace-menu-toggle'
								type='button'
								aria-controls={`${sidebarId}-nav`}
								aria-expanded={expanded}
								aria-label={toggleLabel}
								title={toggleLabel}
								onClick={toggleMenu}
								className={`${railAction} text-slate-600 dark:text-neutral-300`}
							>
								{menuIcon(expanded ? (docked ? PanelLeftClose : X) : Menu)}
							</button>
						</div>
					</header>
					{mobile && <div id='menu-tour-slot' className='tour-slot mx-4 mt-2 empty:hidden' />}

					<nav
						id={`${sidebarId}-nav`}
						aria-label='Навигация и действия'
						className={`app-scroll flex min-h-0 flex-1 flex-col gap-3 ${mobile ? 'px-4 pt-1.5' : 'px-2 py-3'}`}
						style={mobile ? { paddingBottom: 'calc(0.75rem + var(--app-safe-bottom))' } : undefined}
					>
						<section aria-label='Инструменты' className='grid shrink-0 gap-1.5'>
							<button ref={createRef} type='button' aria-label='Новый проект' title='Новый проект' className={`create-project ${createAction}`} onClick={() => setCreating(true)}>
								{menuIcon(Plus, iconSize)}{expanded && 'Новый проект'}
							</button>
							<NavLink to='/catalog/rates' state={projectId ? { projectId } : null} aria-label='Расценки' title='Расценки' className={menuAction}>
								{menuIcon(List, iconSize)}{expanded && 'Расценки'}
							</NavLink>
							<NavLink to={projectPath ? `${projectPath}/settings/ai` : '/ai'} aria-label="ИИ-помощник" title="ИИ-помощник" className={menuAction}>
								{menuIcon(Sparkles, iconSize)}{expanded && 'ИИ-помощник'}
							</NavLink>
						</section>

						{projectList}
						{!expanded && projectActions}
						{mobile && appTools}
					</nav>
					{!mobile && appTools}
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
		</>
	)
}
