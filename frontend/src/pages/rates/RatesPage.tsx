import { ArrowLeft, ChevronDown, Search } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useSmetaStore } from '../../store/smetaStore'
import type { NormalizedWork } from '../../types'
import { searchWorks } from '../edit-work/workSearch'

export default function RatesPage() {
	const dbWorks = useSmetaStore(state => state.dbWorks)
	const dbWorksLoaded = useSmetaStore(state => state.dbWorksLoaded)
	const checkUpdates = useSmetaStore(state => state.checkUpdates)
	const [query, setQuery] = useState('')
	const [retrying, setRetrying] = useState(false)
	const hasQuery = Boolean(query.trim())
	const worksByCategory = useMemo(() => {
		const groups = new Map<string, NormalizedWork[]>()
		for (const work of searchWorks(dbWorks, query.trim())) {
			const category = work.category.trim() || 'Без категории'
			const group = groups.get(category)
			if (group) group.push(work)
			else groups.set(category, [work])
		}
		return groups
	}, [dbWorks, query])

	useEffect(() => {
		document.title = 'Сметовик | Расценки'
	}, [])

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
			className='mx-auto flex min-h-0 w-full max-w-md flex-1 flex-col gap-4 px-4'
			style={{ paddingTop: 'calc(0.75rem + env(safe-area-inset-top, 0px))' }}
		>
			<header className='flex items-center gap-2'>
				<Link
					to='/'
					aria-label='К проектам'
					className='grid size-11 shrink-0 place-items-center rounded-xl hover:bg-slate-200 dark:hover:bg-neutral-800'
				>
					<ArrowLeft size={20} aria-hidden='true' />
				</Link>
				<h1 className='text-xl font-bold'>Расценки</h1>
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
				className='app-scroll no-scrollbar min-h-0 flex-1 space-y-2'
				style={{ paddingBottom: 'calc(1rem + env(safe-area-inset-bottom, 0px))' }}
			>
				{Array.from(worksByCategory, ([category, works]) => (
					<details
						key={`${hasQuery}-${category}`}
						open={hasQuery}
						className='group rounded-xl border border-slate-200 bg-white dark:border-neutral-800 dark:bg-neutral-900'
					>
						<summary className='flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 font-semibold [&::-webkit-details-marker]:hidden'>
							{category}
							<ChevronDown size={18} aria-hidden='true' className='shrink-0 text-slate-500 group-open:rotate-180 dark:text-neutral-400' />
						</summary>
						<ul className='divide-y divide-slate-200 border-t border-slate-200 dark:divide-neutral-800 dark:border-neutral-800'>
							{works.map(work => (
								<li key={work.id} className='px-4 py-3'>
									<p className='text-sm font-medium'>{work.name}</p>
									<p className='mt-1 text-sm text-slate-600 dark:text-neutral-400'>
										{work.price.toLocaleString('ru-RU')} ₽ / {work.unit}
									</p>
								</li>
							))}
						</ul>
					</details>
				))}
				{dbWorks.length === 0 && !dbWorksLoaded ? (
					<div className='space-y-3 py-6 text-center'>
						<p role='status' className='text-sm text-slate-600 dark:text-neutral-400'>
							{retrying ? 'Загружаем расценки…' : 'Расценки пока недоступны'}
						</p>
						<button type='button' disabled={retrying} onClick={() => void reload()} className='min-h-11 rounded-xl bg-gray-200 px-4 text-sm font-medium disabled:opacity-50 dark:bg-neutral-800'>
							Повторить
						</button>
					</div>
				) : worksByCategory.size === 0 && (
					<p role='status' className='py-6 text-center text-sm text-slate-600 dark:text-neutral-400'>
						{hasQuery ? 'Ничего не найдено' : 'В каталоге пока нет расценок'}
					</p>
				)}
			</div>
		</main>
	)
}
