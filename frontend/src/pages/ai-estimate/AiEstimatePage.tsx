import { ArrowRight, ArrowUp, ArrowUpLeft, FileText, PaintRoller, Grid2X2, Hammer, Sparkles, Check, History, MessageSquare, Plus, X } from 'lucide-react'
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useSmetaStore } from '../../store/smetaStore'
import { Header } from '../../components/layout/Header'
import { trackWorkspaceFooter } from '../../components/layout/workspaceMode'
import { SelectComponent } from '../../components/SelectComponent'
import { DecimalInput } from '../../components/ui/DecimalInput'
import { fieldClass, iconActionClass, primaryActionClass, secondaryActionClass, surfaceClass } from '../../components/ui/buttonStyles'
import { buildDraft, formatMoney } from './aiDraft'
import type { AiReply } from './aiDraft'
import { getChatSession } from './chatSession'
import { RoomDiagram } from './RoomDiagram'

const prompts = [
	[PaintRoller, 'Рассчитать покраску стен в комнате 4 × 5 м'],
	[Grid2X2, 'Составить смету на укладку плитки в ванной'],
	[Hammer, 'Добавить демонтаж старого покрытия на кухне']
] as const

const panel = `${surfaceClass} rounded-2xl`
const primary = primaryActionClass
const field = fieldClass
const headerButton = iconActionClass
const historyDate = new Intl.DateTimeFormat('ru-RU', { dateStyle: 'medium', timeStyle: 'short' })

function CatalogMatches({ rows }: { rows: NonNullable<AiReply['catalog']> }) {
	if (!rows.length) return <p className='mt-2 text-sm'>По этому запросу в справочнике нет совпадений.</p>
	const groups = new Map<string, typeof rows>()
	for (const item of rows) {
		const category = item.category || 'Другие работы'
		const items = groups.get(category)
		if (items) items.push(item)
		else groups.set(category, [item])
	}
	return (
		<details open className='mt-3 space-y-3 border-t border-slate-200 pt-3 dark:border-neutral-800'>
			<summary className='cursor-pointer font-semibold'>Позиции в справочнике ({rows.length})</summary>
			{[...groups].map(([category, items]) => (
				<div key={category}>
					<h3 className='font-medium'>{category}</h3>
					<ul className='mt-1 space-y-1 text-xs text-slate-600 dark:text-neutral-400'>
						{items.map(item => <li key={item.id}>{item.name} · {formatMoney(item.price)} / {item.unit}</li>)}
					</ul>
				</div>
			))}
		</details>
	)
}

type ChatSession = ReturnType<typeof getChatSession>

function DraftReview({ session, newProject }: { session: ChatSession; newProject: boolean }) {
	const { pending, busy } = session.useAiChat()
	const { applyDraft, chooseRate, discardDraft } = session
	const preview = useMemo(() => {
		if (!pending) return null
		try {
			return { draft: buildDraft(pending.base, pending.operations, pending.choices) }
		} catch (error) {
			return { error: error instanceof Error ? error.message : 'Не удалось проверить черновик.' }
		}
	}, [pending])
	if (!pending || !preview) return null
	const { draft, error } = preview
	return (
		<section aria-label='Черновик сметы' className={`${panel} space-y-3 p-4`}>
			<h2 className='font-semibold'>{newProject ? 'Черновик нового проекта' : 'Черновик изменений'}</h2>
			{pending.operations.map((operation, index) => {
				if ((operation.type !== 'addWork' && operation.type !== 'updateWork') || !operation.rates) return null
				const choice = pending.choices[index]
				if (draft && !draft.rateInputs.has(index) && choice?.value !== 'skip') return null
				const selection = choice?.value ?? String(operation.suggestedRate ?? '')
				const existing = operation.type === 'updateWork' ? draft?.estimate.places.flatMap(place => place.works).find(work => work.id === operation.workId) : undefined
				return (
					<div key={index} className='space-y-2 rounded-xl border border-slate-200 p-3 dark:border-neutral-700'>
						<p className='text-sm font-medium'>{operation.name ?? existing?.name ?? 'Работа'}</p>
						<SelectComponent
							name={`Расценка для позиции «${operation.name ?? existing?.name ?? 'Работа'}»`}
							placeholder={operation.rates.length ? 'Расценка' : 'Расценка в справочнике не найдена'}
							className='relative w-full'
							buttonClassName={`${field} flex min-h-12 w-full items-center py-2 pr-10 text-left text-sm enabled:cursor-pointer disabled:opacity-50`}
							value={selection}
							disabled={busy}
							nativeOnIOS={false}
							setValue={value => chooseRate(index, { value })}
							options={[
								{ id: 'skip', name: 'Пропустить позицию' },
								...operation.rates.map(rate => ({ id: String(rate.id), name: `${rate.name} · ${formatMoney(rate.price)} / ${rate.unit}` })),
								{ id: 'manual', name: 'Ввести цену вручную' }
							]}
						/>
						{selection === 'manual' && (
							<label className='block space-y-1 text-sm'>
								<span className='block'>Цена за {operation.unit ?? existing?.unit ?? 'ед.'}, ₽</span>
								<DecimalInput className={`${field} w-full py-2`} value={choice?.manualPrice ?? ''} disabled={busy} onValueChange={manualPrice => chooseRate(index, { value: 'manual', manualPrice })} />
							</label>
						)}
					</div>
				)
			})}
			{error && <p role='alert' className='text-sm text-red-700 dark:text-red-400'>{error}</p>}
			{draft && (
				<>
					{draft.changes.length > 0 && (
						<ul className='divide-y divide-slate-200 text-sm dark:divide-neutral-800'>
							{draft.changes.map((change, index) => <li key={index} className='py-2'>{change}</li>)}
						</ul>
					)}
					{draft.unresolved ? (
						<>
							<p className='text-sm font-semibold'>По работам с расценкой и включённым расходам {formatMoney(draft.total)}</p>
							<p className='text-sm'>Выберите расценку, введите цену или пропустите позицию.</p>
						</>
					) : <p className='text-sm font-semibold'>{draft.changes.length ? `Итого по смете ${formatMoney(draft.total)}` : 'Нет изменений для применения.'}</p>}
				</>
			)}
			<div className='flex flex-wrap items-center gap-3'>
				<button type='button' className={`${primary} px-4`} disabled={busy || !draft || draft.unresolved || !draft.changes.length} onClick={applyDraft}>
					{newProject ? 'Создать проект' : 'Применить к смете'}
				</button>
				<button type='button' className={secondaryActionClass} disabled={busy} onClick={discardDraft}>Отклонить</button>
			</div>
		</section>
	)
}

function Clarification({ question, options, send }: NonNullable<AiReply['clarification']> & { send: ChatSession['sendChatMessage'] }) {
	const [answer, setAnswer] = useState('')
	return (
		<fieldset className='mt-3 space-y-2 border-t border-slate-200 pt-2 dark:border-neutral-700'>
			<legend className='font-medium'>{question}</legend>
			{[...new Set(options)].map(option => (
				<label key={option} className='flex min-h-10 cursor-pointer items-start gap-2 rounded-md p-2 hover:bg-slate-100 dark:hover:bg-neutral-800'>
					<input type='radio' name='ai-clarification' className='mt-0.5 cursor-pointer' checked={answer === option} onChange={() => setAnswer(option)} />
					<span>{option}</span>
				</label>
			))}
			<button type='button' disabled={!answer} onClick={() => void send(answer)} className={`${primary} px-4`}>Подтвердить</button>
		</fieldset>
	)
}

export default function AiEstimatePage() {
	const { projectId } = useParams()
	const projectPath = projectId ? `/projects/${projectId}` : '/'
	const session = getChatSession(projectId)
	const { openChat, sendChatMessage, setChatText, startNewChat } = session
	const navigate = useNavigate()
	const { messages, plans, text, busy, error, chatId, history, historyError } = session.useAiChat()
	const projectName = useSmetaStore(state => state.objectName)
	const welcome = !messages.length && !busy && !error && !plans.length
	const [historyOpen, setHistoryOpen] = useState(false)
	const historyId = useId()
	const historyTitle = useId()
	const historyDialog = useRef<HTMLDialogElement>(null)
	const historyButton = useRef<HTMLButtonElement>(null)
	const messageList = useRef<HTMLDivElement>(null)
	const lastMessage = useRef<HTMLDivElement>(null)
	const pinnedToEnd = useRef(true)
	const listHeight = useRef(0)
	const previousChat = useRef<string | undefined>(undefined)
	const requestInput = useRef<HTMLTextAreaElement>(null)

	function closeHistory() {
		historyDialog.current?.close()
	}

	function showHistory() {
		requestInput.current?.blur()
		historyDialog.current?.showModal()
		setHistoryOpen(true)
	}

	useLayoutEffect(() => {
		const list = messageList.current
		if (!list) return
		listHeight.current = list.clientHeight
		const observer = new ResizeObserver(() => {
			listHeight.current = list.clientHeight
			if (pinnedToEnd.current) list.scrollTop = list.scrollHeight
		})
		observer.observe(list)
		return () => observer.disconnect()
	}, [])

	useEffect(() => {
		document.title = 'Сметовик | ИИ-помощник'
	}, [])

	useLayoutEffect(() => {
		const list = messageList.current
		if (!list) return
		const switchedChat = previousChat.current !== chatId
		previousChat.current = chatId
		if (switchedChat || busy || !lastMessage.current) {
			pinnedToEnd.current = true
			list.scrollTop = list.scrollHeight
		} else if (pinnedToEnd.current) {
			const start = list.scrollTop + lastMessage.current.getBoundingClientRect().top - list.getBoundingClientRect().top
			list.scrollTop = Math.min(start - 4, list.scrollHeight - list.clientHeight)
			pinnedToEnd.current = list.scrollHeight - list.clientHeight - list.scrollTop < 24
		}
	}, [busy, chatId, messages])

	function newChat() {
		startNewChat()
		requestInput.current?.focus({ preventScroll: true })
	}

	return (
		<div className='workspace-page chat-page relative mx-auto flex h-full min-h-0 w-full max-w-md flex-col overflow-hidden lg:max-w-3xl'>
			<Header
				onBackClick={() => navigate(projectPath)}
				backLabel={projectId ? 'К смете' : 'К проектам'}
				title='ИИ-помощник'
				titleId='ai-chat-title'
				subtitle={projectId ? projectName : 'Новый проект'}
				action={
					<div className='flex gap-2'>
						<button ref={historyButton} type='button' aria-label='История чатов' title='История чатов'
							aria-expanded={historyOpen} aria-controls={historyId}
							className={`${headerButton} motion-safe:transition-colors aria-expanded:bg-slate-200 dark:aria-expanded:bg-neutral-800`}
							onClick={showHistory}>
							<History size={21} aria-hidden='true' />
						</button>
						<button type='button' aria-label='Новый чат' title='Новый чат' className={headerButton} onClick={newChat}>
							<Plus size={21} aria-hidden='true' />
						</button>
					</div>
				}
			/>
			<div id='chat-tour-slot' className='tour-slot mx-4' />
			<dialog ref={historyDialog} id={historyId} aria-labelledby={historyTitle}
				className={`${panel} chat-history-dialog overflow-hidden text-slate-900 shadow-2xl dark:text-white`}
				onClose={() => {
					setHistoryOpen(false)
					historyButton.current?.focus({ preventScroll: true })
				}}
				onClick={event => {
					if (event.target !== event.currentTarget) return
					const bounds = event.currentTarget.getBoundingClientRect()
					if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) closeHistory()
				}}>
					<header className='flex items-center gap-3 border-b border-slate-200 px-4 py-2 dark:border-neutral-800'>
						<History size={21} aria-hidden='true' className='shrink-0 text-blue-700 dark:text-blue-400' />
						<h2 id={historyTitle} tabIndex={-1} className='flex-1 text-lg font-semibold outline-none'>История чатов</h2>
						<button type='button' aria-label='Закрыть историю' className={iconActionClass} onClick={closeHistory}>
							<X size={21} aria-hidden='true' />
						</button>
					</header>
					<div className='app-scroll min-h-0 p-2'>
						{history.length ? (
							<ul>
								{history.map(({ id, title, updatedAt }) => (
									<li key={id}>
										<button type='button' aria-current={id === chatId ? 'true' : undefined}
											className='flex min-h-14 w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left motion-safe:transition-colors hover:bg-slate-50 aria-[current=true]:bg-slate-100 dark:hover:bg-neutral-800 dark:aria-[current=true]:bg-neutral-800'
											onClick={() => {
												openChat(id)
												closeHistory()
											}}>
											<span className='grid size-9 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-600 dark:bg-neutral-800 dark:text-neutral-300'>
												<MessageSquare size={17} aria-hidden='true' />
											</span>
											<span className='min-w-0 flex-1'>
												<span className='block truncate text-sm font-medium'>{title}</span>
												<time dateTime={new Date(updatedAt).toISOString()} className='block text-xs text-slate-600 dark:text-neutral-400'>{historyDate.format(updatedAt)}</time>
											</span>
											{id === chatId && <Check size={17} className='shrink-0 text-blue-700 dark:text-blue-400' aria-hidden='true' />}
										</button>
									</li>
								))}
							</ul>
						) : <p className='px-3 py-2 text-sm text-slate-600 dark:text-neutral-400'>История пока пуста.</p>}
					</div>
			</dialog>
			<div className={welcome ? 'conversation welcome app-scroll' : 'conversation'}>
				<div
					ref={messageList}
					className='app-scroll min-h-0 flex-1 space-y-3 px-4 pt-1 pb-4 [overflow-anchor:none]'
					onScroll={({ currentTarget: list }) => {
						if (list.clientHeight === listHeight.current) {
							pinnedToEnd.current = list.scrollHeight - list.clientHeight - list.scrollTop < 24
						}
					}}
				>
					{welcome && (
						<div className="chat-greeting">
							<Sparkles size={26} />
							<h2>Что нужно рассчитать?</h2>
							<p>{projectId ? 'Укажите размеры помещения и опишите отделку.' : 'Назовите проект и опишите помещения и работы.'}</p>
						</div>
					)}
					<div role='log' aria-label='Переписка' className='flex flex-col gap-3 empty:hidden'>
						{messages.map(({ role, content, projectId: targetId, catalog, clarification }, index) => (
							<div ref={index === messages.length - 1 ? lastMessage : undefined} key={`${chatId}:${index}`} className={`max-w-[95%] rounded-2xl px-4 py-3 text-sm ${role === 'user' ? 'self-end bg-blue-600 text-white dark:bg-blue-950 dark:text-blue-100' : `${panel} self-start`}`}>
								<span className='sr-only'>{role === 'user' ? 'Вы' : 'Сметовик'}</span>
								<p className='whitespace-pre-wrap wrap-anywhere'>
									{role === 'user' ? <span className='select-text'>{content}</span> : content}
								</p>
								{catalog && <CatalogMatches rows={catalog} />}
								{clarification && index === messages.length - 1 && <Clarification {...clarification} send={sendChatMessage} />}
								{targetId && <Link to={`/projects/${targetId}`} className='mt-2 inline-flex min-h-12 items-center gap-2 font-semibold text-blue-700 hover:underline dark:text-blue-400'>{projectId ? 'Открыть смету' : 'Открыть проект'} <ArrowRight size={16} /></Link>}
							</div>
						))}
					</div>
					{busy && (
						<p role='status' className={`${panel} flex w-fit items-center gap-3 px-4 py-3 text-sm text-slate-600 dark:text-neutral-400`}>
							Сметовик готовит ответ
							<span aria-hidden='true' className='flex gap-1'>
								{[0, 150, 300].map(delay => (
									<span key={delay} className='size-1.5 rounded-full bg-current motion-safe:animate-bounce' style={{ animationDelay: `${delay}ms` }} />
								))}
							</span>
						</p>
					)}
					{plans.map(plan => <RoomDiagram key={plan.name} plan={plan} />)}
					<DraftReview session={session} newProject={!projectId} />
					{error && <p role='alert' className='text-sm text-red-700 dark:text-red-400'>{error}</p>}
				</div>
				{historyError && <p role='alert' className='px-4 pb-2 text-sm text-red-700 dark:text-red-400'>{historyError}</p>}
				<form ref={welcome ? undefined : trackWorkspaceFooter} className='app-bottom-bar flex shrink-0 items-end gap-2 border-t border-slate-200 dark:border-neutral-800' onSubmit={event => { event.preventDefault(); void sendChatMessage() }}>
					<textarea ref={requestInput} className={`${field} max-h-[min(9rem,calc(var(--app-height,100dvh)/4))] min-h-12 min-w-0 flex-1 field-sizing-content resize-none overflow-y-auto py-[13px] text-base leading-5`} aria-label='Сообщение Сметовику' placeholder={welcome ? 'Например, кухня 12 м², высота потолка 2,7 м…' : 'Напишите сообщение'} rows={1} maxLength={4000} value={text} onChange={event => setChatText(event.target.value)}
						onKeyDown={event => {
							if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return
							event.preventDefault()
							if (!event.repeat && !busy && text.trim()) event.currentTarget.form?.requestSubmit()
						}}
					/>
					{welcome && <span className="flex min-w-0 items-center gap-2 self-center text-sm text-slate-600 dark:text-neutral-400">
						<FileText size={17} className="shrink-0" /><span className="truncate">{projectId ? projectName : 'Новый проект'}</span>
					</span>}
					<button type='submit' aria-label='Отправить' className={`${primary} size-12 shrink-0`} disabled={busy || !text.trim()}><ArrowUp size={22} /></button>
				</form>
				{welcome && (
					<div className="chat-prompts">
						{prompts.map(([Icon, prompt]) => (
							<button type="button" className="ui-control" key={prompt} onClick={() => {
								setChatText(projectId ? prompt : `Создай новый проект. ${prompt}`)
								requestInput.current?.focus()
							}}>
								<Icon size={18} />{prompt}<ArrowUpLeft className="ml-auto" size={17} />
							</button>
						))}
					</div>
				)}
			</div>
		</div>
	)
}
