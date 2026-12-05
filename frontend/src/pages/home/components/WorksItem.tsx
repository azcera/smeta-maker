import { useDndContext, useDraggable, useDroppable } from '@dnd-kit/core'
import { useCombinedRefs } from '@dnd-kit/utilities'
import { Menu, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import Modal from '../../../components/Modal'
import { useSmetaStore } from '../../../store/smetaStore'
import { type Place, type Work } from '../../../types'
import { useLongPress } from '../../../utils/hooks/useLongPress'
import { getUnitColor } from '../../../utils/unitColors'
import { useProjectPath } from '../../projects/useProjectPath'

interface Props {
	place: Place
	work: Work
	id?: string
	isOverlay?: boolean
}

export default function WorkItem({
	place,
	work,
	isOverlay = false,
	id
}: Props) {
	const projectPath = useProjectPath()
	const { removeWork, viewType, isReorder, setIsReorder, isSolidView, isDark, showTour } =
		useSmetaStore()
	const [isDeleteModal, setIsDeleteModal] = useState(false)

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
	const { isOver, setNodeRef: setDroppableRef } = useDroppable({
		id: isOverlay ? `overlay:${work.id}` : work.id,
		disabled: !isReorder || isOverlay,
		data: { placeId: place.id, workId: work.id }
	})
	const setNodeRef = useCombinedRefs(setDraggableRef, setDroppableRef)
	const { collisions } = useDndContext()
	const insertAfter = Boolean(collisions?.[0]?.data?.after)

	const sum = viewType === 'TOTAL' ? work.quantity * work.price : work.price

	const longPressEvents = useLongPress(() => setIsReorder(true), 800)

	const handleLinkClick = (e: React.MouseEvent) => {
		const selection = window.getSelection()
		if (isReorder || (e.detail > 0 && selection && !selection.isCollapsed && selection.containsNode(e.currentTarget, true))) {
			e.preventDefault()
		}
	}

	const workIndex = place.works.indexOf(work) + 1
	const copyable = isReorder || showTour ? undefined : 'select-text pointer-coarse:select-none!'
	const body = (
		<>
			<p
				className={`${isSolidView ? 'hidden' : ''} absolute top-4 left-3`}
			>
				{workIndex}.
			</p>
			<p
				className={`wrap-break-word text-[15px] leading-snug font-medium ${isSolidView ? 'pr-11' : 'mb-3 px-11 text-center'}`}
			>
				{isSolidView && <span className='select-none'>{workIndex}. </span>}
				<span className={copyable}>{work.name}</span>
			</p>

			<div className={`gap-2 ${isSolidView ? 'hidden' : 'flex'}`}>
				<span className='flex-1 text-center px-2.5 py-1 rounded-lg text-xs font-medium bg-black/25'>
					<span className='select-none'>×</span><span className={copyable}>{work.quantity}</span>
				</span>
				<span className='flex-1 text-center px-2.5 py-1 rounded-lg text-xs font-medium bg-black/25'>
					<span className={copyable}>{work.unit}</span>
				</span>
				<span className='flex-3 text-center px-2.5 py-1 rounded-lg text-xs font-medium bg-black/25'>
					<span className={viewType === 'QUANTITY' ? copyable : undefined}>{sum.toLocaleString('ru-RU')}</span><span className='select-none'> ₽</span>
				</span>
			</div>
		</>
	)

	return (
		<div
			id={id}
			data-work-id={isOverlay ? undefined : work.id}
			ref={isOverlay ? undefined : setNodeRef}
			className={`relative ${isDragging ? 'opacity-30' : ''}`}
		>
			{isOver && !isDragging && (
				<span
					aria-hidden='true'
					data-drop-position={insertAfter ? 'after' : 'before'}
					className={`pointer-events-none absolute inset-x-1 z-10 h-1 rounded-full bg-sky-400 ring-2 ring-slate-100 before:absolute before:-top-0.5 before:-left-1 before:size-2 before:rounded-full before:bg-sky-400 dark:ring-neutral-950 ${insertAfter ? '-bottom-3' : '-top-3'}`}
				/>
			)}
			<div
				className={`relative rounded-2xl text-white shadow-lg ${isOverlay ? 'cursor-grabbing shadow-2xl' : ''} ${isReorder && !isDragging && !isOverlay ? 'animate-wiggle motion-reduce:animate-none!' : ''}`}
				style={{ backgroundColor: getUnitColor(work.unit, { isDark }) }}
			>
				{isOverlay ? <div className='p-4'>{body}</div> : (
					<Link
						{...longPressEvents}
						to={`${projectPath}/works/${place.id}/${work.id}`}
						aria-label={work.name}
						onClick={handleLinkClick}
						onContextMenu={event => {
							if (window.matchMedia('(pointer: coarse)').matches) event.preventDefault()
						}}
						tabIndex={isReorder ? -1 : undefined}
						draggable={false}
						className='block rounded-2xl p-4 [-webkit-touch-callout:none]'
					>
						{body}
					</Link>
				)}
				{!isOverlay && (
					<button
						ref={setActivatorNodeRef}
						type='button'
						aria-label={isReorder ? 'Изменить порядок' : 'Удалить работу'}
						{...(isReorder ? { ...attributes, ...listeners } : {})}
						onClick={
							isReorder
								? undefined
								: e => {
										e.preventDefault()
										e.stopPropagation()
										setIsDeleteModal(true)
									}
						}
						className={`absolute top-1 right-1 z-10 grid size-11 place-items-center rounded-xl bg-black/20 transition-colors hover:bg-black/40 ${isReorder ? 'touch-none [-webkit-touch-callout:none]' : ''}`}
					>
						{isReorder ? (
							<Menu className='w-4 h-4' />
						) : (
							<Trash2 className='w-4 h-4' />
						)}
					</button>
				)}

				<Modal
					isOpen={isDeleteModal}
					onClose={() => setIsDeleteModal(false)}
					description={<><span className='select-none'>Название работы: </span><span className='select-text'>{work.name}</span></>}
					title='Уверены, что хотите удалить работу?'
					buttons={{
						grey: { title: 'Нет', onClick: () => setIsDeleteModal(false) },
						blue: {
							title: 'Удалить',
							onClick: () => {
								setIsDeleteModal(false)
								removeWork(place.id, work.id)
							}
						}
					}}
				/>
			</div>
		</div>
	)
}
