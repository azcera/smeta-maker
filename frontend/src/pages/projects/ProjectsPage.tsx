import { ChevronRight, CircleHelp, Folder, List, LogOut, Plus } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { signOut } from '../../api/authApi'
import { AiChatLink } from '../../components/AiChatLink'
import { ThemeToggle } from '../../components/ThemeToggle'
import { playTour } from '../../components/playTour'
import { hasLegacyEstimates, moveLegacyEstimates, useSmetaStore } from '../../store/smetaStore'
import { useEscape } from '../../utils/hooks/useEscape'
import { ProjectLink } from './ProjectLink'

const dateFormat = new Intl.DateTimeFormat('ru-RU', { dateStyle: 'medium', timeStyle: 'short' })

export default function ProjectsPage() {
	const navigate = useNavigate()
	const { projects, createProject } = useSmetaStore()
	const [creating, setCreating] = useState(false)
	const [name, setName] = useState('')
	const [legacyAvailable, setLegacyAvailable] = useState(hasLegacyEstimates)
	const [confirmLegacy, setConfirmLegacy] = useState(false)
	const [pending, setPending] = useState(false)
	const [error, setError] = useState('')
	const sortedProjects = Object.values(projects).sort((a, b) => b.updatedAt - a.updatedAt)
	useEscape(() => {
		if (creating) {
			setCreating(false)
			setName('')
		} else setConfirmLegacy(false)
	}, !pending && (creating || confirmLegacy))

	useEffect(() => {
		document.title = 'Сметовик | Проекты'
	}, [])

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

	return (
		<main
			id='workspace-projects'
			className='app-scroll no-scrollbar mx-auto w-full max-w-md flex-1 space-y-5 px-4 lg:max-w-3xl'
			style={{
				paddingTop: 'calc(1.25rem + env(safe-area-inset-top, 0px))',
				paddingBottom: 'calc(1.5rem + env(safe-area-inset-bottom, 0px))'
			}}
		>
			<header className='flex flex-wrap items-center justify-between gap-2'>
				<h1 className='text-2xl font-bold'>Сметовик</h1>
				<div className='flex shrink-0 items-center gap-1'>
					<AiChatLink to='/ai' />
					<button
						type='button'
						aria-label='Обучение'
						title='Обучение'
						onClick={() => playTour(navigate)}
						className='flex min-h-12 min-w-12 items-center justify-center gap-2 rounded-xl px-2 text-sm font-medium hover:bg-slate-200 dark:hover:bg-neutral-800'
					>
						<CircleHelp size={22} aria-hidden='true' />
						<span className='hidden min-[480px]:inline'>Обучение</span>
					</button>
					<ThemeToggle />
					<button
						type='button'
						aria-label='Выход'
						title='Выход'
						disabled={pending}
						onClick={() => void run(signOut)}
						className='flex min-h-12 items-center justify-center gap-2 rounded-xl px-2 text-sm font-medium hover:bg-slate-200 dark:hover:bg-neutral-800'
					>
						<LogOut size={22} aria-hidden='true' />
						<span>Выход</span>
					</button>
				</div>
			</header>
			{error && <p role='alert' className='text-sm text-red-600 dark:text-red-300'>{error}</p>}
			{legacyAvailable && (
				<div className='space-y-2 rounded-xl border border-slate-300 p-3 text-sm dark:border-neutral-700'>
					{confirmLegacy && <p>Перенесите сметы, только если они принадлежат вам. После переноса они будут доступны в этом аккаунте в данном браузере.</p>}
					<button type='button' disabled={pending} className='font-semibold underline' onClick={() => {
						if (!confirmLegacy) return setConfirmLegacy(true)
						void run(async () => {
							await moveLegacyEstimates()
							setLegacyAvailable(false)
						})
					}}>{confirmLegacy ? 'Подтвердить перенос' : 'Перенести прежние сметы из этого браузера'}</button>
				</div>
			)}

			<Link
				to='/catalog/rates'
				className='flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-gray-200 px-4 font-semibold text-slate-800 hover:bg-gray-300 dark:bg-neutral-800 dark:text-white dark:hover:bg-neutral-700'
			>
				<List size={20} aria-hidden='true' />
				Расценки
			</Link>

			{creating ? (
				<form
					className='space-y-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900'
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
						className='w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-neutral-700 dark:bg-neutral-800'
					/>
					<div className='flex gap-3'>
						<button
							type='submit'
							disabled={!name.trim()}
							className='min-h-12 flex-1 cursor-pointer rounded-xl bg-blue-600 px-4 font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50'
						>
							Создать
						</button>
						<button
							type='button'
							onClick={() => {
								setCreating(false)
								setName('')
							}}
							className='min-h-12 cursor-pointer rounded-xl bg-slate-100 px-4 font-medium hover:bg-slate-200 dark:bg-neutral-800 dark:hover:bg-neutral-700'
						>
							Отмена
						</button>
					</div>
				</form>
			) : (
				<button
					type='button'
					onClick={() => setCreating(true)}
					className='flex min-h-14 w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-blue-600 px-4 font-semibold text-white hover:bg-blue-700'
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
								className='no-touch-selection flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 hover:bg-slate-50 dark:border-neutral-800 dark:bg-neutral-900 dark:hover:bg-neutral-800'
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
