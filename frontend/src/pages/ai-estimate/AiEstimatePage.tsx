import { ArrowRight, ArrowUp, Plus } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Header } from '../../components/layout/Header'
import Modal from '../../components/Modal'
import { SelectComponent } from '../../components/SelectComponent'
import { useProjectPath } from '../projects/useProjectPath'
import { buildDraft, formatMoney } from './aiDraft'
import type { AiReply } from './aiDraft'
import { applyDraft, chooseRate, discardDraft, resetChat, sendChatMessage, setChatText, touchChat, useAiChat } from './chatSession'
import { RoomDiagram } from './RoomDiagram'

const panel = 'rounded-2xl border border-slate-200 bg-white dark:border-neutral-800 dark:bg-neutral-900'
const primary = 'inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-blue-600 font-semibold text-white enabled:cursor-pointer hover:bg-blue-700 disabled:opacity-40 dark:bg-white dark:text-black dark:hover:bg-neutral-200'
const field = 'rounded-xl border border-slate-300 bg-slate-50 px-3 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-neutral-700 dark:bg-neutral-800'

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

function DraftReview() {
	const { pending, busy } = useAiChat()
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
			<h2 className='font-semibold'>Черновик изменений</h2>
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
								<input className={`${field} w-full py-2`} type='text' inputMode='decimal' value={choice?.manualPrice ?? ''} disabled={busy} onChange={event => chooseRate(index, { value: 'manual', manualPrice: event.target.value })} />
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
				<button type='button' className={`${primary} px-4`} disabled={busy || !draft || draft.unresolved || !draft.changes.length} onClick={applyDraft}>Применить к смете</button>
				<button type='button' className='min-h-12 cursor-pointer px-2 text-sm text-slate-600 dark:text-neutral-400 disabled:opacity-40' disabled={busy} onClick={discardDraft}>Отклонить</button>
			</div>
		</section>
	)
}

function Clarification({ question, options }: NonNullable<AiReply['clarification']>) {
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
			<button type='button' disabled={!answer} onClick={() => void sendChatMessage(answer)} className={`${primary} px-4`}>Подтвердить</button>
		</fieldset>
	)
}

export default function AiEstimatePage() {
	const projectPath = useProjectPath()
	const navigate = useNavigate()
	const { messages, plans, text, busy, error } = useAiChat()
	const [confirmNewChat, setConfirmNewChat] = useState(false)
	const lastMessage = useRef<HTMLDivElement>(null)
	const waitingIndicator = useRef<HTMLParagraphElement>(null)
	const requestInput = useRef<HTMLTextAreaElement>(null)

	useEffect(() => {
		document.title = 'Сметовик | ИИ-помощник'
		touchChat()
		const onVisible = () => { if (!document.hidden) touchChat() }
		document.addEventListener('visibilitychange', onVisible)
		return () => document.removeEventListener('visibilitychange', onVisible)
	}, [])

	useEffect(() => {
		lastMessage.current?.scrollIntoView({ block: 'start' })
		waitingIndicator.current?.scrollIntoView({ block: 'nearest' })
	}, [messages])

	function startNewChat() {
		resetChat()
		setConfirmNewChat(false)
		requestInput.current?.focus()
	}

	return (
		<div className='relative mx-auto flex h-full w-full max-w-md flex-col overflow-hidden'>
			<Header
				onBackClick={() => navigate(projectPath)}
				backLabel='К смете'
				title='Сметовик'
				subtitle='Нейросеть для плана и правок сметы'
				action={
					<button
						type='button'
						aria-label='Новый чат'
						title='Новый чат'
						className='grid size-12 cursor-pointer place-items-center rounded-xl border border-slate-200 bg-white hover:bg-slate-200 dark:border-neutral-800 dark:bg-neutral-900 dark:hover:bg-neutral-800'
						onClick={() => messages.length || text ? setConfirmNewChat(true) : startNewChat()}
					><Plus size={21} /></button>
				}
			/>
			<div className='app-scroll flex min-h-0 flex-1 flex-col gap-3 px-4 pt-1 pb-4'>
				{!messages.length && (
					<div className={`${panel} p-4`}>
						<p>Опишите помещение и отделку или попросите изменить текущую смету.</p>
					</div>
				)}
				<div role='log' aria-label='Переписка' className='flex flex-col gap-3 empty:hidden'>
					{messages.map(({ role, content, openEstimate, catalog, clarification }, index) => (
						<div ref={index === messages.length - 1 ? lastMessage : undefined} key={index} className={`max-w-[95%] rounded-2xl px-4 py-3 text-sm ${role === 'user' ? 'self-end bg-blue-600 text-white dark:bg-neutral-800' : `${panel} self-start`}`}>
							<span className='sr-only'>{role === 'user' ? 'Вы' : 'Сметовик'}</span>
							<p className='whitespace-pre-wrap wrap-anywhere'>
								{role === 'user' ? <span className='select-text'>{content}</span> : content}
							</p>
							{catalog && <CatalogMatches rows={catalog} />}
							{clarification && index === messages.length - 1 && <Clarification {...clarification} />}
							{openEstimate && <Link to={projectPath} className='mt-2 inline-flex min-h-12 items-center gap-2 font-semibold text-blue-700 hover:underline dark:text-blue-400'>Открыть смету <ArrowRight size={16} /></Link>}
						</div>
					))}
				</div>
				{busy && (
					<p ref={waitingIndicator} role='status' className={`${panel} flex items-center gap-3 self-start px-4 py-3 text-sm text-slate-600 dark:text-neutral-400`}>
						Сметовик готовит ответ
						<span aria-hidden='true' className='flex gap-1'>
							{[0, 150, 300].map(delay => (
								<span key={delay} className='size-1.5 rounded-full bg-current motion-safe:animate-bounce' style={{ animationDelay: `${delay}ms` }} />
							))}
						</span>
					</p>
				)}
				{plans.map(plan => <RoomDiagram key={plan.name} plan={plan} />)}
				<DraftReview />
				{error && <p role='alert' className='text-sm text-red-700 dark:text-red-400'>{error}</p>}
			</div>
			<form className='flex shrink-0 items-end gap-2 border-t border-slate-200 px-4 pt-3 dark:border-neutral-800' style={{ paddingBottom: 'calc(.75rem + env(safe-area-inset-bottom, 0px))' }} onSubmit={event => { event.preventDefault(); void sendChatMessage() }}>
				<textarea ref={requestInput} className={`${field} max-h-36 min-h-12 min-w-0 flex-1 field-sizing-content resize-none overflow-y-auto py-[13px] text-base leading-5`} aria-label='Сообщение Сметовику' placeholder='Напишите сообщение' rows={1} maxLength={4000} value={text} onChange={event => setChatText(event.target.value)}
					onKeyDown={event => {
						if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return
						event.preventDefault()
						if (!event.repeat && !busy && text.trim()) event.currentTarget.form?.requestSubmit()
					}}
				/>
				<button type='submit' aria-label='Отправить' className={`${primary} size-12 shrink-0`} disabled={busy || !text.trim()}><ArrowUp size={22} /></button>
			</form>
			<Modal
				isOpen={confirmNewChat}
				onClose={() => setConfirmNewChat(false)}
				title='Начать новый чат?'
				description='Переписка и черновик чата будут очищены. В новом чате можно продолжить работу с текущей сметой.'
				buttons={{ grey: { title: 'Отмена', onClick: () => setConfirmNewChat(false) }, blue: { title: 'Новый чат', onClick: startNewChat } }}
			/>
		</div>
	)
}
