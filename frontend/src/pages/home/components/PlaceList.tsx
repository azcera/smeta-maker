import {
	DndContext,
	DragOverlay,
	PointerSensor,
	pointerWithin,
	useDroppable,
	useSensor,
	useSensors,
	type CollisionDetection,
	type DragEndEvent,
	type DragStartEvent
} from '@dnd-kit/core'
import { Plus } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import Modal from '../../../components/Modal'
import PlaceModal from '../../../components/PlaceModal'
import { useSmetaStore } from '../../../store/smetaStore'
import type { Place, Work } from '../../../types'
import { ActionsMenu } from './ActionsMenu'
import WorkItem from './WorksItem'

interface PlaceListProps {
	places: Place[]
	isDark: boolean
	onRemovePlace: (id: string) => void
	onAddWorkClick: (placeId: string) => void
}

const detectDrop: CollisionDetection = args => {
	const pointer = args.pointerCoordinates
	if (!pointer) return []

	const hits = pointerWithin(args)
	const work = hits.find(hit => hit.data?.droppableContainer.data.current?.workId)
	const place = hits[0]
	const placeId = place?.data?.droppableContainer.data.current?.placeId
	if (!placeId) return []

	// A gap between cards belongs to the nearest card in that room.
	const target = work ?? args.droppableContainers
		.flatMap(container => {
			const data = container.data.current
			const rect = args.droppableRects.get(container.id)
			if (!rect || !data?.workId || data.placeId !== placeId) return []
			const distance = Math.abs(pointer.y - (rect.top + rect.height / 2))
			return [{ id: container.id, data: { droppableContainer: container, value: distance } }]
		})
		.sort((a, b) => a.data.value - b.data.value)[0]

	if (!target) return [place]
	const bounds = args.droppableRects.get(target.id)
	const after = bounds && pointer.y > bounds.top + bounds.height / 2
	return [{ ...target, data: { ...target.data, after } }]
}

function PlaceDropTarget({ id, enabled, children }: { id: string; enabled: boolean; children: ReactNode }) {
	const { isOver, setNodeRef } = useDroppable({ id: `place:${id}`, data: { placeId: id }, disabled: !enabled })
	return (
		<div ref={setNodeRef} className={`w-full max-w-md space-y-3 rounded-2xl ${isOver ? 'ring-2 ring-blue-500 ring-inset' : ''}`}>
			{children}
		</div>
	)
}

export function PlaceList({
	places,
	isDark,
	onRemovePlace,
	onAddWorkClick
}: PlaceListProps) {
	const {
		isReorder,
		setIsReorder,
		moveWork,
		includePlaceTotals,
		collapsedIds,
		toggleCollapse,
		removeCollapse
	} = useSmetaStore()

	const [isDeleteModal, setIsDeleteModal] = useState(false)
	const [isPlaceEditModal, setIsPlaceEditModal] = useState(false)
	const [editingPlace, setEditingPlace] = useState<Place | undefined>()

	const [activeWork, setActiveWork] = useState<{
		place: Place
		work: Work
	} | null>(null)

	const sensors = useSensors(
		useSensor(PointerSensor, {
			activationConstraint: { distance: 8 }
		})
	)

	const handleDragStart = ({ active }: DragStartEvent) => {
		const place = places.find(item => item.id === active.data.current?.placeId)
		const work = place?.works.find(item => item.id === active.id)
		if (place && work) setActiveWork({ place, work })
	}

	const handleDragEnd = ({ active, over, collisions }: DragEndEvent) => {
		setActiveWork(null)
		const sourceId = active.data.current?.placeId
		const target = places.find(place => place.id === over?.data.current?.placeId)
		if (!isReorder || !sourceId || !over || !target || active.id === over.id) return

		const targetIndex = target.works.findIndex(work => work.id === over.id)
		const insertionIndex = targetIndex === -1
			? target.works.length
			: targetIndex + Number(Boolean(collisions?.[0]?.data?.after))
		moveWork(String(active.id), sourceId, target.id, insertionIndex)
	}

	if (places.length === 0) {
		return (
			<div
				className={`text-center py-20 ${isDark ? 'text-neutral-500' : 'text-slate-400'}`}
			>
				<p className='text-lg'>Помещений пока нет</p>
				<p className='text-sm mt-2'>Добавьте первое помещение</p>
			</div>
		)
	}

	const showModalPlace = (place: Place, action: 'DELETE' | 'EDIT') => {
		setEditingPlace(place)
		if (action === 'DELETE') {
			setIsDeleteModal(true)
		} else {
			setIsPlaceEditModal(true)
		}
	}

	return (
		<>
			<DndContext
				sensors={sensors}
				autoScroll={{ threshold: { x: 0, y: 0.03 } }}
				collisionDetection={detectDrop}
				onDragStart={handleDragStart}
				onDragEnd={handleDragEnd}
				onDragCancel={() => setActiveWork(null)}
			>
				{places.map((place, index) => {
					const isCollapsed = collapsedIds.includes(place.id)
					const placeTotal = place.works.reduce((total, work) => total + work.quantity * work.price, 0)
					return (
						<PlaceDropTarget key={place.id} id={place.id} enabled={isReorder}>
							<div
								className={`sticky top-0 z-20 flex items-center justify-between gap-2 py-2 has-[[aria-expanded=true]]:z-30 ${
									isDark
										? 'bg-neutral-950 text-white'
										: 'bg-slate-100 text-slate-900'
								}`}
							>
								<div className='min-w-0'>
									<h2 className='select-text wrap-break-word font-semibold'>
										{place.name}
									</h2>
									{includePlaceTotals && (
										<p className='text-sm text-slate-600 dark:text-neutral-400'>
											{placeTotal.toLocaleString('ru-RU')} ₽
										</p>
									)}
								</div>
								<div className='flex shrink-0 items-center gap-2'>
									<button
										id={index === 0 ? 'addWorkButton' : undefined}
										type='button'
										aria-label='Добавить работу'
										onClick={() => onAddWorkClick(place.id)}
										className='flex min-h-11 items-center gap-1.5 rounded-xl bg-blue-100 px-3 font-semibold text-blue-800 hover:bg-blue-200 dark:bg-blue-950 dark:text-blue-200 dark:hover:bg-blue-900'
									>
										<Plus size={18} aria-hidden='true' />
										Работа
									</button>
									<ActionsMenu label='Действия с помещением' actions={[
										{ label: 'Переименовать', onClick: () => showModalPlace(place, 'EDIT') },
										{ label: isCollapsed ? 'Развернуть работы' : 'Свернуть работы', onClick: () => toggleCollapse(place.id) },
										{ label: 'Изменить порядок работ', onClick: () => setIsReorder(true), disabled: place.works.length === 0 },
										{ label: 'Удалить помещение', onClick: () => showModalPlace(place, 'DELETE') }
									]} />
								</div>
							</div>

							{/* Список работ + DnD */}
							{!isCollapsed && (
								<div className='flex flex-col gap-5'>
									{place.works.length === 0 ? (
										<p
											className={`text-sm text-center py-4 ${isDark ? 'text-neutral-600' : 'text-slate-400'}`}
										>
											Нет работ
										</p>
									) : place.works.map((work, workIndex) => (
										<WorkItem
											id={index === 0 ? ['firstWorkItem', 'secondWorkItem'][workIndex] : undefined}
											key={work.id}
											place={place}
											work={work}
										/>
									))}
								</div>
							)}
						</PlaceDropTarget>
					)
				})}
				<DragOverlay dropAnimation={null} style={{ pointerEvents: 'none' }}>
					{activeWork && (
						<WorkItem place={activeWork.place} work={activeWork.work} isOverlay />
					)}
				</DragOverlay>
			</DndContext>

			{/* Модалки */}
			<Modal
				isOpen={isDeleteModal}
				onClose={() => setIsDeleteModal(false)}
				description={<><span className='select-none'>Название помещения: </span><span className='select-text'>{editingPlace?.name}</span></>}
				title='Уверены, что хотите удалить помещение?'
				buttons={{
					grey: { title: 'Нет', onClick: () => setIsDeleteModal(false) },
					blue: {
						title: 'Удалить',
						onClick: () => {
							setIsDeleteModal(false)
							if (!editingPlace) return
							removeCollapse(editingPlace.id)
							onRemovePlace(editingPlace.id)
						}
					}
				}}
			/>
			<PlaceModal
				open={isPlaceEditModal}
				value={editingPlace?.name}
				placeId={editingPlace?.id}
				onClose={() => setIsPlaceEditModal(false)}
			/>
		</>
	)
}
