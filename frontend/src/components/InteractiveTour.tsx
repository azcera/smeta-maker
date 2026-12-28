import { ArrowRight, CircleHelp, X } from 'lucide-react'
import { useId, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useLocation, useNavigate } from 'react-router-dom'
import { trainingProjectId, useSmetaStore } from '../store/smetaStore'
import { TourPopover } from './TourPopover'
import '../tour.css'

const trainingPath = `/projects/${trainingProjectId}`
const lastStep = 8
const tourControl = 'button, a[href], input, select, textarea, summary, [role="separator"], [data-menu-backdrop]'

interface Hint {
	selector: string
	title: string
	description: string
	next?: boolean
	slot?: string
	allowed?: string
}

function currentHint(step: number, readyToSort: boolean): Hint {
	if (step === 5 && document.getElementById('estimate-preview-title')) {
		return {
			selector: '#estimate-preview-title',
			title: 'Смета готова',
			description: 'Проверьте суммы. Здесь можно скачать файл Excel или поделиться им. «Далее» вернёт вас в меню.',
			allowed: '[aria-labelledby="estimate-preview-title"] header button',
			next: true
		}
	}

	const mobileMenu = document.getElementById('mobile-workspace-menu')
	const menuSlot = mobileMenu?.dataset.open === 'true' ? 'menu-tour-slot' : undefined
	if (step >= 4 && step <= 6) {
		if (mobileMenu && !menuSlot) return {
			selector: '#mobile-menu-button',
			title: 'Откройте меню',
			description: 'Нажмите кнопку с тремя полосками слева от названия проекта.'
		}
		if (document.querySelector('#workspace-projects:disabled')) return {
			selector: '#workspace-menu-toggle',
			title: 'Разверните меню',
			description: 'Нажмите выделенную кнопку слева, чтобы увидеть проекты и действия с ними.'
		}
	}

	if (step === 1 || (step === 2 && !readyToSort)) {
		const fields = document.getElementById('work-form-fields')
		if (fields) {
			const name = fields.querySelector<HTMLTextAreaElement>('#work-name')
			const count = fields.querySelector('#countInput:enabled')
			return {
				selector: !name?.value ? '#work-name' : count ? '#countInput' : '#work-price',
				slot: 'work-form-tour-slot',
				title: !name?.value ? 'Введите название работы' : count ? 'Укажите количество' : 'Укажите цену за весь комплекс',
				description: !name?.value
					? 'Например, «Покраска стен». Выберите единицу измерения, укажите цену и нажмите «Добавить работу».'
					: count
						? 'Введите объём, например 10. Проверьте цену за единицу и нажмите «Добавить работу».'
						: 'Для комплекса количество равно 1. Проверьте цену и нажмите «Добавить работу».',
				allowed: '#editingPage'
			}
		}

		if (document.getElementById('work-search-tour-slot')) {
			const work = document.querySelector('[data-work]')
			const category = document.querySelector('#categoriesToSelect button')
			const search = document.getElementById('tour-work-search')
			return {
				selector: work ? '[data-work]' : category ? '#categoriesToSelect button' : search ? '#tour-work-search' : '#work-manual-button',
				slot: 'work-search-tour-slot',
				title: work ? 'Выберите работу' : category ? 'Откройте категорию' : 'Найдите работу',
				description: work
					? 'Нажмите на нужную строку. Название, единица измерения и цена подставятся автоматически.'
					: category
						? 'Нажмите на любую категорию, чтобы увидеть расценки. Для своей работы выберите «Создать вручную».'
						: 'Введите хотя бы две буквы названия. Если работы нет в списке, нажмите «Создать вручную».',
				allowed: '#categoriesToSelect, #worksToSelect, #tour-work-search, #work-manual-button, .workspace-page:has(#work-search-tour-slot) header button'
			}
		}
	}

	switch (step) {
		case 0:
			return document.querySelector('#placeModalInput') ? {
				selector: '#placeModalInput',
				slot: 'place-tour-slot',
				title: 'Назовите помещение',
				description: 'Нажмите «Кухня», чтобы сразу добавить её. Или введите своё название и нажмите «Добавить».'
			} : {
				selector: '#addPlaceButton',
				title: 'Добавьте помещение',
				description: 'Составим учебную смету на две работы. Ваши проекты не изменятся. Нажмите «Помещение».'
			}
		case 1:
			return {
				selector: '#addWorkButton',
				title: 'Добавьте работу',
				description: 'Нажмите «Работа» под названием помещения. Вы сможете выбрать расценку или ввести её вручную.'
			}
		case 2:
			return readyToSort ? {
				selector: '[data-work-drag]',
				slot: 'reorder-tour-slot',
				title: 'Поменяйте работы местами',
				description: 'Перетащите первую работу за точки слева ниже второй. На телефоне кнопки перемещения и удаления открываются по нажатию «Править работы» рядом с итогом.',
				next: true,
				allowed: '[data-work-drag]'
			} : {
				selector: '#addWorkButton',
				title: 'Добавьте вторую работу',
				description: 'Снова нажмите «Работа» и выберите другую позицию. Затем попробуем поменять их местами.'
			}
		case 3:
			return {
				selector: '#project-name-button',
				title: 'Название проекта',
				description: 'Нажмите на название вверху, чтобы изменить его, или выберите «Далее», чтобы оставить как есть.',
				next: true
			}
		case 4: {
			const expanded = document.getElementById('workspace-projects')?.getAttribute('aria-expanded') === 'true'
			return {
				selector: '#workspace-projects',
				slot: menuSlot,
				title: expanded ? 'Список проектов' : 'Список свёрнут',
				description: expanded
					? 'Кнопка «Проекты» сворачивает список. После обучения удерживайте название проекта, чтобы переименовать или удалить его.'
					: 'Текущий проект остаётся под рукой. Нажмите «Проекты», чтобы увидеть остальные, или «Далее», чтобы перейти к экспорту.',
				next: true
			}
		}
		case 5:
			return {
				selector: '#generate-estimate',
				slot: menuSlot,
				title: 'Экспорт сметы',
				description: 'Нажмите «Экспорт», чтобы посмотреть смету перед скачиванием. Для пропуска нажмите «Далее».',
				next: true
			}
		case 6:
			return {
				selector: '#settingsButton',
				slot: menuSlot,
				title: 'Откройте настройки проекта',
				description: 'Нажмите «Настройки» под названием текущего проекта.'
			}
		case 7:
			return {
				selector: '#project-settings-page header button',
				title: 'Параметры сметы',
				description: 'Здесь можно учесть доставку и вынос мусора, вывести итоги по комнатам. Нажмите стрелку вверху слева, чтобы вернуться.',
				allowed: '#project-name-settings'
			}
		default:
			return document.getElementById('ai-chat-title') ? {
				selector: '#ai-chat-title',
				title: 'Чат с нейросетью',
				description: 'Например, напишите «Добавь покраску стен, 10 м²». Проверьте черновик перед применением. «Готово» завершит обучение.',
				allowed: '.chat-page form, .chat-page [role="log"] button, .chat-page section, button[title="История чатов"], button[aria-label="Новый чат"]',
				next: true
			} : {
				selector: '#workspace-ai-link',
				title: 'Чат с нейросетью',
				description: 'Откройте помощника кнопкой со звёздочками в заголовке сметы.'
			}
	}
}

export default function InteractiveTour({ onClosePreview }: { onClosePreview: () => void }) {
	const { pathname, key } = useLocation()
	const navigate = useNavigate()
	const step = useSmetaStore(state => state.tourStep ?? 0)
	const trainingOpen = useSmetaStore(state => state.activeProjectId === trainingProjectId)
	const hasPlace = useSmetaStore(state => state.places.length > 0)
	const hasWork = useSmetaStore(state => state.places.some(place => place.works.length))
	const orderedWorks = useSmetaStore(state => state.places[0]?.works)
	const order = orderedWorks?.map(work => work.id).join(',')
	const readyToSort = (orderedWorks?.length ?? 0) >= 2
	const originalOrder = useRef<string | undefined>(undefined)
	const [view, setView] = useState<{ hint: Hint; target: HTMLElement | null; slot: HTMLElement | null; paused: boolean }>()
	const titleId = useId()
	const nextButton = useRef<HTMLButtonElement>(null)
	const focusAfterNext = useRef(false)
	const enteredTraining = useRef(false)
	const previousRoute = useRef(key)
	const inTraining = pathname === trainingPath || pathname.startsWith(trainingPath + '/')

	function finish() {
		const { setTourStep, setShowTour, setIsTourCompleted, setIsReorder } = useSmetaStore.getState()
		setIsReorder(false)
		setIsTourCompleted(true)
		setTourStep(null)
		setShowTour(false)
		if (inTraining) navigate('/', { replace: true })
	}

	useLayoutEffect(() => {
		const { setTourStep, setShowTour, setIsTourCompleted, setIsReorder } = useSmetaStore.getState()
		const routeChanged = previousRoute.current !== key
		previousRoute.current = key
		if (!inTraining) {
			if (enteredTraining.current && (routeChanged || step !== 0)) {
				setIsReorder(false)
				setIsTourCompleted(true)
				setTourStep(null)
				setShowTour(false)
			}
			return
		}
		if (inTraining) enteredTraining.current = true
		if (inTraining && trainingOpen) {
			if (step > 0 && !hasPlace) return setTourStep(0)
			if (step > 1 && !hasWork) return setTourStep(1)
			if (step === 0 && hasPlace) return setTourStep(1)
			if (step === 1 && hasWork && pathname === trainingPath) return setTourStep(2)
		}
		if (step === 2 && readyToSort && pathname === trainingPath) {
			originalOrder.current ??= order
			if (order !== originalOrder.current) {
				setIsReorder(false)
				return setTourStep(3)
			}
			setIsReorder(true)
		} else {
			originalOrder.current = undefined
		}
		if (step === 6 && pathname === trainingPath + '/settings') return setTourStep(7)
		if (step === 7 && pathname === trainingPath) return setTourStep(8)

		let target: HTMLElement | null = null
		let slot: HTMLElement | null = null
		let previousTitle: string | undefined
		let paused = false
		const blocked = new Map<Element, string | null>()
		function unlock(control: Element, tabIndex: string | null) {
			control.removeAttribute('data-tour-blocked')
			if (control.getAttribute('tabindex') !== '-1') return
			if (tabIndex === null) control.removeAttribute('tabindex')
			else control.setAttribute('tabindex', tabIndex)
		}

		function lockControls(hint: Hint) {
			const allowed = hint.allowed ? `${hint.selector}, ${hint.allowed}` : hint.selector
			const dialogs = document.querySelectorAll('.app-modal, dialog[open]')
			const dialog = dialogs[dialogs.length - 1]
			const nextBlocked = new Set(Array.from(document.querySelectorAll(tourControl)).filter(control =>
				!control.closest('.tour-card') && (dialog ? !dialog.contains(control) : !control.closest(allowed))
			))
			for (const [control, tabIndex] of blocked) {
				if (nextBlocked.has(control)) continue
				unlock(control, tabIndex)
				blocked.delete(control)
			}
			for (const control of nextBlocked) {
				if (blocked.has(control)) continue
				blocked.set(control, control.getAttribute('tabindex'))
				control.setAttribute('data-tour-blocked', '')
				control.setAttribute('tabindex', '-1')
			}
		}

		function blockAction(event: Event) {
			if (event instanceof KeyboardEvent && (event.key === 'Tab' || event.key === 'Escape' || event.ctrlKey || event.metaKey)) return
			if (!(event.target instanceof Element) || !event.target.closest('[data-tour-blocked]')) return
			event.preventDefault()
			event.stopPropagation()
		}

		function syncHint() {
			const hint = currentHint(step, readyToSort)
			lockControls(hint)
			const nextSlot = hint.slot ? document.getElementById(hint.slot) : null
			const active = document.activeElement
			const editing = active instanceof HTMLElement && active.matches('input:not([type="hidden"]), select')
				&& nextSlot?.parentElement?.contains(active)
			const element = editing ? active : document.querySelector(hint.selector)
			const nextTarget = element instanceof HTMLElement && !element.closest('[hidden], .hidden, [inert]') ? element : null
			const nextPaused = !nextSlot?.closest('.app-modal') && Boolean(document.querySelector('.app-modal, dialog[open]'))
			if (nextTarget === target && nextSlot === slot && hint.title === previousTitle && nextPaused === paused) return

			target?.removeAttribute('data-tour-highlight')
			target = nextTarget
			slot = nextSlot
			previousTitle = hint.title
			paused = nextPaused
			if (!paused) target?.setAttribute('data-tour-highlight', slot ? 'inline' : 'popover')
			setView({ hint, target, slot, paused })
		}

		syncHint()
		let frame = 0
		function syncAfterFocus() {
			cancelAnimationFrame(frame)
			frame = requestAnimationFrame(syncHint)
		}
		const observer = new MutationObserver(syncHint)
		observer.observe(document.body, {
			childList: true,
			subtree: true,
			attributes: true,
			attributeFilter: ['hidden', 'disabled', 'class', 'data-open', 'open', 'inert', 'aria-expanded']
		})
		const events = ['click', 'auxclick', 'pointerdown', 'keydown', 'contextmenu']
		for (const event of events) document.addEventListener(event, blockAction, true)
		const workName = document.getElementById('work-name')
		workName?.addEventListener('input', syncHint)
		document.addEventListener('focusin', syncAfterFocus)
		document.addEventListener('focusout', syncAfterFocus)
		return () => {
			cancelAnimationFrame(frame)
			observer.disconnect()
			workName?.removeEventListener('input', syncHint)
			document.removeEventListener('focusin', syncAfterFocus)
			document.removeEventListener('focusout', syncAfterFocus)
			for (const event of events) document.removeEventListener(event, blockAction, true)
			for (const [control, tabIndex] of blocked) unlock(control, tabIndex)
			target?.removeAttribute('data-tour-highlight')
		}
	}, [hasPlace, hasWork, inTraining, key, order, pathname, readyToSort, step, trainingOpen])

	useLayoutEffect(() => {
		const target = view?.target
		if (!target || view.paused) return
		if (focusAfterNext.current) {
			focusAfterNext.current = false
			if (document.activeElement === document.body || document.activeElement === nextButton.current ||
				document.activeElement?.hasAttribute('data-tour-blocked')) {
				const element = view.hint.next ? nextButton.current : target
				element?.focus({ preventScroll: true })
			}
		}
		if (document.activeElement?.matches('input, select, textarea')) return
		if (!view.slot || view.slot.id === 'menu-tour-slot') {
			const scroller = target.closest('.app-scroll')
			if (scroller) {
				const visible = scroller.getBoundingClientRect()
				const bounds = target.getBoundingClientRect()
				if (bounds.top < visible.top || bounds.bottom > visible.bottom) {
					target.scrollIntoView({ block: 'nearest', inline: 'nearest' })
				}
			}
		}
	}, [view])

	if (!view || view.paused || !inTraining) return null

	const { hint, target, slot } = view
	const canContinue = hint.next && target
	const card = (
		<aside className={`tour-card${slot ? ' tour-card-inline' : ''}`} aria-labelledby={titleId}>
			<div className='tour-step'>
				<CircleHelp size={15} aria-hidden='true' />
				<span>Обучение · {step + 1} из {lastStep + 1}</span>
			</div>
			<button type='button' aria-label='Закрыть обучение' className='tour-close' onClick={finish}>
				<X size={18} aria-hidden='true' />
			</button>
			<div className='tour-copy' aria-live='polite'>
				<h2 id={titleId}>{hint.title}</h2>
				<p>{hint.description}</p>
			</div>
			{(canContinue || (!target && !slot)) && (
				<div className='tour-actions'>
					<button type='button' ref={nextButton} className='tour-next' onClick={event => {
						if (canContinue) {
							if (step === lastStep) return finish()
							if (step === 2) useSmetaStore.getState().setIsReorder(false)
							focusAfterNext.current = event.detail === 0
							if (step === 5 && document.getElementById('estimate-preview-title')) onClosePreview()
							useSmetaStore.getState().setTourStep(step + 1)
							return
						}
						navigate(step === 7 ? trainingPath + '/settings' : trainingPath)
					}}>
						{!canContinue ? 'Вернуться к шагу' : step === 2 ? 'Пропустить сортировку' : step === lastStep ? 'Готово' : 'Далее'}
						<ArrowRight size={16} aria-hidden='true' />
					</button>
				</div>
			)}
		</aside>
	)
	return slot ? createPortal(card, slot) : <TourPopover target={target}>{card}</TourPopover>
}
