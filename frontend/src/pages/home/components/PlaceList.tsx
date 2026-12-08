import {
	DndContext,
	DragOverlay,
	KeyboardSensor,
	PointerSensor,
	useDroppable,
	useSensor,
	useSensors,
	type CollisionDetection,
	type DragEndEvent,
	type DragMoveEvent,
	type DragStartEvent,
	type Modifier
} from '@dnd-kit/core'
import { Plus } from 'lucide-react'
import { Fragment, useState, type ReactNode } from 'react'
import { useDesktopWorkspace } from '../../../components/layout/workspaceMode'
import Modal from '../../../components/Modal'
import PlaceModal from '../../../components/PlaceModal'
import { useSmetaStore } from '../../../store/smetaStore'
import type { Place, Work } from '../../../types'
import { useEscape } from '../../../utils/hooks/useEscape'
import { ActionsMenu } from './ActionsMenu'
import WorkItem from './WorksItem'

interface PlaceListProps {
	places: Place[]
	isDark: boolean
	onRemovePlace: (id: string) => void
	onAddWorkClick: (placeId: string) => void
}

interface WorkDrop {
	placeId: string
	index: number
}

const detectDrop: CollisionDetection = ({ pointerCoordinates, collisionRect }) => {
	// Hit-test the visible layout, since the preview moves rows during the drag.
	const { x, y } = pointerCoordinates ?? {
		x: collisionRect.left + collisionRect.width / 2,
		y: collisionRect.top + collisionRect.height / 2
	}
	const hit = document.elementFromPoint(x, y)
	const place = hit?.closest<HTMLElement>('[data-work-drop-place]')
	if (!place) return []

	const placeId = place.dataset.workDropPlace
	const slot = hit?.closest<HTMLElement>('[data-work-drop-index]')
	const row = hit?.closest<HTMLElement>('[data-work-index]')
	let index = Number(slot?.dataset.workDropIndex ?? place.dataset.workCount)
	if (!slot && row) {
		const bounds = row.getBoundingClientRect()
		const after = y >= bounds.top + bounds.height / 2
		index = Number(row.dataset.workIndex) + Number(after)
	}
	return [{ id: `place:${placeId}`, data: { placeId, index } }]
}

const keepOverlayAligned: Modifier = ({ transform }) => ({ ...transform, x: 0 })

function PlaceDropTarget({ place, enabled, children }: { place: Place; enabled: boolean; children: ReactNode }) {
	const { setNodeRef } = useDroppable({ id: `place:${place.id}`, disabled: !enabled })
	return (
		<div ref={setNodeRef} data-work-drop-place={place.id} data-work-count={place.works.length} className='w-full space-y-3 rounded-2xl'>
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
		moveWork,
		includePlaceTotals,
		collapsedIds,
		toggleCollapse,
		removeCollapse
	} = useSmetaStore()

	const [isDeleteModal, setIsDeleteModal] = useState(false)
	const [isPlaceEditModal, setIsPlaceEditModal] = useState(false)
	const [editingPlace, setEditingPlace] = useState<Place | undefined>()
	const [revealedWorkId, setRevealedWorkId] = useState<string | null>(null)
	const [dropTarget, setDropTarget] = useState<WorkDrop | null>(null)
	const showWorkActions = useDesktopWorkspace()

	const [activeWork, setActiveWork] = useState<{
		place: Place
		work: Work
		height: number
	} | null>(null)

	useEscape(() => {
		if (!activeWork) {
			document.querySelector<HTMLElement>('[data-work-link][data-open]')?.focus()
			setRevealedWorkId(null)
		}
	}, Boolean(activeWork || (!isReorder && !showWorkActions && revealedWorkId)), 'control')

	const pointerSensor = useSensor(PointerSensor, { activationConstraint: { distance: 8 } })
	const keyboardSensor = useSensor(KeyboardSensor)
	const sensors = useSensors(pointerSensor, showWorkActions ? keyboardSensor : undefined)

	const handleDragStart = ({ active, activatorEvent }: DragStartEvent) => {
		const place = places.find(item => item.id === active.data.current?.placeId)
		const work = place?.works.find(item => item.id === active.id)
		if (!place || !work) return

		const row = activatorEvent.target instanceof Element
			? activatorEvent.target.closest('[data-work-id]')
			: null
		setRevealedWorkId(null)
		setActiveWork({ place, work, height: row?.getBoundingClientRect().height ?? 56 })
	}

	const resetDrag = () => {
		setActiveWork(null)
		setDropTarget(null)
	}

	const handleDragMove = ({ collisions }: DragMoveEvent) => {
		const next = collisions?.[0]?.data as WorkDrop | undefined
		const sourceIndex = activeWork?.place.works.indexOf(activeWork.work)
		const isSourcePosition = next && next.placeId === activeWork?.place.id &&
			(next.index === sourceIndex || next.index - 1 === sourceIndex)
		if (!next || isSourcePosition) {
			setDropTarget(null)
			return
		}
		setDropTarget(current => current?.placeId === next.placeId && current.index === next.index ? current : next)
	}

	const handleDragEnd = ({ collisions }: DragEndEvent) => {
		if ((isReorder || showWorkActions) && activeWork && dropTarget && collisions?.length) {
			moveWork(activeWork.work.id, activeWork.place.id, dropTarget.placeId, dropTarget.index)
		}
		resetDrag()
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
				onDragMove={handleDragMove}
				onDragEnd={handleDragEnd}
				onDragCancel={resetDrag}
			>
				{places.map((place, index) => {
					const isCollapsed = collapsedIds.includes(place.id)
					const placeTotal = place.works.reduce((total, work) => total + work.quantity * work.price, 0)
					const gapIndex = dropTarget?.placeId === place.id ? dropTarget.index : null
					const gap = gapIndex !== null && activeWork && (
						<div
							aria-hidden='true'
							data-work-drop-index={gapIndex}
							className='shrink-0 rounded-xl border-2 border-dashed border-sky-500/70 bg-sky-500/10'
							style={{ height: place.works.length ? activeWork.height : Math.max(60, activeWork.height) }}
						/>
					)
					return (
						<PlaceDropTarget key={place.id} place={place} enabled={isReorder || showWorkActions}>
							<div
								className={`sticky top-0 z-20 flex items-center justify-between gap-2 py-2 has-[[aria-expanded=true]]:z-30 ${
									isDark
										? 'bg-neutral-950 text-white'
										: 'bg-slate-100 text-slate-900'
								}`}
							>
								<div className='min-w-0'>
									<h2 className='no-touch-selection select-text wrap-break-word leading-6 font-semibold'>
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
										className='flex min-h-12 items-center gap-1.5 rounded-xl bg-blue-600 px-3 font-semibold text-white hover:bg-blue-700 dark:hover:bg-blue-500'
									>
										<Plus size={20} aria-hidden='true' />
										Работа
									</button>
									<ActionsMenu label='Действия с помещением' actions={[
										{ label: 'Переименовать', onClick: () => showModalPlace(place, 'EDIT') },
										{ label: isCollapsed ? 'Развернуть работы' : 'Свернуть работы', onClick: () => toggleCollapse(place.id) },
										{ label: 'Удалить помещение', onClick: () => showModalPlace(place, 'DELETE') }
									]} />
								</div>
							</div>

							{/* Список работ + DnD */}
							{isCollapsed ? gap : (
								<div className='flex flex-col'>
									{place.works.length === 0 && !gap && (
										<p
											className={`text-sm text-center py-4 ${isDark ? 'text-neutral-600' : 'text-slate-400'}`}
										>
											Нет работ
										</p>
									)}
									{place.works.map((work, workIndex) => (
										<Fragment key={work.id}>
											{gapIndex === workIndex && gap}
											<div className={dropTarget && activeWork?.work.id === work.id ? 'invisible h-0 overflow-hidden' : undefined}>
												<WorkItem
													id={index === 0 ? ['firstWorkItem', 'secondWorkItem'][workIndex] : undefined}
													place={place}
													work={work}
													showActions={showWorkActions}
													swipeOpen={revealedWorkId === work.id}
													onSwipeOpenChange={open => setRevealedWorkId(current => open ? work.id : current === work.id ? null : current)}
												/>
											</div>
										</Fragment>
									))}
									{gapIndex === place.works.length && gap}
								</div>
							)}
						</PlaceDropTarget>
					)
				})}
				<DragOverlay dropAnimation={null} modifiers={[keepOverlayAligned]} style={{ pointerEvents: 'none' }}>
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
