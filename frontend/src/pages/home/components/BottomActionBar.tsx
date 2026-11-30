import { Check, Download, House, Maximize2, Minimize2, Settings, Trash } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import ClearEstimateModal from '../../../components/ClearEstimateModal'
import { useSmetaStore } from '../../../store/smetaStore'
import { useProjectPath } from '../../projects/useProjectPath'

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
	const projectPath = useProjectPath()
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
	const iconButtonClass = `w-10 min-[400px]:w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
		isDark
			? 'bg-neutral-800 hover:bg-neutral-700 text-neutral-300'
			: 'bg-gray-300 hover:bg-gray-200 text-slate-700'
	}`
	const saveLabel = isReorder ? 'Сохранить изменения' : saving ? 'Создание...' : 'Excel'

	return (
		<div className='fixed bottom-0 left-0 right-0 z-20'>
			<div
				className='max-w-md mx-auto px-4.5 flex flex-col'
				style={{
					paddingBottom: 'max(env(safe-area-inset-bottom), 10px)'
				}}
			>
				<button
					type='button'
					onClick={() =>
						setViewType(viewType === 'QUANTITY' ? 'TOTAL' : 'QUANTITY')
					}
					className={`select-none block mx-auto mb-3 cursor-pointer px-4 py-1.5 rounded-full text-sm ${
						isDark
							? 'bg-neutral-800 text-neutral-300'
							: 'bg-gray-200 text-slate-600'
					}`}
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
					{!isReorder && (
						<Link to='/' aria-label='На главную' title='На главную' className={iconButtonClass}>
							<House className='w-5 h-5' />
						</Link>
					)}
					<button
						type='button'
						aria-label={saveLabel}
						id={isReorder ? 'saveReorder' : ''}
						onClick={isReorder ? () => setIsReorder(false) : onSaveClick}
						disabled={saving || allWorksCount === 0}
						className={`select-none flex-1 h-12 rounded-2xl font-semibold text-base transition-colors cursor-pointer flex items-center justify-center gap-2 ${
							isDark
								? 'bg-white text-black hover:bg-neutral-100'
								: 'bg-blue-600 text-white hover:bg-blue-700'
						} disabled:opacity-40 disabled:cursor-not-allowed`}
					>
						{isReorder ? (
							<>
								<Check className='w-5 h-5' />
								{saveLabel}
							</>
						) : (
							<>
								<Download className='hidden w-5 h-5 min-[360px]:block' />
								<span className='text-sm min-[400px]:text-base'>{saveLabel}</span>
							</>
						)}
					</button>

					{!isReorder && (
						<button
							type='button'
							onClick={() => setIsSolidView(!isSolidView)}
							className={iconButtonClass}
							title={isSolidView ? 'Расширить' : 'Сжать'}
						>
							{isSolidView ? (
								<Minimize2 className='w-5 h-5' />
							) : (
								<Maximize2
									name=''
									className='w-5 h-5'
								/>
							)}
						</button>
					)}

					{!isReorder && (
						<button
							type='button'
							aria-label='Очистить смету'
							title='Очистить смету'
							disabled={!canClear}
							onClick={() => setIsClearModalOpen(true)}
							className={`${iconButtonClass} disabled:opacity-40 disabled:cursor-not-allowed`}
						>
							<Trash className='w-5 h-5' />
						</button>
					)}

					{!isReorder && (
						<Link
							id='settingsButton'
							aria-label='Настройки'
							to={`${projectPath}/settings`}
							className={iconButtonClass}
						>
							<Settings className='w-5 h-5' />
						</Link>
					)}
				</div>
			</div>
			<ClearEstimateModal
				isOpen={isClearModalOpen}
				onClose={() => setIsClearModalOpen(false)}
			/>
		</div>
	)
}
