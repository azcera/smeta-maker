import { ChevronRight, CircleHelp, Folder, Plus } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { playTour } from '../../components/InteractiveTour'
import { useSmetaStore } from '../../store/smetaStore'

const dateFormat = new Intl.DateTimeFormat('ru-RU', { dateStyle: 'medium', timeStyle: 'short' })

export default function ProjectsPage() {
	const navigate = useNavigate()
	const { projects, createProject } = useSmetaStore()
	const [creating, setCreating] = useState(false)
	const [name, setName] = useState('')
	const sortedProjects = Object.values(projects).sort((a, b) => b.updatedAt - a.updatedAt)

	useEffect(() => {
		document.title = 'Создатель смет | Проекты'
	}, [])

	return (
		<main
			className='app-scroll no-scrollbar mx-auto w-full max-w-md flex-1 space-y-5 px-4'
			style={{
				paddingTop: 'calc(1.25rem + env(safe-area-inset-top, 0px))',
				paddingBottom: 'calc(1.5rem + env(safe-area-inset-bottom, 0px))'
			}}
		>
			<header className='flex items-center justify-between gap-4'>
				<h1 className='text-2xl font-bold'>Проекты</h1>
				<button
					type='button'
					onClick={() => playTour(navigate)}
					className='flex min-h-11 cursor-pointer items-center gap-2 rounded-xl px-3 text-sm font-medium hover:bg-slate-200 dark:hover:bg-neutral-800'
				>
					<CircleHelp size={18} aria-hidden='true' />
					Обучение
				</button>
			</header>

			{creating ? (
				<form
					className='space-y-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900'
					onSubmit={event => {
						event.preventDefault()
						if (name.trim()) navigate(`/projects/${createProject(name.trim())}`)
					}}
				>
					<label htmlFor='new-object-name' className='block text-sm font-medium'>Название объекта</label>
					<input
						id='new-object-name'
						autoFocus
						required
						value={name}
						onChange={event => setName(event.target.value)}
						placeholder='Например, квартира на Ленина'
						className='w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-neutral-700 dark:bg-neutral-800'
					/>
					<div className='flex gap-3'>
						<button
							type='submit'
							disabled={!name.trim()}
							className='min-h-11 flex-1 cursor-pointer rounded-xl bg-blue-600 px-4 font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50'
						>
							Создать
						</button>
						<button
							type='button'
							onClick={() => {
								setCreating(false)
								setName('')
							}}
							className='min-h-11 cursor-pointer rounded-xl bg-slate-100 px-4 font-medium hover:bg-slate-200 dark:bg-neutral-800 dark:hover:bg-neutral-700'
						>
							Отмена
						</button>
					</div>
				</form>
			) : (
				<button
					type='button'
					onClick={() => setCreating(true)}
					className='flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-blue-600 px-4 font-semibold text-white hover:bg-blue-700'
				>
					<Plus size={20} aria-hidden='true' />
					Новый проект
				</button>
			)}

			{sortedProjects.length ? (
				<ul className='space-y-3'>
					{sortedProjects.map(({ id, updatedAt, data }) => (
						<li key={id}>
							<Link
								to={`/projects/${id}`}
								className='flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 hover:bg-slate-50 dark:border-neutral-800 dark:bg-neutral-900 dark:hover:bg-neutral-800'
							>
								<Folder size={22} aria-hidden='true' className='shrink-0 text-blue-600 dark:text-blue-400' />
								<div className='min-w-0 flex-1'>
									<p className='wrap-break-word font-semibold'>{data.objectName.trim() || 'Без названия'}</p>
									<time dateTime={new Date(updatedAt).toISOString()} className='text-sm text-slate-600 dark:text-neutral-400'>
										{dateFormat.format(updatedAt)}
									</time>
								</div>
								<ChevronRight size={18} aria-hidden='true' className='shrink-0 text-slate-500 dark:text-neutral-400' />
							</Link>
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
