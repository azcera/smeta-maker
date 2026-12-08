import { ArrowLeft, ChevronRight, Search } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useDesktopWorkspace } from '../../components/layout/workspaceMode'
import { useSmetaStore } from '../../store/smetaStore'
import { useEscape } from '../../utils/hooks/useEscape'
import { searchWorks } from '../edit-work/workSearch'

function categoryName(category: string) {
	return category.trim() || 'Без категории'
}

export default function RatesPage() {
	const navigate = useNavigate()
	const { state } = useLocation()
	const desktop = useDesktopWorkspace()
	const projects = useSmetaStore(store => store.projects)
	const dbWorks = useSmetaStore(state => state.dbWorks)
	const dbWorksLoaded = useSmetaStore(state => state.dbWorksLoaded)
	const checkUpdates = useSmetaStore(state => state.checkUpdates)
	const [params, setParams] = useSearchParams()
	const [retrying, setRetrying] = useState(false)
	const category = params.get('category')
	const projectId = desktop && typeof state?.projectId === 'string' && Object.hasOwn(projects, state.projectId) ? state.projectId : null
	const backPath = category === null ? (projectId ? `/projects/${projectId}` : '/') : '/catalog/rates'
	const backState = category === null ? null : state
	useEscape(() => navigate(backPath, { state: backState }))
	const query = params.get('q') ?? ''
	const hasQuery = Boolean(query.trim())
	const title = category ?? 'Расценки'
	const showCategories = category === null && !hasQuery
	const categories = useMemo(() => [...new Set(dbWorks.map(work => categoryName(work.category)))], [dbWorks])
	const visibleWorks = useMemo(() => {
		if (showCategories) return []
		const works = category === null ? dbWorks : dbWorks.filter(work => categoryName(work.category) === category)
		return searchWorks(works, query.trim())
	}, [dbWorks, category, query, showCategories])

	useEffect(() => {
		document.title = `Сметовик | ${title}`
	}, [title])

	function setQuery(value: string) {
		const next = new URLSearchParams(params)
		if (value) next.set('q', value)
		else next.delete('q')
		setParams(next, { replace: true })
	}

	async function reload() {
		setRetrying(true)
		try {
			await checkUpdates()
		} finally {
			setRetrying(false)
		}
	}

	return (
		<main
			className='workspace-page mx-auto flex min-h-0 w-full max-w-md flex-1 flex-col gap-4 px-4 lg:max-w-3xl'
			style={{ paddingTop: 'calc(0.75rem + env(safe-area-inset-top, 0px))' }}
		>
			<header className='flex items-center gap-2'>
				<Link
					to={backPath}
					state={backState}
					aria-label={category === null ? (projectId ? 'К смете' : 'К проектам') : 'К категориям'}
					className='grid size-12 shrink-0 place-items-center rounded-xl hover:bg-slate-200 dark:hover:bg-neutral-800'
				>
					<ArrowLeft size={22} aria-hidden='true' />
				</Link>
				<h1 className='min-w-0 wrap-break-word text-xl font-bold'>{title}</h1>
			</header>

			<div className='relative'>
				<Search size={20} className='pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-500 dark:text-neutral-400' aria-hidden='true' />
				<input
					type='search'
					aria-label='Поиск работ'
					value={query}
					onChange={event => setQuery(event.target.value)}
					placeholder='Поиск по названию работы'
					className='w-full rounded-xl border border-slate-200 bg-white py-3 pr-4 pl-11 text-base focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-neutral-700 dark:bg-neutral-900'
				/>
			</div>

			<div
				key={category}
				className='app-scroll no-scrollbar min-h-0 flex-1 space-y-2'
				style={{ paddingBottom: 'calc(1rem + env(safe-area-inset-bottom, 0px))' }}
			>
				{showCategories ? (
					<ul className='space-y-2'>
						{categories.map(name => (
							<li key={name}>
								<Link
									to={{ pathname: '/catalog/rates/category', search: new URLSearchParams({ category: name }).toString() }}
									state={state}
									className='flex min-h-12 items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium hover:bg-slate-50 dark:border-neutral-800 dark:bg-neutral-900 dark:hover:bg-neutral-800'
								>
									<span className='min-w-0 wrap-break-word'>{name}</span>
									<ChevronRight size={20} aria-hidden='true' className='shrink-0' />
								</Link>
							</li>
						))}
					</ul>
				) : (
					<ul className='space-y-2'>
						{visibleWorks.map(work => (
							<li key={work.id} className='min-h-12 rounded-xl border border-slate-200 bg-white px-4 py-3 dark:border-neutral-800 dark:bg-neutral-900'>
								<p className='text-sm font-medium'>{work.name}</p>
								<p className='mt-1 text-xs text-slate-600 dark:text-neutral-400'>
									{work.price.toLocaleString('ru-RU')} ₽ / {work.unit}
									{category === null && ` · ${categoryName(work.category)}`}
								</p>
							</li>
						))}
					</ul>
				)}
				{dbWorks.length === 0 && !dbWorksLoaded ? (
					<div className='space-y-3 py-6 text-center'>
						<p role='status' className='text-sm text-slate-600 dark:text-neutral-400'>
							{retrying ? 'Загружаем расценки…' : 'Расценки пока недоступны'}
						</p>
						<button type='button' disabled={retrying} onClick={() => void reload()} className='min-h-12 rounded-xl bg-gray-200 px-4 text-sm font-medium disabled:opacity-50 dark:bg-neutral-800'>
							Повторить
						</button>
					</div>
				) : (showCategories ? categories.length === 0 : visibleWorks.length === 0) && (
					<p role='status' className='py-6 text-center text-sm text-slate-600 dark:text-neutral-400'>
						{hasQuery ? 'Ничего не найдено' : category === null ? 'В каталоге пока нет расценок' : 'В категории нет работ'}
					</p>
				)}
			</div>
		</main>
	)
}
