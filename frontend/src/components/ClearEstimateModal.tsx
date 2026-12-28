import { useSmetaStore } from '../store/smetaStore'
import { DeleteConfirmation } from './DeleteConfirmation'

interface Props {
	isOpen: boolean
	onClose: () => void
}

export default function ClearEstimateModal({ isOpen, onClose }: Props) {
	const clearAll = useSmetaStore(state => state.clearAll)

	const name = useSmetaStore(state => state.objectName)
	const hasImport = useSmetaStore(state => Boolean(state.importedTable))
	if (!isOpen) return null

	return (
		<DeleteConfirmation
			target='estimate'
			name={name}
			message={hasImport
				? 'Помещения, работы, дополнительные расходы и загруженная таблица будут удалены. Сам проект сохранится. Отменить очистку нельзя.'
				: 'Помещения, работы и дополнительные расходы будут удалены. Сам проект сохранится. Отменить очистку нельзя.'}
			onClose={onClose}
			onConfirm={() => {
				clearAll()
				onClose()
			}}
		/>
	)
}
