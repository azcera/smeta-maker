import { worksTotal } from '../../../utils/estimate'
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
import { ChevronRight, Plus, Undo2 } from 'lucide-react'
import { Fragment, useEffect, useState, type ReactNode } from 'react'
import { useDesktopWorkspace } from '../../../components/layout/workspaceMode'
import { DeleteConfirmation } from '../../../components/DeleteConfirmation'
import PlaceModal from '../../../components/PlaceModal'
import { controlClass, secondaryActionClass } from '../../../components/ui/buttonStyles'
import { useSmetaStore } from '../../../store/smetaStore'
import type { Place, Work } from '../../../types'
import { useEscape } from '../../../utils/hooks/useEscape'
import { ActionsMenu } from './ActionsMenu'
import { useWorkMotion } from '../hooks/useWorkMotion'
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

const dropAnimation = { duration: 200, easing: 'cubic-bezier(.2,.8,.25,1)' }
const keepOverlayAligned: Modifier = ({ transform }) => ({ ...transform, x: 0 })

function PlaceDropTarget({ place, enabled, children }: { place: Place; enabled: boolean; children: ReactNode }) {
	const { setNodeRef } = useDroppable({ id: `place:${place.id}`, disabled: !enabled })
	return (
		<div ref={setNodeRef} data-work-drop-place={place.id} data-work-count={place.works.length} className='w-full rounded-2xl'>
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
	const desktop = useDesktopWorkspace()
	const canSort = desktop || isReorder
	const { capture, motionRef } = useWorkMotion()
	const [deleted, setDeleted] = useState<{ placeId: string; work: Work; index: number }[]>([])
	const lastDeleted = deleted.at(-1)

	useEffect(() => {
		if (!lastDeleted) return
		const timer = setTimeout(() => setDeleted([]), 8000)
		return () => clearTimeout(timer)
	}, [lastDeleted])

	function deleteWork(place: Place, work: Work) {
		capture({ removing: work.id })
		setDeleted(items => [...items, { placeId: place.id, work, index: place.works.indexOf(work) }])
		useSmetaStore.getState().removeWork(place.id, work.id)
	}

	function restoreWork() {
		if (!lastDeleted) return
		const { placeId, work, index } = lastDeleted
		capture({ restoring: work.id })
		useSmetaStore.getState().updateProject(state => ({
			places: state.places.map(place => {
				if (place.id !== placeId) return place
				const works = [...place.works]
				works.splice(index, 0, work)
				return { ...place, works }
			})
		}))
		removeCollapse(placeId)
		setDeleted(items => items.slice(0, -1))
	}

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
	}, Boolean(activeWork || (!isReorder && !desktop && revealedWorkId)), 'control')

	// In an empty room the gap replaces the placeholder. Collapsing the source
	// as well would move the entire drop area out from under the pointer.
	const keepSourceHeight = dropTarget && places.find(place => place.id === dropTarget.placeId)?.works.length === 0
	const sourceClass = keepSourceHeight ? 'invisible' : 'invisible h-0 overflow-hidden'
	const pointerSensor = useSensor(PointerSensor, { activationConstraint: { distance: 8 } })
	const keyboardSensor = useSensor(KeyboardSensor)
	const sensors = useSensors(pointerSensor, canSort ? keyboardSensor : undefined)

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
		if (dropTarget) capture({ dragging: activeWork?.work.id })
		setActiveWork(null)
		setDropTarget(null)
	}

	const handleDragMove = ({ collisions }: DragMoveEvent) => {
		const next = collisions?.[0]?.data as WorkDrop | undefined
		const sourceIndex = activeWork?.place.works.indexOf(activeWork.work)
		const isSourcePosition = next && next.placeId === activeWork?.place.id &&
			(next.index === sourceIndex || next.index - 1 === sourceIndex)
		if (!next || isSourcePosition) {
			if (dropTarget) capture({ dragging: activeWork?.work.id })
			setDropTarget(null)
			return
		}
		if (dropTarget?.placeId === next.placeId && dropTarget.index === next.index) return
		capture({ dragging: activeWork?.work.id })
		setDropTarget(next)
	}

	const handleDragEnd = ({ collisions }: DragEndEvent) => {
		if (canSort && activeWork && dropTarget && collisions?.length) {
			moveWork(activeWork.work.id, activeWork.place.id, dropTarget.placeId, dropTarget.index)
			removeCollapse(dropTarget.placeId)
		}
		resetDrag()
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
			<div className='contents' ref={motionRef}>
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
						const placeTotal = worksTotal(place.works)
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
							<PlaceDropTarget key={place.id} place={place} enabled={canSort}>
								<div
									data-room-heading={place.id}
									className={`sticky top-0 z-20 flex items-center justify-between gap-2 py-2 has-[[aria-expanded=true]:not(.room-toggle)]:z-30 ${
										isDark
											? 'bg-neutral-950 text-white'
											: 'bg-white text-slate-900'
									}`}
								>
									<div className='room-title min-w-0 flex-1'>
										<h2 className='min-w-0'>
											<button
												type='button'
												aria-expanded={!isCollapsed}
												aria-controls={`room-works-${place.id}`}
												title={isCollapsed ? 'Развернуть работы' : 'Свернуть работы'}
												className={`${controlClass} room-toggle flex min-w-0 items-center gap-2 rounded-lg text-left leading-6 font-semibold`}
												onClick={() => {
													setRevealedWorkId(null)
													toggleCollapse(place.id)
												}}
											>
												<ChevronRight size={20} aria-hidden='true' className='shrink-0 motion-safe:transition-transform motion-safe:duration-200' />
												<span className='min-w-0 wrap-anywhere'>{place.name}</span>
											</button>
										</h2>
										{includePlaceTotals && (
											<p className='text-sm text-slate-600 dark:text-neutral-400'>
												{placeTotal.toLocaleString('ru-RU')} ₽
											</p>
										)}
									</div>
									{isReorder && !desktop ? (
										<span className='enter-fade flex min-h-12 items-center text-xs text-slate-600 dark:text-neutral-400'>Работ · {place.works.length}</span>
									) : (
										<div className='enter-fade flex shrink-0 items-center gap-2'>
											<button
												id={index === 0 ? 'addWorkButton' : undefined}
												type='button'
												aria-label='Добавить работу'
												onClick={() => onAddWorkClick(place.id)}
												className={secondaryActionClass}
											>
												<Plus size={20} aria-hidden='true' />
												Работа
											</button>
											<ActionsMenu label='Действия с помещением' actions={[
												{ label: 'Переименовать', onClick: () => showModalPlace(place, 'EDIT') },
												{ label: 'Удалить помещение', onClick: () => showModalPlace(place, 'DELETE') }
											]} />
										</div>
									)}
								</div>

								{/* Список работ + DnD */}
								{isCollapsed && gap}
								<div id={`room-works-${place.id}`} className='room-works' inert={isCollapsed}>
									<div className='flex min-h-0 flex-col overflow-clip'>
										{place.works.length === 0 && (!gap || isCollapsed) && (
											<p
												className={`text-sm text-center py-4 ${isDark ? 'text-neutral-400' : 'text-slate-600'}`}
											>
												{canSort ? 'Перетащите работу сюда' : 'Нет работ'}
											</p>
										)}
										{desktop && place.works.length > 0 && (
											<div className="work-columns" aria-hidden="true">
												<span>Работа</span><span>Объём</span><span>Цена за ед.</span><span>Сумма</span>
											</div>
										)}
										{place.works.map((work, workIndex) => (
											<Fragment key={work.id}>
												{!isCollapsed && gapIndex === workIndex && gap}
												<div className={dropTarget && activeWork?.work.id === work.id ? sourceClass : undefined}>
													<WorkItem
														id={index === 0 ? ['firstWorkItem', 'secondWorkItem'][workIndex] : undefined}
														place={place}
														work={work}
														desktop={desktop}
														onDelete={() => deleteWork(place, work)}
														swipeOpen={revealedWorkId === work.id}
														onSwipeOpenChange={open => setRevealedWorkId(current => open ? work.id : current === work.id ? null : current)}
													/>
												</div>
											</Fragment>
										))}
										{!isCollapsed && gapIndex === place.works.length && gap}
									</div>
								</div>
							</PlaceDropTarget>
						)
					})}
					<DragOverlay dropAnimation={window.matchMedia('(prefers-reduced-motion: reduce)').matches ? null : dropAnimation} modifiers={[keepOverlayAligned]} style={{ pointerEvents: 'none' }}>
						{activeWork && (
							<WorkItem place={activeWork.place} work={activeWork.work} isOverlay />
						)}
					</DragOverlay>
				</DndContext>
			</div>

			{lastDeleted && (
				<div className='work-undo enter-options'>
					<span role='status' className='truncate'>Удалено · {lastDeleted.work.name}</span>
					<button type='button' className={`${controlClass} flex shrink-0 items-center gap-1.5 px-2 font-semibold`} onClick={restoreWork}>
						<Undo2 size={16} />Отменить
					</button>
				</div>
			)}

			{isDeleteModal && editingPlace && (
				<DeleteConfirmation
					target='room'
					name={editingPlace.name}
					message={editingPlace.works.length
						? 'Вместе с помещением будут удалены все работы в нём. Отменить удаление нельзя.'
						: 'Помещение будет удалено из сметы. Отменить удаление нельзя.'}
					onClose={() => setIsDeleteModal(false)}
					onConfirm={() => {
						setIsDeleteModal(false)
						setDeleted(items => items.filter(item => item.placeId !== editingPlace.id))
						removeCollapse(editingPlace.id)
						onRemovePlace(editingPlace.id)
					}}
				/>
			)}
			<PlaceModal
				open={isPlaceEditModal}
				value={editingPlace?.name}
				placeId={editingPlace?.id}
				onClose={() => setIsPlaceEditModal(false)}
			/>
		</>
	)
}
