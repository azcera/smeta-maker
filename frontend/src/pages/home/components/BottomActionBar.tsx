import { Check, Download } from 'lucide-react'
import { useState } from 'react'
import ClearEstimateModal from '../../../components/ClearEstimateModal'
import { useSmetaStore } from '../../../store/smetaStore'
import { ActionsMenu } from './ActionsMenu'

interface BottomActionBarProps {
	total: number
	allWorksCount: number
	saving: boolean
	onSaveClick: () => void
}

export function BottomActionBar({
	total,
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
	const saveLabel = isReorder ? 'Сохранить изменения' : saving ? 'Создание…' : 'Скачать Excel'

	return (
		<footer className='relative z-20 shrink-0'>
			<div
				className='flex flex-col gap-2 px-4 pt-1'
				style={{
					paddingBottom: 'max(env(safe-area-inset-bottom), 10px)'
				}}
			>
				<button
					type='button'
					onClick={() =>
						setViewType(viewType === 'QUANTITY' ? 'TOTAL' : 'QUANTITY')
					}
					className='flex min-h-11 items-center justify-between gap-2 rounded-xl text-left text-slate-600 dark:text-neutral-300'
				>
					Итого:{' '}
					<span
						className={`font-medium ${
							isDark ? 'text-white' : 'text-slate-900'
						}`}
					>
						{total.toLocaleString('ru-RU')} ₽
					</span>
				</button>

				<div className='flex items-center gap-2'>
					<button
						type='button'
						aria-label={saveLabel}
						id={isReorder ? 'saveReorder' : ''}
						onClick={isReorder ? () => setIsReorder(false) : onSaveClick}
						disabled={!isReorder && (saving || allWorksCount === 0)}
						className={`flex min-h-14 flex-1 items-center justify-center gap-2 rounded-2xl px-3 text-base font-semibold transition-colors ${
							isDark
								? 'bg-white text-black hover:bg-neutral-100'
								: 'bg-blue-600 text-white hover:bg-blue-700'
						} disabled:opacity-40 disabled:cursor-not-allowed`}
					>
						{isReorder ? <Check size={20} aria-hidden='true' /> : <Download size={20} aria-hidden='true' />}
						{saveLabel}
					</button>

					{!isReorder && (
						<ActionsMenu label='Действия со сметой' opensUp actions={[
							{ label: isSolidView ? 'Обычный вид' : 'Компактный вид', onClick: () => setIsSolidView(!isSolidView) },
							{ label: 'Очистить смету', onClick: () => setIsClearModalOpen(true), disabled: !canClear }
						]} />
					)}
				</div>
			</div>
			<ClearEstimateModal
				isOpen={isClearModalOpen}
				onClose={() => setIsClearModalOpen(false)}
			/>
		</footer>
	)
}
