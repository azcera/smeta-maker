import { Search } from 'lucide-react'
import { useRef, useState } from 'react'
import { Header } from '../../../components/layout/Header'
import { useSmetaStore } from '../../../store/smetaStore'
import type { NormalizedWork } from '../../../types'
import { CategoryComponent } from './CategoryComponent'
import SearchComponent from './SearchComponent'

interface WorkSearchStepProps {
	query: string
	setQuery: (val: string) => void
	openedCategory: string | null
	onSelectCategory: (category: string) => void
	filteredWorks: NormalizedWork[]
	isDark: boolean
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
	isDark,
	currentPlaceName,
	onBack,
	onSelectWork,
	onGoToManual,
	isReplacing,
	nameInputRef
}: WorkSearchStepProps) {
	const [isHeaderVisible, setIsHeaderVisible] = useState(true)
	const [isInputFocused, setIsInputFocused] = useState(false)
	const lastScrollY = useRef(0)
	const { isSearchMethod } = useSmetaStore()
	const showSearch = isSearchMethod || isReplacing

	const inputClass = `w-full min-h-[54px] px-4 py-3 rounded-xl text-base focus:outline-none focus:ring-2 focus:ring-blue-500 transition-colors ${
		isDark
			? 'bg-neutral-900 border border-neutral-700 text-white placeholder:text-neutral-500'
			: 'bg-white border border-slate-200 text-slate-900 placeholder:text-slate-400'
	}`

	const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
		if (isInputFocused) return

		const currentScrollY = e.currentTarget.scrollTop
		const maxScroll =
			e.currentTarget.scrollHeight - e.currentTarget.clientHeight

		if (currentScrollY > lastScrollY.current && currentScrollY > 10) {
			setIsHeaderVisible(false)
		} else if (
			currentScrollY < lastScrollY.current ||
			currentScrollY <= 5 ||
			currentScrollY >= maxScroll - 5
		) {
			setIsHeaderVisible(true)
		}

		lastScrollY.current = currentScrollY
	}
	const uniqueCategories: string[] = [
		...new Set(filteredWorks.map(work => work.category))
	]
	const queryLength = query.trim().length
	const visibleWorks = queryLength > 1 ? filteredWorks.slice(0, 50) : filteredWorks

	return (
		<div
			className={`max-w-md mx-auto flex flex-col h-full min-h-0 overflow-hidden relative w-full ${
				isDark ? 'bg-neutral-950' : 'bg-slate-100'
			}`}
		>
			<Header
				onBackClick={onBack}
				subtitle={currentPlaceName}
				selectableSubtitle
				backButtonClassName='grid size-11 place-items-center'
				title={isReplacing ? 'Замена работы' : 'Новая работа'}
				headerClasses={`${
					isInputFocused
						? 'translate-y-0 opacity-100 transition-none'
						: 'transition-transform duration-300 ease-in-out'
				} ${
					!isInputFocused && !isHeaderVisible
						? '-translate-y-full opacity-0 pointer-events-none'
						: 'translate-y-0 opacity-100'
				}`}
				child={
					<>
						{showSearch ? (
							<div className='relative'>
								<Search
									className={`absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 ${isDark ? 'text-neutral-500' : 'text-slate-400'}`}
								/>
								<input
									value={query}
									onChange={e => setQuery(e.target.value)}
									placeholder='Начните вводить название...'
									className={`${inputClass} pl-11`}
									ref={nameInputRef}
									onFocus={() => {
										setIsHeaderVisible(true)
										setIsInputFocused(true)
									}}
									onBlur={() => setIsInputFocused(false)}
								/>
							</div>
						) : null}
					</>
				}
			/>

			<div
				id={openedCategory !== null ? 'worksToSelect' : 'categoriesToSelect'}
				onScroll={handleScroll}
				className='app-scroll px-4 no-scrollbar flex flex-col w-full flex-1 min-h-0 space-y-2 pb-10'
				style={{
					paddingTop: showSearch
						? 'calc(142px + env(safe-area-inset-top, 0px))'
						: 'calc(72px + env(safe-area-inset-top, 0px))'
				}}
			>
				{(queryLength > 1 || (queryLength === 0 && openedCategory !== null)) &&
					visibleWorks.map(item => (
						<SearchComponent
							key={item.id || item.name}
							item={item}
							onSelectWork={onSelectWork}
						/>
					))}
				{queryLength === 0 &&
					openedCategory === null &&
					uniqueCategories.map(c => (
						<CategoryComponent
							key={c}
							item={c}
							onSelectCategory={() => onSelectCategory(c)}
						/>
					))}
				{queryLength === 0 && openedCategory === null && onGoToManual && (
					<button
						type='button'
						onClick={onGoToManual}
						className='min-h-12 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-medium cursor-pointer'
					>
						Создать вручную
					</button>
				)}

				{queryLength === 1 && (
					<div
						className={`items-center justify-center text-center text-s ${isDark ? 'text-neutral-400' : 'text-slate-500'}`}
					>
						Продолжайте вводить поисковый запрос
					</div>
				)}

				{queryLength > 1 && filteredWorks.length === 0 && (
					<div className='text-center py-8'>
						<p
							className={`text-sm mb-4 ${isDark ? 'text-neutral-400' : 'text-slate-500'}`}
						>
							Ничего не найдено
						</p>
						{onGoToManual && (
							<button
								type='button'
								onClick={onGoToManual}
								className='min-h-12 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-medium cursor-pointer'
							>
								Создать вручную
							</button>
						)}
					</div>
				)}
				{isReplacing && queryLength === 0 && filteredWorks.length === 0 && (
					<p role='status' className='py-6 text-center text-sm text-slate-600 dark:text-neutral-400'>
						Расценки пока недоступны
					</p>
				)}
			</div>
		</div>
	)
}
