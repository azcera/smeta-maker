import { useDraggable } from '@dnd-kit/core'
import { Menu, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState, type PointerEvent } from 'react'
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
	swipeOpen?: boolean
	onSwipeOpenChange?: (open: boolean) => void
}

const actionWidth = 96

export default function WorkItem({
	place,
	work,
	isOverlay = false,
	id,
	swipeOpen = false,
	onSwipeOpenChange
}: Props) {
	const projectPath = useProjectPath()
	const { removeWork, viewType, isReorder, setIsReorder, isSolidView, showTour } =
		useSmetaStore()
	const swipeStrip = useRef<HTMLDivElement>(null)
	const swipeStart = useRef<{ pointerId: number; x: number; y: number; tracking: boolean } | null>(null)
	const deletePress = useRef<{ pointerId: number; x: number; y: number } | null>(null)
	const deleteStarted = useRef(false)
	const ignoreSwipeClick = useRef(false)
	const [swipeOffset, setSwipeOffset] = useState<number | null>(null)
	const canSwipe = !isOverlay && !isReorder && !showTour && Boolean(onSwipeOpenChange)
	const revealDelete = canSwipe && (swipeOpen || swipeOffset !== null)

	const {
		attributes,
		listeners,
		setNodeRef: setDraggableRef,
		setActivatorNodeRef,
		isDragging
	} = useDraggable({
		id: isOverlay ? `overlay:${work.id}` : work.id,
		disabled: !isReorder || isOverlay,
		data: { placeId: place.id, workId: work.id }
	})

	const showTotal = viewType === 'TOTAL'
	const amount = (work.quantity * work.price).toLocaleString('ru-RU')
	const price = work.price.toLocaleString('ru-RU')

	const longPressEvents = useLongPress(() => {
		onSwipeOpenChange?.(false)
		setIsReorder(true)
	}, 800)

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
			if (event.pointerType === 'mouse') event.currentTarget.setPointerCapture(event.pointerId)
		}
		setSwipeOffset(Math.max(0, Math.min(actionWidth, (swipeOpen ? actionWidth : 0) - dx)))
	}

	const finishSwipe = (event: PointerEvent<HTMLAnchorElement>) => {
		const start = swipeStart.current
		if (!start || start.pointerId !== event.pointerId) return
		swipeStart.current = null
		setSwipeOffset(null)
		if (start.tracking && event.type === 'pointerup') {
			const offset = (swipeOpen ? actionWidth : 0) - (event.clientX - start.x)
			onSwipeOpenChange?.(offset > actionWidth / 2)
		}
	}

	const deleteWork = () => {
		if (deleteStarted.current) return
		deleteStarted.current = true
		onSwipeOpenChange?.(false)
		removeWork(place.id, work.id)
	}

	const handleDeletePress = (event: PointerEvent<HTMLButtonElement>) => {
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
		const press = deletePress.current
		deletePress.current = null
		if (press?.pointerId !== event.pointerId) return
		if (event.currentTarget.contains(document.elementFromPoint(event.clientX, event.clientY))) deleteWork()
	}

	const handleLinkClick = (e: React.MouseEvent) => {
		const selection = window.getSelection()
		if (isReorder || (e.detail > 0 && ignoreSwipeClick.current)) {
			e.preventDefault()
		} else if (swipeOpen) {
			e.preventDefault()
			onSwipeOpenChange?.(false)
		} else if (e.detail > 0 && selection && !selection.isCollapsed && selection.containsNode(e.currentTarget, true)) {
			e.preventDefault()
		}
	}

	const workIndex = place.works.indexOf(work) + 1
	const copyable = isReorder || showTour ? undefined : 'select-text pointer-coarse:select-none!'
	const rowClass = `flex min-w-0 flex-1 items-center gap-3 rounded-md [-webkit-touch-callout:none] ${isSolidView ? 'min-h-11 py-2' : 'min-h-14 py-2.5'}`
	const body = (
		<>
			<div className='min-w-0 flex-1'>
				<p className='wrap-anywhere text-[15px] leading-snug font-semibold'>
					<span className='font-normal tabular-nums text-slate-600 select-none dark:text-neutral-400'>{workIndex}.{'\u00a0'}</span>
					<span className={copyable}>{work.name}</span>
				</p>
				{!isSolidView && (
					<p className='mt-1 wrap-anywhere text-xs tabular-nums text-slate-600 dark:text-neutral-400'>
						<span className={copyable}>{work.quantity.toLocaleString('ru-RU')} {work.unit}</span>
						{showTotal ? (
							<><span className='select-none'> × </span><span className={copyable}>{price} ₽</span></>
						) : <span className='select-none'> · Всего {amount} ₽</span>}
					</p>
				)}
			</div>
			{!isSolidView && (
				<p className='max-w-[45%] shrink-0 wrap-anywhere text-right text-sm font-semibold tabular-nums'>
					<span className={showTotal ? undefined : copyable}>{showTotal ? amount : price} ₽</span>
					{!showTotal && <span className='block text-xs font-normal text-slate-600 dark:text-neutral-400'>за ед.</span>}
				</p>
			)}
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
				className={`relative flex items-center gap-2 ${isOverlay ? 'cursor-grabbing rounded-xl bg-white px-3 shadow-xl dark:bg-neutral-900' : ''} ${isReorder && !isDragging && !isOverlay ? 'animate-wiggle motion-reduce:animate-none!' : ''} ${canSwipe ? 'overflow-hidden' : ''}`}
			>
				{isOverlay ? <div className={rowClass}>{body}</div> : (
					<Link
						{...longPressEvents}
						to={`${projectPath}/works/${place.id}/${work.id}`}
						aria-label={work.name}
						aria-description={`Позиция ${workIndex}`}
						aria-keyshortcuts={canSwipe ? 'ArrowLeft Delete' : undefined}
						onClick={handleLinkClick}
						onPointerDown={handleSwipeStart}
						onPointerMove={handleSwipeMove}
						onPointerUp={finishSwipe}
						onPointerCancel={finishSwipe}
						onLostPointerCapture={event => {
							if (event.target === event.currentTarget) finishSwipe(event)
						}}
						onKeyDown={event => {
							if (!canSwipe) return
							if (event.key === 'ArrowLeft' || event.key === 'Delete') {
								event.preventDefault()
								onSwipeOpenChange?.(true)
							} else if (event.key === 'Escape' || event.key === 'ArrowRight') {
								onSwipeOpenChange?.(false)
							}
						}}
						onContextMenu={event => {
							if (window.matchMedia('(pointer: coarse)').matches) event.preventDefault()
						}}
						tabIndex={isReorder ? -1 : undefined}
						draggable={false}
						className={`${rowClass} relative z-10 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-inset ${canSwipe ? 'touch-pan-y bg-slate-100 dark:bg-neutral-950' : ''} ${swipeOffset === null ? 'motion-safe:transition-transform motion-safe:duration-150' : ''}`}
						style={revealDelete ? { transform: `translateX(-${swipeOffset ?? actionWidth}px)` } : undefined}
					>
						{body}
					</Link>
				)}
				{revealDelete && (
					<button
						type='button'
						aria-label='Удалить работу'
						title='Удалить работу'
						disabled={!swipeOpen}
						onClick={deleteWork}
						onPointerDown={handleDeletePress}
						onPointerMove={cancelMovedDeletePress}
						onPointerUp={finishDeletePress}
						onPointerCancel={() => { deletePress.current = null }}
						onKeyDown={event => {
							if (event.key === 'Escape') {
								onSwipeOpenChange?.(false)
								swipeStrip.current?.querySelector('a')?.focus()
							}
						}}
						className='absolute inset-y-0 right-0 flex items-center justify-center gap-1.5 bg-red-700 px-2 text-xs font-semibold text-white hover:bg-red-800'
						style={{ width: actionWidth }}
					>
						<Trash2 size={16} aria-hidden='true' />
						Удалить
					</button>
				)}
				{isReorder && !isOverlay && (
					<button
						ref={setActivatorNodeRef}
						type='button'
						aria-label='Изменить порядок'
						{...attributes}
						{...listeners}
						className='grid size-11 shrink-0 touch-none place-items-center rounded-xl bg-slate-200 hover:bg-slate-300 [-webkit-touch-callout:none] dark:bg-neutral-800 dark:hover:bg-neutral-700'
					>
						<Menu size={18} aria-hidden='true' />
					</button>
				)}
			</div>
		</div>
	)
}
