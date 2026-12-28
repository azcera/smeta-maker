import { Check, ChevronDown } from 'lucide-react'
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { useSmetaStore } from '../store/smetaStore'
import { useEscape } from '../utils/hooks/useEscape'

export type SwitcherOption = {
	id: string
	name: string
}

interface Props {
	value: string
	setValue: (value: string) => void
	options: SwitcherOption[]
	className?: string
	buttonClassName?: string
	name: string
	placeholder?: string
	disabled?: boolean
	nativeOnIOS?: boolean
}

export function SelectComponent({
	value,
	setValue,
	className,
	name,
	options,
	buttonClassName,
	placeholder = 'Выберите...',
	disabled = false,
	nativeOnIOS = true
}: Props) {
	const [isOpen, setIsOpen] = useState(false)
	const [isMobile, setIsMobile] = useState(false)
	const containerRef = useRef<HTMLDivElement>(null)
	const triggerRef = useRef<HTMLButtonElement>(null)
	const menuRef = useRef<HTMLUListElement>(null)
	const menuId = useId()
	const expanded = isOpen && !isMobile && !disabled
	const { isDark } = useSmetaStore()
	useEscape(() => {
		setIsOpen(false)
		triggerRef.current?.focus()
	}, expanded, 'popup')

	const themeClasses = isDark
		? 'bg-neutral-800 text-white'
		: 'bg-slate-50 text-black'

	const selected = options.find(o => o.id === value)

	// Определяем мобильное устройство
	useEffect(() => {
		const checkMobile = () => {
			const isIos = nativeOnIOS && /iPhone|iPad|iPod/i.test(navigator.userAgent)
			setIsMobile(isIos)
		}

		checkMobile()
		window.addEventListener('resize', checkMobile)
		return () => window.removeEventListener('resize', checkMobile)
	}, [nativeOnIOS])

	// Keep the menu inside the visible part of the scroll pane, including above a keyboard.
	useLayoutEffect(() => {
		const trigger = triggerRef.current
		const menu = menuRef.current
		if (!expanded || !trigger || !menu) return
		const scroller = trigger.closest('.app-scroll')

		function position() {
			if (!trigger || !menu) return
			const rect = trigger.getBoundingClientRect()
			const bounds = scroller?.getBoundingClientRect()
			const above = rect.top - (bounds?.top ?? 0) - 8
			const below = (bounds?.bottom ?? window.innerHeight) - rect.bottom - 8
			const up = below < Math.min(menu.scrollHeight + 2, 240) && above > below
			menu.style.top = up ? 'auto' : 'calc(100% + 4px)'
			menu.style.bottom = up ? 'calc(100% + 4px)' : 'auto'
			menu.style.maxHeight = `${Math.max(0, Math.min(240, up ? above : below))}px`
		}

		position()
		const observer = new ResizeObserver(position)
		observer.observe(trigger)
		if (scroller) observer.observe(scroller)
		scroller?.addEventListener('scroll', position)
		window.addEventListener('resize', position)
		return () => {
			observer.disconnect()
			scroller?.removeEventListener('scroll', position)
			window.removeEventListener('resize', position)
		}
	}, [expanded, options.length])

	useEffect(() => {
		if (!expanded) return
		function closeOutside(event: Event) {
			if (!containerRef.current?.contains(event.target as Node)) setIsOpen(false)
		}
		document.addEventListener('pointerdown', closeOutside)
		document.addEventListener('focusin', closeOutside)
		return () => {
			document.removeEventListener('pointerdown', closeOutside)
			document.removeEventListener('focusin', closeOutside)
		}
	}, [expanded])

	// ——— Мобильная версия (нативный select) ———
	if (isMobile) {
		return (
			<div
				className={
					className ??
					`${themeClasses} py-1 relative flex p-1 justify-center items-center rounded-lg cursor-pointer select-none max-w-full text-base`
				}
			>
				<select
					aria-label={name}
					disabled={disabled}
					value={value ?? ''}
					onChange={e => setValue(e.target.value)}
					onFocus={() => setIsOpen(true)}
					onBlur={() => setIsOpen(false)}
					className={
						buttonClassName ??
						`${themeClasses} min-h-12 w-full flex items-center justify-between cursor-pointer pr-10 pl-2 focus:outline-0 appearance-none rounded-md truncate`
					}
				>
					{!value && (
						<option
							value=''
							disabled
							hidden
						>
							{placeholder}
						</option>
					)}
					<optgroup label={name}>
						{options.map(o => (
							<option
								key={o.id}
								value={o.id}
							>
								{o.name}
							</option>
						))}
					</optgroup>
				</select>

				<ChevronDown
					className={`
            w-5 h-5 absolute right-3 pointer-events-none
            motion-safe:transition-transform motion-safe:duration-200
            ${isOpen ? 'rotate-180' : 'rotate-0'}
          `}
				/>
			</div>
		)
	}

	// ——— Десктопная версия (кастомный) ———
	return (
		<div
			ref={containerRef}
			className={`${className ?? `${themeClasses} p-1 rounded-lg select-none max-w-full text-base`} flex flex-col`}
		>
			<div className='relative w-full'>
				<button
					ref={triggerRef}
					type='button'
					disabled={disabled}
					aria-label={`${name}: ${selected?.name ?? placeholder}`}
					aria-expanded={expanded}
					aria-controls={expanded ? menuId : undefined}
					onClick={() => setIsOpen(prev => !prev)}
					className={
						buttonClassName ??
						`${themeClasses} min-h-12 w-full flex items-center justify-between pr-10 pl-2  rounded-md truncate text-left`
					}
				>
					<span className='truncate'>{selected?.name ?? placeholder}</span>
				</button>

				<ChevronDown
					className={`
	          w-5 h-5 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none
	          motion-safe:transition-transform motion-safe:duration-200
	          ${isOpen ? 'rotate-180' : 'rotate-0'}
	        `}
				/>

				{expanded && (
					<ul
						ref={menuRef}
						id={menuId}
						aria-label={name}
						className='enter-fade absolute inset-x-0 z-30 overflow-y-auto overscroll-contain rounded-xl border border-slate-200 bg-white p-1 shadow-lg dark:border-neutral-700 dark:bg-neutral-900'
					>
						{options.map(option => (
							<li key={option.id}>
								<button
									type='button'
									aria-pressed={option.id === value}
									onClick={() => {
										setValue(option.id)
										setIsOpen(false)
										triggerRef.current?.focus({ preventScroll: true })
									}}
									className='flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm wrap-anywhere hover:bg-slate-100 aria-pressed:bg-blue-50 aria-pressed:font-semibold aria-pressed:text-blue-700 dark:hover:bg-neutral-800 dark:aria-pressed:bg-blue-950 dark:aria-pressed:text-blue-300'
								>
									{option.name}
									{option.id === value && <Check size={17} className='shrink-0' aria-hidden='true' />}
								</button>
							</li>
						))}
					</ul>
				)}
			</div>
		</div>
	)
}
