import { useSmetaStore } from '../store/smetaStore'
import Modal from './Modal'

interface Props {
	isOpen: boolean
	onClose: () => void
}

export default function ClearEstimateModal({ isOpen, onClose }: Props) {
	const clearAll = useSmetaStore(state => state.clearAll)

	return (
		<Modal
			title='Вы уверены?'
			description='Будут удалены помещения, работы и дополнительные расходы этой сметы.'
			isOpen={isOpen}
			onClose={onClose}
			buttons={{
				grey: { title: 'Оставить', onClick: onClose },
				blue: {
					title: 'Удалить',
					onClick: () => {
						clearAll()
						onClose()
					}
				}
			}}
		/>
	)
}
