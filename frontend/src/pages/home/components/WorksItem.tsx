import { useDraggable } from '@dnd-kit/core'
import { GripVertical, Trash2 } from 'lucide-react'
import { useEffect, useRef, type PointerEvent } from 'react'
import { Link } from 'react-router-dom'
import { useSmetaStore } from '../../../store/smetaStore'
import { type Place, type Work } from '../../../types'
import { useLongPress } from '../../../utils/hooks/useLongPress'
import { useProjectPath } from '../../projects/useProjectPath'

interface Props {
	place: Place
	work: Work
	id?: string
	isOverlay?: boolean
	desktop?: boolean
	onDelete?: () => void
	swipeOpen?: boolean
	onSwipeOpenChange?: (open: boolean) => void
}

const swipeDistance = 112

export default function WorkItem({
	place,
	work,
	isOverlay = false,
	desktop = false,
	onDelete,
	id,
	swipeOpen = false,
	onSwipeOpenChange
}: Props) {
	const projectPath = useProjectPath()
	const { isReorder: reorderMode, setIsReorder, showTour } = useSmetaStore()
	const isReorder = !desktop && reorderMode
	const swipeStrip = useRef<HTMLDivElement>(null)
	const swipeStart = useRef<{ pointerId: number; x: number; y: number; tracking: boolean } | null>(null)
	const deletePress = useRef<{ pointerId: number; x: number; y: number } | null>(null)
	const ignoreDeleteClick = useRef(false)
	const ignoreSwipeClick = useRef(false)
	const swipeFrame = useRef(0)
	const canSwipe = !isOverlay && !isReorder && !showTour && !desktop && Boolean(onSwipeOpenChange)
	const canReorder = !isOverlay && (desktop || isReorder)

	const {
		attributes,
		listeners,
		setNodeRef: setDraggableRef,
		setActivatorNodeRef,
		isDragging
	} = useDraggable({
		id: isOverlay ? `overlay:${work.id}` : work.id,
		disabled: !canReorder,
		data: { placeId: place.id, workId: work.id }
	})

	const amount = (work.quantity * work.price).toLocaleString('ru-RU')
	const price = work.price.toLocaleString('ru-RU')

	const longPressEvents = useLongPress(() => {
		ignoreSwipeClick.current = true
		onSwipeOpenChange?.(false)
		setIsReorder(true)
	}, 800)

	useEffect(() => () => cancelAnimationFrame(swipeFrame.current), [])

	useEffect(() => {
		if (!canSwipe || !swipeOpen) return
		const closeOutside = (event: globalThis.PointerEvent) => {
			if (event.target instanceof Node && !swipeStrip.current?.contains(event.target)) onSwipeOpenChange?.(false)
		}
		document.addEventListener('pointerdown', closeOutside)
		return () => document.removeEventListener('pointerdown', closeOutside)
	}, [canSwipe, onSwipeOpenChange, swipeOpen])

	const handleSwipeStart = (event: PointerEvent<HTMLAnchorElement>) => {
		if (!event.isPrimary) return
		ignoreSwipeClick.current = false
		swipeStart.current = null
		if (!canSwipe || event.button !== 0) return
		if (event.pointerType === 'mouse' && event.target instanceof Element && event.target.closest('.select-text')) return

		swipeStart.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, tracking: false }
	}

	const handleSwipeMove = (event: PointerEvent<HTMLAnchorElement>) => {
		const start = swipeStart.current
		if (!start || start.pointerId !== event.pointerId) return
		if (event.pointerType === 'mouse' && !event.buttons) {
			finishSwipe(event)
			return
		}
		const dx = event.clientX - start.x
		const dy = event.clientY - start.y
		if (!start.tracking) {
			if (Math.max(Math.abs(dx), Math.abs(dy)) < 10) return
			if (Math.abs(dx) <= Math.abs(dy) || (!swipeOpen && dx > 0)) {
				swipeStart.current = null
				return
			}
			start.tracking = true
			ignoreSwipeClick.current = true
			longPressEvents.onTouchCancel()
			event.currentTarget.dataset.swiping = ''
			if (event.pointerType === 'mouse') event.currentTarget.setPointerCapture(event.pointerId)
		}
		const row = event.currentTarget
		const offset = Math.max(0, Math.min(swipeDistance, (swipeOpen ? swipeDistance : 0) - dx))
		cancelAnimationFrame(swipeFrame.current)
		swipeFrame.current = requestAnimationFrame(() => {
			row.style.setProperty('--swipe-x', `${-offset}px`)
		})
	}

	const finishSwipe = (event: PointerEvent<HTMLAnchorElement>) => {
		const start = swipeStart.current
		if (!start || start.pointerId !== event.pointerId) return
		swipeStart.current = null
		if (!start.tracking) return
		cancelAnimationFrame(swipeFrame.current)
		const row = event.currentTarget
		const offset = (swipeOpen ? swipeDistance : 0) - (event.clientX - start.x)
		const open = event.type === 'pointerup' ? offset > swipeDistance / 2 : swipeOpen
		// Commit the snap target before releasing the temporary pointer offset.
		row.toggleAttribute('data-open', open)
		delete row.dataset.swiping
		row.style.removeProperty('--swipe-x')
		onSwipeOpenChange?.(open)
	}

	const deleteWork = () => {
		onSwipeOpenChange?.(false)
		onDelete?.()
	}

	const handleDeletePress = (event: PointerEvent<HTMLButtonElement>) => {
		ignoreDeleteClick.current = false
		if (event.pointerType !== 'touch' || !event.isPrimary || event.button !== 0) return
		deletePress.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY }
	}

	const cancelMovedDeletePress = (event: PointerEvent<HTMLButtonElement>) => {
		const press = deletePress.current
		if (press?.pointerId === event.pointerId && Math.hypot(event.clientX - press.x, event.clientY - press.y) > 8) {
			deletePress.current = null
		}
	}

	const finishDeletePress = (event: PointerEvent<HTMLButtonElement>) => {
		cancelMovedDeletePress(event)
		if (event.pointerType !== 'touch') return
		// Wait for click before removing the row so the next link cannot receive the tap.
		ignoreDeleteClick.current = deletePress.current?.pointerId !== event.pointerId ||
			!event.currentTarget.contains(document.elementFromPoint(event.clientX, event.clientY))
		deletePress.current = null
	}

	const handleLinkClick = (e: React.MouseEvent) => {
		const selection = window.getSelection()
		if (e.detail > 0 && ignoreSwipeClick.current) {
			e.preventDefault()
			e.stopPropagation()
		} else if (isReorder) {
			e.preventDefault()
		} else if (canSwipe && swipeOpen) {
			e.preventDefault()
			onSwipeOpenChange?.(false)
		} else if (e.detail > 0 && selection && !selection.isCollapsed && selection.containsNode(e.currentTarget, true)) {
			e.preventDefault()
		}
	}

	const workIndex = place.works.indexOf(work) + 1
	const copyable = isReorder || showTour ? undefined : 'select-text'
	const rowClass = 'estimate-row flex min-h-14 min-w-0 flex-1 items-center gap-3 py-2.5'
	const body = (
		<>
			<div className='work-description min-w-0 flex-1'>
				<p className='wrap-anywhere text-[15px] leading-snug font-semibold'>
					<span className='font-normal tabular-nums text-slate-600 select-none dark:text-neutral-400'>{workIndex}.{'\u00a0'}</span>
					<span className={copyable}>{work.name}</span>
				</p>
				<p className='mt-1 wrap-anywhere text-xs tabular-nums text-slate-600 dark:text-neutral-400'>
					<span className={copyable}>{work.quantity.toLocaleString('ru-RU')} {work.unit}</span>
					<span className='select-none'> × </span>
					<span className={copyable}>{price} ₽</span>
				</p>
			</div>
			<p className='max-w-[45%] shrink-0 wrap-anywhere text-right text-sm font-semibold tabular-nums'>{amount} ₽</p>
		</>
	)

	return (
		<div
			id={id}
			data-work-id={isOverlay ? undefined : work.id}
			data-work-index={isOverlay ? undefined : workIndex - 1}
			ref={isOverlay ? undefined : setDraggableRef}
			className={`relative ${isOverlay ? '' : 'border-b border-slate-200 dark:border-neutral-800'} ${isDragging ? 'opacity-30' : ''}`}
		>
			<div
				ref={swipeStrip}
				className={`relative flex items-center ${desktop ? 'gap-2' : 'gap-0'} ${isOverlay ? 'cursor-grabbing rounded-xl bg-white px-3 shadow-xl dark:bg-neutral-900' : ''} ${canSwipe ? 'overflow-hidden' : ''}`}
			>
				{!isOverlay && (
					<button
						ref={setActivatorNodeRef}
						type='button'
						{...attributes}
						{...listeners}
						aria-label={`Переместить работу «${work.name}»`}
						data-work-drag=''
						disabled={!canReorder}
						aria-hidden={!canReorder}
						title='Перетащите для изменения порядка'
						className='ui-control work-tool grid size-12 shrink-0 cursor-grab touch-none place-items-center rounded-xl text-slate-600 hover:bg-slate-100 [-webkit-touch-callout:none] dark:text-neutral-300 dark:hover:bg-neutral-800'
					>
						<GripVertical size={21} aria-hidden='true' />
					</button>
				)}
				{isOverlay ? <div className={rowClass}>{body}</div> : (
					<Link
						{...(!isReorder && !desktop && longPressEvents)}
						to={`${projectPath}/works/${place.id}/${work.id}`}
						data-work-link=''
						data-open={swipeOpen && canSwipe ? '' : undefined}
						aria-label={work.name}
						aria-description={`Позиция ${workIndex}`}
						aria-keyshortcuts={canSwipe ? 'ArrowLeft Delete' : undefined}
						onClick={handleLinkClick}
						onPointerDown={handleSwipeStart}
						onPointerMove={handleSwipeMove}
						onPointerUp={finishSwipe}
						onPointerCancel={event => {
							longPressEvents.onTouchCancel()
							finishSwipe(event)
						}}
						onLostPointerCapture={event => {
							if (event.target === event.currentTarget) finishSwipe(event)
						}}
						onKeyDown={event => {
							if (!canSwipe) return
							if (event.key === 'ArrowLeft' || event.key === 'Delete') {
								event.preventDefault()
								onSwipeOpenChange?.(true)
							} else if (event.key === 'ArrowRight') {
								onSwipeOpenChange?.(false)
							}
						}}
						onContextMenu={event => {
							if (window.matchMedia('(pointer: coarse)').matches) event.preventDefault()
						}}
						tabIndex={isReorder ? -1 : undefined}
						draggable={false}
						className={`${rowClass} no-touch-selection relative z-10 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-inset ${canSwipe ? 'work-swipe-row touch-pan-y bg-white dark:bg-neutral-950' : ''}`}
						style={canSwipe ? { '--swipe-open-x': `${-swipeDistance}px` } as React.CSSProperties : undefined}
					>
						{body}
					</Link>
				)}
				{canSwipe && (
					<button
						type='button'
						aria-label='Удалить работу'
						title='Удалить работу'
						disabled={!swipeOpen}
						aria-hidden={!swipeOpen}
						onClick={event => {
							if (!event.detail || !ignoreDeleteClick.current) deleteWork()
						}}
						onPointerDown={handleDeletePress}
						onPointerMove={cancelMovedDeletePress}
						onPointerUp={finishDeletePress}
						onPointerCancel={() => { deletePress.current = null }}
						className='work-swipe-delete absolute top-0 right-0 bottom-0 my-auto flex h-12 w-25 items-center justify-center gap-1.5 rounded-xl bg-red-700 px-2 text-sm font-semibold text-white hover:bg-red-800'
					>
						<Trash2 size={20} aria-hidden='true' />
						Удалить
					</button>
				)}
				{!isOverlay && !showTour && (
					<button
						type='button'
						aria-label='Удалить работу'
						title='Удалить работу'
						aria-description={work.name}
						disabled={!canReorder}
						aria-hidden={!canReorder}
						onClick={deleteWork}
						className='ui-control work-tool grid size-12 shrink-0 place-items-center rounded-xl text-red-700 hover:bg-red-100 dark:text-red-400 dark:hover:bg-red-950'
					>
						<Trash2 size={20} aria-hidden='true' />
					</button>
				)}

			</div>
		</div>
	)
}
