// pages/HomePage.tsx
import { DoorOpen } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import {
	createSearchParams,
	useNavigate
} from 'react-router-dom'
import Modal from '../../components/Modal'
import PlaceModal from '../../components/PlaceModal'
import { useSmetaStore } from '../../store/smetaStore'
import type { ModalMessageType } from '../../types'
import { useProjectPath } from '../projects/useProjectPath'
import { BottomActionBar } from './components/BottomActionBar'
import { PlaceList } from './components/PlaceList'
import { useSmartScrollToBottom } from './hooks/useSmartScrollToBottom'
import { useSmetaExport } from './hooks/useSmetaExport'

export default function HomePage() {
	const navigate = useNavigate()
	const projectPath = useProjectPath()
	const {
		places,
		transportCost,
		trashCost,
		isDark,
		removePlace,
		isTransportCost,
		isTrashCost,
		setIsReorder
	} = useSmetaStore()

	const [showAddPlace, setShowAddPlace] = useState(false)
	const [isErrorModal, setIsErrorModal] = useState(false)
	const [modalMessage, setModalMessage] = useState<ModalMessageType>({
		title: 'Ошибка',
		description: ''
	})

	const handleError = (msg: ModalMessageType) => {
		setModalMessage(msg)
		setIsErrorModal(true)
	}

	const { handleSave, saving } = useSmetaExport(handleError)
	useEffect(() => {
		document.title = 'Сметовик | Смета'
	}, [])

	const scrollContainerRef = useRef<HTMLDivElement>(null)

	useSmartScrollToBottom(scrollContainerRef)

	const allWorksCount = places.reduce((sum, p) => sum + p.works.length, 0)
	const total =
		places.reduce((sum, place) => {
			return sum + place.works.reduce((s, w) => s + w.quantity * w.price, 0)
		}, 0) +
		(isTransportCost ? transportCost : 0) +
		(isTrashCost ? trashCost : 0)

	const navigateToSettings = () => {
		setIsErrorModal(false)
		navigate({
			pathname: `${projectPath}/settings`,
			search: `?${createSearchParams({ focus: 'true' })}`
		})
	}

	const [canReorder, setCanReorder] = useState(true)

	useEffect(() => {
		const container = scrollContainerRef.current
		if (!container) return

		let scrollTimer: ReturnType<typeof setTimeout> | undefined
		const handleScrollEnd = () => {
			clearTimeout(scrollTimer)
			setCanReorder(true)
		}
		const handleScroll = () => {
			setCanReorder(false)
			clearTimeout(scrollTimer)
			scrollTimer = setTimeout(handleScrollEnd, 180)
		}

		container.addEventListener('scroll', handleScroll, { passive: true })
		container.addEventListener('scrollend', handleScrollEnd)

		return () => {
			container.removeEventListener('scroll', handleScroll)
			container.removeEventListener('scrollend', handleScrollEnd)
			clearTimeout(scrollTimer)
		}
	}, [])

	return (
		<div
			id='homePage'
			onClick={() => setIsReorder(false)}
			className={`max-w-md mx-auto flex flex-col h-full overflow-hidden relative w-full ${
				isDark ? 'bg-neutral-950' : 'bg-slate-100'
			}`}
			style={{ paddingTop: 'calc(0.75rem + env(safe-area-inset-top, 0px))' }}
		>
			<div
				ref={scrollContainerRef}
				className='app-scroll no-scrollbar flex flex-col min-h-0 items-center w-full flex-1 space-y-5 px-4'
				style={{
					paddingBottom: 'calc(120px + env(safe-area-inset-bottom, 0px))'
				}}
			>
				<PlaceList
					canReorder={canReorder}
					places={places}
					isDark={isDark}
					onRemovePlace={removePlace}
					onAddWorkClick={id => navigate(`${projectPath}/works/new?placeId=${id}`)}
				/>
				<button
					id='addPlaceButton'
					onClick={() => setShowAddPlace(true)}
					className={`shrink-0 w-14 h-14 rounded-full flex items-center justify-center shadow-lg transition-colors cursor-pointer ${
						isDark
							? 'bg-neutral-800 border border-neutral-700 hover:bg-neutral-700'
							: 'bg-white border border-slate-200 hover:bg-slate-50 text-slate-800'
					}`}
					title='Добавить помещение'
				>
					<DoorOpen className='w-7 h-7' aria-hidden='true' />
				</button>
			</div>

			<BottomActionBar
				total={total}
				allWorksCount={allWorksCount}
				saving={saving}
				onSaveClick={handleSave}
			/>

			<PlaceModal
				open={showAddPlace}
				onClose={() => setShowAddPlace(false)}
			/>

			<Modal
				title={modalMessage.title}
				description={modalMessage.description}
				isOpen={isErrorModal}
				onClose={navigateToSettings}
				buttons={{ blue: { title: 'Ок', onClick: navigateToSettings } }}
			/>
		</div>
	)
}
