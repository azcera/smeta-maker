import { House, Plus, Settings, Sparkles } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import {
	createSearchParams,
	Link,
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
		objectName,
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
	const scrollTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
	const [isScrolling, setIsScrolling] = useState(false)

	useSmartScrollToBottom(scrollContainerRef)
	useEffect(() => () => clearTimeout(scrollTimer.current), [])

	function handleScroll() {
		setIsScrolling(true)
		clearTimeout(scrollTimer.current)
		scrollTimer.current = setTimeout(() => setIsScrolling(false), 200)
	}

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

	const headerActionClass = 'grid size-11 shrink-0 place-items-center rounded-xl hover:bg-slate-200 dark:hover:bg-neutral-800'

	return (
		<div
			id='homePage'
			className={`max-w-md mx-auto flex flex-col h-full overflow-hidden relative w-full ${
				isDark ? 'bg-neutral-950' : 'bg-slate-100'
			}`}
			style={{ paddingTop: 'calc(0.75rem + env(safe-area-inset-top, 0px))' }}
		>
			<header className='flex shrink-0 items-center gap-2 px-4 pb-1'>
				<Link to='/' aria-label='На главную' onClick={() => setIsReorder(false)} className={headerActionClass}>
					<House size={20} aria-hidden='true' />
				</Link>
				<h1 className='min-w-0 flex-1 truncate text-lg font-bold'>
					{objectName.trim() ? <span className='select-text'>{objectName}</span> : 'Смета'}
				</h1>
				<Link
					to={`${projectPath}/settings/ai`}
					aria-label='Чат с нейросетью'
					title='Чат с нейросетью'
					onClick={() => setIsReorder(false)}
					className='grid size-11 shrink-0 place-items-center rounded-xl bg-blue-100 text-blue-800 hover:bg-blue-200 dark:bg-blue-950 dark:text-blue-200 dark:hover:bg-blue-900'
				>
					<Sparkles size={20} aria-hidden='true' />
				</Link>
				<Link id='settingsButton' to={`${projectPath}/settings`} aria-label='Настройки' onClick={() => setIsReorder(false)} className={headerActionClass}>
					<Settings size={20} aria-hidden='true' />
				</Link>
			</header>
			<div
				ref={scrollContainerRef}
				onScroll={handleScroll}
				className='app-scroll no-scrollbar flex min-h-0 w-full flex-1 flex-col items-center space-y-4 px-4 pb-[calc(6rem+max(env(safe-area-inset-bottom,0px),8px))]'
			>
				<PlaceList
					places={places}
					isDark={isDark}
					onRemovePlace={removePlace}
					onAddWorkClick={id => navigate(`${projectPath}/works/new?placeId=${id}`)}
				/>
				<button
					id='addPlaceButton'
					type='button'
					aria-label='Добавить помещение'
					onClick={() => setShowAddPlace(true)}
					className='flex min-h-14 w-full shrink-0 items-center justify-center gap-2 rounded-2xl border border-dashed border-slate-300 bg-white px-4 font-semibold hover:bg-slate-50 dark:border-neutral-700 dark:bg-neutral-900 dark:hover:bg-neutral-800'
				>
					<Plus size={20} aria-hidden='true' />
					Помещение
				</button>
			</div>

			<BottomActionBar
				total={total}
				showTotal={!isScrolling}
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
