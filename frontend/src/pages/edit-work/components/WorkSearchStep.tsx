import { CatalogWorkRow } from '../../../components/catalog/CatalogWorkRow'
import { CategoryGrid } from '../../../components/catalog/CategoryGrid'
import { WorkSearchField } from '../../../components/catalog/WorkSearchField'
import { Header } from '../../../components/layout/Header'
import { primaryActionClass } from '../../../components/ui/buttonStyles'
import { useSmetaStore } from '../../../store/smetaStore'
import type { NormalizedWork } from '../../../types'

interface WorkSearchStepProps {
	query: string
	setQuery: (val: string) => void
	openedCategory: string | null
	onSelectCategory: (category: string) => void
	filteredWorks: NormalizedWork[]
	currentPlaceName?: string
	onBack: () => void
	onSelectWork: (item: NormalizedWork) => void
	onGoToManual?: () => void
	isReplacing: boolean
	nameInputRef: React.RefObject<HTMLInputElement | null>
}

export function WorkSearchStep({
	query,
	setQuery,
	openedCategory,
	onSelectCategory,
	filteredWorks,
	currentPlaceName,
	onBack,
	onSelectWork,
	onGoToManual,
	isReplacing,
	nameInputRef
}: WorkSearchStepProps) {
	const { isSearchMethod } = useSmetaStore()
	const showSearch = isSearchMethod || isReplacing

	const uniqueCategories: string[] = [
		...new Set(filteredWorks.map(work => work.category))
	]
	const queryLength = query.trim().length
	const visibleWorks = queryLength > 1 ? filteredWorks.slice(0, 50) : filteredWorks

	return (
		<div
			className='catalog-page workspace-page relative mx-auto flex h-full min-h-0 w-full max-w-7xl flex-col overflow-hidden'
		>
			<Header
				onBackClick={onBack}
				backLabel={openedCategory === null ? undefined : 'К категориям'}
				subtitle={currentPlaceName}
				selectableSubtitle
				title={openedCategory === null ? (isReplacing ? 'Замена работы' : 'Новая работа') : openedCategory.trim() || 'Без категории'}
				child={showSearch ? <WorkSearchField id='tour-work-search' value={query} onChange={setQuery} inputRef={nameInputRef} /> : undefined}
			/>
			<div id='work-search-tour-slot' className='tour-slot mx-4' />

			<div
				id={openedCategory !== null ? 'worksToSelect' : 'categoriesToSelect'}
				className='app-scroll min-h-0 w-full flex-1 space-y-2 px-4 pt-1.5 pb-4'
			>
				{(queryLength > 1 || (queryLength === 0 && openedCategory !== null)) && (
					<ul key={openedCategory} className='enter-options space-y-2 pb-1'>
						{visibleWorks.map(item => (
							<li key={item.id || item.name}>
								<CatalogWorkRow work={item} showCategory={openedCategory === null} onSelect={onSelectWork} />
							</li>
						))}
					</ul>
				)}
				{queryLength === 0 && openedCategory === null && (
					<CategoryGrid categories={uniqueCategories} onSelect={onSelectCategory} />
				)}
				{queryLength === 1 && (
					<p role='status' className='py-6 text-center text-sm text-slate-600 dark:text-neutral-400'>
						Продолжайте вводить поисковый запрос
					</p>
				)}

				{queryLength > 1 && filteredWorks.length === 0 && (
					<p role='status' className='py-6 text-center text-sm text-slate-600 dark:text-neutral-400'>
						Ничего не найдено
					</p>
				)}
				{isReplacing && queryLength === 0 && filteredWorks.length === 0 && (
					<p role='status' className='py-6 text-center text-sm text-slate-600 dark:text-neutral-400'>
						Расценки пока недоступны
					</p>
				)}
			</div>
			{onGoToManual && (
				<footer className='app-bottom-bar shrink-0 border-t border-slate-200 dark:border-neutral-800'>
					<button id='work-manual-button' type='button' onClick={onGoToManual} className={`${primaryActionClass} w-full`}>
						Создать вручную
					</button>
				</footer>
			)}
		</div>
	)
}
