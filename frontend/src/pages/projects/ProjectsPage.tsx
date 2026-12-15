import { ChevronRight, Folder, List, Plus } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AiChatLink } from '../../components/AiChatLink'
import { MobileMenuButton } from '../../components/layout/MobileMenuButton'
import { controlClass, fieldClass, primaryActionClass, secondaryActionClass, surfaceClass, surfaceHoverClass } from '../../components/ui/buttonStyles'
import { useSmetaStore } from '../../store/smetaStore'
import { useEscape } from '../../utils/hooks/useEscape'
import { ProjectLink } from './ProjectLink'

const dateFormat = new Intl.DateTimeFormat('ru-RU', { dateStyle: 'medium', timeStyle: 'short' })

export default function ProjectsPage() {
	const navigate = useNavigate()
	const { projects, createProject } = useSmetaStore()
	const [creating, setCreating] = useState(false)
	const [name, setName] = useState('')
	const sortedProjects = Object.values(projects).sort((a, b) => b.updatedAt - a.updatedAt)
	useEscape(() => {
		setCreating(false)
		setName('')
	}, creating)

	useEffect(() => {
		document.title = 'Сметовик | Проекты'
	}, [])

	return (
		<main
			id='workspace-projects'
			className='app-scroll no-scrollbar mx-auto w-full max-w-md flex-1 space-y-5 px-4 lg:max-w-3xl'
			style={{
				paddingTop: 'calc(0.75rem + env(safe-area-inset-top, 0px))',
				paddingBottom: 'calc(1.5rem + env(safe-area-inset-bottom, 0px))'
			}}
		>
			<header className='flex items-center gap-1'>
				<MobileMenuButton />
				<h1 className='min-w-0 flex-1 truncate text-lg font-bold'>Сметовик</h1>
				<AiChatLink to='/ai' />
			</header>

			<Link
				to='/catalog/rates'
				className={`${secondaryActionClass} w-full`}
			>
				<List size={20} aria-hidden='true' />
				Расценки
			</Link>

			{creating ? (
				<form
					className={`${surfaceClass} enter-options space-y-3 rounded-2xl p-4`}
					onSubmit={event => {
						event.preventDefault()
						if (name.trim()) navigate(`/projects/${createProject(name.trim())}`)
					}}
				>
					<label htmlFor='new-object-name' className='block text-sm font-medium'>Название проекта</label>
					<input
						id='new-object-name'
						maxLength={200}
						autoFocus
						required
						value={name}
						onChange={event => setName(event.target.value)}
						placeholder='Например, квартира на Ленина'
						className={fieldClass}
					/>
					<div className='flex gap-3'>
						<button
							type='submit'
							disabled={!name.trim()}
							className={`${primaryActionClass} flex-1`}
						>
							Создать
						</button>
						<button
							type='button'
							onClick={() => {
								setCreating(false)
								setName('')
							}}
							className={secondaryActionClass}
						>
							Отмена
						</button>
					</div>
				</form>
			) : (
				<button
					type='button'
					onClick={() => setCreating(true)}
					className={`${primaryActionClass} w-full`}
				>
					<Plus size={20} aria-hidden='true' />
					Новый проект
				</button>
			)}

			{sortedProjects.length ? (
				<ul className='space-y-3'>
					{sortedProjects.map(({ id, updatedAt, data }) => (
						<li key={id}>
							<ProjectLink
								projectId={id}
								name={data.objectName}
								onClick={event => {
									const pointerClick = 'pointerType' in event.nativeEvent ? Boolean(event.nativeEvent.pointerType) : event.detail > 0
									const selection = window.getSelection()
									if (pointerClick && selection && !selection.isCollapsed && selection.containsNode(event.currentTarget, true)) {
										event.preventDefault()
									}
								}}
								className={`${controlClass} ${surfaceClass} ${surfaceHoverClass} no-touch-selection flex items-center gap-3 rounded-xl p-4`}
							>
								<Folder size={22} aria-hidden='true' className='shrink-0 text-blue-600 dark:text-blue-400' />
								<div className='min-w-0 flex-1'>
									<p className='wrap-break-word font-semibold'>
										{data.objectName.trim() ? <span className='select-text'>{data.objectName.trim()}</span> : 'Без названия'}
									</p>
									<time dateTime={new Date(updatedAt).toISOString()} className='text-sm text-slate-600 dark:text-neutral-400'>
										{dateFormat.format(updatedAt)}
									</time>
								</div>
								<ChevronRight size={18} aria-hidden='true' className='shrink-0 text-slate-500 dark:text-neutral-400' />
							</ProjectLink>
						</li>
					))}
				</ul>
			) : (
				<p className='rounded-2xl border border-dashed border-slate-300 p-5 text-center text-sm text-slate-600 dark:border-neutral-700 dark:text-neutral-400'>
					Здесь будут ваши сметы. Они сохраняются автоматически в этом браузере.
				</p>
			)}
		</main>
	)
}
