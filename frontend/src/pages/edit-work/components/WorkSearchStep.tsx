import { categoryName } from '../../../components/catalog/categoryName'
import { CatalogStatus, CatalogWorkList } from '../../../components/catalog/CatalogWorkRow'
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
			className='catalog-page workspace-page relative flex h-full min-h-0 w-full flex-col overflow-hidden'
		>
			<Header
				onBackClick={onBack}
				backLabel={openedCategory === null ? undefined : 'К категориям'}
				subtitle={currentPlaceName}
				selectableSubtitle
				title={openedCategory === null ? (isReplacing ? 'Замена работы' : 'Новая работа') : categoryName(openedCategory)}
				child={showSearch ? <WorkSearchField id='tour-work-search' value={query} onChange={setQuery} inputRef={nameInputRef} /> : undefined}
			/>
			<div id='work-search-tour-slot' className='tour-slot mx-4' />

			<div
				id={openedCategory !== null ? 'worksToSelect' : 'categoriesToSelect'}
				className='app-scroll min-h-0 w-full flex-1 space-y-2 px-4 pt-1.5 pb-4'
			>
				{(queryLength > 1 || (queryLength === 0 && openedCategory !== null)) && (
					<CatalogWorkList key={openedCategory} works={visibleWorks} showCategory={openedCategory === null} onSelect={onSelectWork} />
				)}
				{queryLength === 0 && openedCategory === null && (
					<CategoryGrid categories={uniqueCategories} onSelect={onSelectCategory} />
				)}
				{queryLength === 1 && (
					<CatalogStatus>Продолжайте вводить поисковый запрос</CatalogStatus>
				)}

				{queryLength > 1 && filteredWorks.length === 0 && (
					<CatalogStatus>Ничего не найдено</CatalogStatus>
				)}
				{isReplacing && queryLength === 0 && filteredWorks.length === 0 && (
					<CatalogStatus>Расценки пока недоступны</CatalogStatus>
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
