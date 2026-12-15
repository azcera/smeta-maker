import { Pencil, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState, type ComponentProps } from 'react'
import { createPortal } from 'react-dom'
import { NavLink } from 'react-router-dom'
import Modal from '../../components/Modal'
import { controlClass, quietToneClass, surfaceClass } from '../../components/ui/buttonStyles'
import { useSmetaStore } from '../../store/smetaStore'
import { useEscape } from '../../utils/hooks/useEscape'
import { useLongPress } from '../../utils/hooks/useLongPress'
import { ProjectNameDialog } from './ProjectNameDialog'

type Props = Omit<ComponentProps<typeof NavLink>, 'to'> & { projectId: string; name: string }

export function ProjectLink({ projectId, name, children, ...props }: Props) {
	const renameProject = useSmetaStore(state => state.renameProject)
	const deleteProject = useSmetaStore(state => state.deleteProject)
	const [menu, setMenu] = useState<{ x: number; y: number; focus: boolean }>()
	const [dialog, setDialog] = useState<'rename' | 'delete'>()
	const link = useRef<HTMLAnchorElement>(null)
	const popup = useRef<HTMLDivElement>(null)
	const suppressClick = useRef(false)
	const touchInput = useRef(false)
	const press = useLongPress(event => {
		if (!('touches' in event)) return
		const touch = event.touches[0]
		if (touch) openMenu(touch.clientX, touch.clientY, false)
	}, 550)

	function openMenu(x: number, y: number, focus = true) {
		suppressClick.current = true
		setMenu({ x, y, focus })
	}

	function closeMenu() {
		setMenu(undefined)
		link.current?.focus({ preventScroll: true })
	}

	function closeDialog() {
		setDialog(undefined)
		link.current?.focus({ preventScroll: true })
	}

	useEscape(closeMenu, Boolean(menu), 'popup')
	useEffect(() => {
		if (!menu) return
		const panel = popup.current
		if (menu.focus) panel?.querySelector('button')?.focus({ preventScroll: true })
		function dismiss(event: PointerEvent) {
			if (event.target instanceof Node && !panel?.contains(event.target)) setMenu(undefined)
		}
		function reposition() { setMenu(undefined) }
		window.addEventListener('pointerdown', dismiss, true)
		window.addEventListener('resize', reposition)
		return () => {
			window.removeEventListener('pointerdown', dismiss, true)
			window.removeEventListener('resize', reposition)
		}
	}, [menu])

	function selectAction(action: 'rename' | 'delete') {
		setMenu(undefined)
		setDialog(action)
	}

	return (
		<>
			<NavLink
				{...props}
				ref={link}
				to={`/projects/${projectId}`}
				draggable={false}
				onPointerDown={event => {
					suppressClick.current = false
					touchInput.current = event.pointerType === 'touch'
				}}
				onTouchStart={press.onTouchStart}
				onTouchMove={press.onTouchMove}
				onTouchEnd={press.onTouchEnd}
				onTouchCancel={press.onTouchCancel}
				onContextMenu={event => {
					event.preventDefault()
					press.onTouchCancel()
					openMenu(event.clientX, event.clientY, !touchInput.current)
				}}
				onKeyDown={event => {
					if (event.key !== 'ContextMenu' && !(event.shiftKey && event.key === 'F10')) return
					event.preventDefault()
					const bounds = event.currentTarget.getBoundingClientRect()
					openMenu(bounds.left, bounds.bottom)
				}}
				onClick={event => {
					if (suppressClick.current && event.detail > 0) event.preventDefault()
					else props.onClick?.(event)
				}}
			>
				{children}
			</NavLink>
			{menu && createPortal(
				<div
					ref={popup}
					role='group'
					aria-label='Действия с проектом'
					onBlur={event => {
						if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setMenu(undefined)
					}}
					className={`${surfaceClass} enter-options fixed z-[60] grid w-48 gap-1 rounded-xl p-1.5 text-slate-900 shadow-xl dark:text-white`}
					style={{
						left: Math.max(8, Math.min(menu.x, window.innerWidth - 200)),
						top: Math.max(8, Math.min(menu.y, window.innerHeight - 124))
					}}
				>
					<button type='button' onClick={() => selectAction('rename')} className={`${controlClass} ${quietToneClass} flex items-center gap-2 rounded-lg px-3 text-left text-sm`}>
						<Pencil size={16} aria-hidden='true' /> Переименовать
					</button>
					<button type='button' onClick={() => selectAction('delete')} className={`${controlClass} flex items-center gap-2 rounded-lg px-3 text-left text-sm text-red-700 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950`}>
						<Trash2 size={16} aria-hidden='true' /> Удалить
					</button>
				</div>,
				document.body
			)}
			{dialog && createPortal(dialog === 'rename' ? (
				<ProjectNameDialog initialName={name} onClose={closeDialog} onSave={value => {
					renameProject(projectId, value)
					closeDialog()
				}} />
			) : (
				<Modal
					isOpen
					onClose={closeDialog}
					title='Удалить проект?'
					description={`Проект «${name.trim() || 'Без названия'}» и все его работы будут удалены без возможности восстановления.`}
					buttons={{
						grey: { title: 'Отмена', onClick: closeDialog },
						blue: { title: 'Удалить', destructive: true, onClick: () => deleteProject(projectId) }
					}}
				/>
			), document.body)}
		</>
	)
}
