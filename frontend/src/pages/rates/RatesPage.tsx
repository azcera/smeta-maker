import { useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { categoryName } from '../../components/catalog/categoryName'
import { CatalogStatus, CatalogWorkList } from '../../components/catalog/CatalogWorkRow'
import { CategoryGrid } from '../../components/catalog/CategoryGrid'
import { WorkSearchField } from '../../components/catalog/WorkSearchField'
import { Header } from '../../components/layout/Header'
import { secondaryActionClass } from '../../components/ui/buttonStyles'
import { useSmetaStore } from '../../store/smetaStore'
import { searchWorks } from '../edit-work/workSearch'

export default function RatesPage() {
	const navigate = useNavigate()
	const { state } = useLocation()
	const projects = useSmetaStore(store => store.projects)
	const dbWorks = useSmetaStore(state => state.dbWorks)
	const dbWorksLoaded = useSmetaStore(state => state.dbWorksLoaded)
	const checkUpdates = useSmetaStore(state => state.checkUpdates)
	const [params, setParams] = useSearchParams()
	const [retrying, setRetrying] = useState(false)
	const category = params.get('category')
	const projectId = typeof state?.projectId === 'string' && Object.hasOwn(projects, state.projectId) ? state.projectId : null
	const backPath = category === null ? (projectId ? `/projects/${projectId}` : '/') : '/catalog/rates'
	const backState = category === null ? null : state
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
		setParams(next, { replace: true, state })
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
			className='catalog-page workspace-page flex min-h-0 w-full flex-1 flex-col'
		>
			<Header
				title={title}
				backLabel={category === null ? (projectId ? 'К смете' : 'К проектам') : 'К категориям'}
				onBackClick={() => navigate(backPath, { state: backState })}
				child={<WorkSearchField value={query} onChange={setQuery} />}
			/>

			<div
				key={category}
				className='app-scroll min-h-0 flex-1 space-y-2 px-4 pt-1.5 pb-[calc(1rem+var(--app-safe-bottom))]'
			>
				{showCategories ? (
					<CategoryGrid categories={categories} linkFor={name => ({
						to: { pathname: '/catalog/rates/category', search: new URLSearchParams({ category: name }).toString() },
						state
					})} />
				) : (
					<CatalogWorkList works={visibleWorks} showCategory={category === null} />
				)}
				{dbWorks.length === 0 && !dbWorksLoaded ? (
					<div className='space-y-3 py-6 text-center'>
						<p role='status' className='text-sm text-slate-600 dark:text-neutral-400'>
							{retrying ? 'Загружаем расценки…' : 'Расценки пока недоступны'}
						</p>
						<button type='button' disabled={retrying} onClick={() => void reload()} className={secondaryActionClass}>
							Повторить
						</button>
					</div>
				) : (showCategories ? categories.length === 0 : visibleWorks.length === 0) && (
					<CatalogStatus>{hasQuery ? 'Ничего не найдено' : category === null ? 'В каталоге пока нет расценок' : 'В категории нет работ'}</CatalogStatus>
				)}
			</div>
		</main>
	)
}
