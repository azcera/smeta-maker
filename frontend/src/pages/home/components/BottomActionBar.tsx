import { Check, Download, Maximize2, Minimize2, Trash } from 'lucide-react'
import { useState } from 'react'
import ClearEstimateModal from '../../../components/ClearEstimateModal'
import { useSmetaStore } from '../../../store/smetaStore'

interface BottomActionBarProps {
	total: number
	showTotal: boolean
	allWorksCount: number
	saving: boolean
	onSaveClick: () => void
}

export function BottomActionBar({
	total,
	showTotal,
	allWorksCount,
	saving,
	onSaveClick
}: BottomActionBarProps) {
	const [isClearModalOpen, setIsClearModalOpen] = useState(false)
	const {
		isDark,
		places,
		importedTable,
		isTransportCost,
		isTrashCost,
		viewType,
		setViewType,
		isReorder,
		setIsReorder,
		setIsSolidView,
		isSolidView
	} = useSmetaStore()
	const canClear = places.length > 0 || importedTable || isTransportCost || isTrashCost
	const formattedTotal = `${total.toLocaleString('ru-RU')} ₽`
	const saveLabel = isReorder ? 'Сохранить изменения' : saving ? 'Создание…' : 'Скачать Excel'
	const viewLabel = isSolidView ? 'Расширить' : 'Сжать'
	const ViewIcon = isSolidView ? Minimize2 : Maximize2
	const iconButtonClass = 'pointer-events-auto grid size-11 shrink-0 place-items-center rounded-xl bg-gray-300 text-slate-700 hover:bg-gray-200 disabled:opacity-40 dark:bg-neutral-800 dark:text-neutral-300 dark:hover:bg-neutral-700'

	return (
		<footer className='pointer-events-none absolute inset-x-0 bottom-0 z-30'>
			<div
				className='flex items-center justify-end px-3 min-[360px]:px-4'
				style={{
					paddingBottom: 'max(env(safe-area-inset-bottom), 8px)'
				}}
			>
				<button
					type='button'
					title={formattedTotal}
					aria-hidden={!showTotal}
					tabIndex={showTotal ? 0 : -1}
					onClick={() => setViewType(viewType === 'QUANTITY' ? 'TOTAL' : 'QUANTITY')}
					className={`absolute bottom-full left-1/2 mb-1 flex min-h-9 max-w-[calc(100%-2rem)] -translate-x-1/2 items-center gap-1.5 rounded-xl px-2 text-sm whitespace-nowrap text-slate-700 dark:text-neutral-200 motion-safe:transition-[opacity,translate] motion-safe:duration-180 motion-safe:ease-out ${
						showTotal ? 'pointer-events-auto translate-y-0 opacity-100' : 'pointer-events-none translate-y-2 opacity-0'
					}`}
				>
					<span>Итого</span>
					<span className='truncate font-semibold text-slate-900 dark:text-white'>{formattedTotal}</span>
				</button>

				<div className='flex items-center gap-1.5 min-[360px]:gap-2'>
					<button
						type='button'
						aria-label={saveLabel}
						id={isReorder ? 'saveReorder' : ''}
						onClick={isReorder ? () => setIsReorder(false) : onSaveClick}
						disabled={!isReorder && (saving || allWorksCount === 0)}
						className={`pointer-events-auto flex min-h-11 items-center justify-center gap-1.5 rounded-xl px-3 text-sm font-semibold transition-colors ${
							isDark
								? 'bg-white text-black hover:bg-neutral-100'
								: 'bg-blue-600 text-white hover:bg-blue-700'
						} disabled:opacity-40 disabled:cursor-not-allowed`}
					>
						{isReorder ? <Check size={20} aria-hidden='true' /> : <Download size={20} aria-hidden='true' />}
						{isReorder || saving ? saveLabel : <span><span className='hidden min-[360px]:inline'>Скачать </span>Excel</span>}
					</button>

					{!isReorder && (
						<>
							<button
								type='button'
								aria-label={viewLabel}
								title={viewLabel}
								className={iconButtonClass}
								onClick={() => setIsSolidView(!isSolidView)}
							>
								<ViewIcon size={20} aria-hidden='true' />
							</button>
							<button
								type='button'
								aria-label='Очистить смету'
								title='Очистить смету'
								className={iconButtonClass}
								disabled={!canClear}
								onClick={() => setIsClearModalOpen(true)}
							>
								<Trash size={20} aria-hidden='true' />
							</button>
						</>
					)}
				</div>
			</div>
			{isClearModalOpen && (
				<div className='pointer-events-auto'>
					<ClearEstimateModal isOpen onClose={() => setIsClearModalOpen(false)} />
				</div>
			)}
		</footer>
	)
}
