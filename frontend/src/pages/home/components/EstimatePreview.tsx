import { ChevronUp, Download, Minus, Plus, Share } from 'lucide-react'
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react'
import type { GeneratedSmeta } from '../../../api/smetaApi'
import { Header } from '../../../components/layout/Header'
import { trackWorkspaceFooter, useDesktopWorkspace } from '../../../components/layout/workspaceMode'
import { iconActionClass, primaryActionClass, secondaryActionClass } from '../../../components/ui/buttonStyles'
import { sheetZoomMax, sheetZoomMin, useEstimateSheetZoom } from '../hooks/useEstimateSheetZoom'
import { withEstimateThumbnail } from './estimateThumbnail'
import './EstimatePreview.css'

const defaultColumnWidths = [37, 458, 69, 69, 112, 100]
const rowNumberWidth = 25
const emptyColumnWidth = 64
const defaultRowHeight = 20
const shareItemClass = 'flex min-h-12 items-center gap-3 px-4 text-sm font-medium hover:bg-slate-100 focus-visible:bg-slate-100 disabled:opacity-50 dark:hover:bg-neutral-800 dark:focus-visible:bg-neutral-800'
const zoomButtonClass = iconActionClass
const arrowOffsets: Record<string, [number, number] | undefined> = {
	ArrowUp: [-1, 0],
	ArrowDown: [1, 0],
	ArrowLeft: [0, -1],
	ArrowRight: [0, 1]
}

interface Props {
	estimate: GeneratedSmeta
	onClose: () => void
}

interface SheetDrag {
	pointerId: number
	x: number
	y: number
	left: number
	top: number
}

function FileIcon({ excel = false }: { excel?: boolean }) {
	return (
		<svg width='24' height='26' viewBox='0 0 24 26' aria-hidden='true'>
			<path fill={excel ? '#107c41' : '#dc2626'} d='M4 3a2 2 0 0 1 2-2h10l6 6v16a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2Z' />
			<path fill='#fff' opacity='.55' d='M16 1v6h6Z' />
			{excel ? (
				<>
					<path stroke='#fff' opacity='.7' d='M13 11h7m-7 4h7m-7 4h7m-3-10v12' />
					<rect x='0' y='7' width='15' height='15' rx='2' fill='#185c37' />
					<path stroke='#fff' strokeWidth='2' d='m4.5 10 6 9m0-9-6 9' />
				</>
			) : <text x='13' y='19' fill='white' fontFamily='Arial, sans-serif' fontWeight='bold' fontSize='8' textAnchor='middle'>PDF</text>}
		</svg>
	)
}

function columnLetter(index: number) {
	let letter = ''
	for (let column = index + 1; column > 0; column = Math.floor((column - 1) / 26)) {
		letter = String.fromCharCode(65 + (column - 1) % 26) + letter
	}
	return letter
}

export function EstimatePreview({ estimate, onClose }: Props) {
	const desktop = useDesktopWorkspace()
	const headingContainer = useRef<HTMLDivElement>(null)
	const dragRef = useRef<SheetDrag | null>(null)
	const headingRef = useRef<HTMLTableSectionElement>(null)
	const rowsRef = useRef<HTMLTableSectionElement>(null)
	const { sheetRef, zoom, zoomIn, zoomOut } = useEstimateSheetZoom()
	const [selected, setSelected] = useState<{ row: number; column: number } | null>(null)
	const [shareMessage, setShareMessage] = useState('')
	const menu = useRef<HTMLDivElement>(null)
	const [open, setOpen] = useState(false)
	const [pdf, setPdf] = useState<File | null>(null)
	const [preparing, setPreparing] = useState(false)
	const [sharing, setSharing] = useState(false)
	const [empty, setEmpty] = useState({ rows: 0, columns: 0 })
	const scale = zoom / 100
	const columnWidths = useMemo(() => (estimate.columnWidths ?? defaultColumnWidths)
		.map((width, index) => index === 2 ? Math.max(width, 88) : width), [estimate.columnWidths])
	const sheetWidth = (rowNumberWidth + columnWidths.reduce((sum, width) => sum + width, 0)) * scale
	const emptyWidth = emptyColumnWidth * scale
	const emptyHeight = defaultRowHeight * scale
	const columns = Array.from({ length: columnWidths.length + empty.columns }, (_, index) => columnLetter(index))
	const extraColumns = columns.slice(columnWidths.length)
	const lastRow = estimate.preview.at(-1)?.number ?? 0
	const activeSelection = selected && selected.row <= lastRow + empty.rows && selected.column <= columns.length ? selected : null
	const file = useMemo(() => {
		const bytes = Uint8Array.from(atob(estimate.xlsx), byte => byte.charCodeAt(0))
		return new File([withEstimateThumbnail(bytes, estimate.preview, columnWidths)], estimate.filename, {
			type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
		})
	}, [estimate, columnWidths])

	useLayoutEffect(() => {
		headingContainer.current?.focus({ preventScroll: true })
	}, [])

	useLayoutEffect(() => {
		const sheet = sheetRef.current
		const heading = headingRef.current
		const rows = rowsRef.current
		if (!sheet || !heading || !rows) return

		const fillViewport = () => {
			const usedHeight = heading.getBoundingClientRect().height + rows.getBoundingClientRect().height
			const next = {
				columns: Math.max(0, Math.floor((sheet.clientWidth - sheetWidth) / emptyWidth)),
				rows: Math.max(0, Math.floor((sheet.clientHeight - usedHeight) / emptyHeight))
			}
			setEmpty(current => current.columns === next.columns && current.rows === next.rows ? current : next)
		}
		const observer = new ResizeObserver(fillViewport)
		observer.observe(sheet)
		observer.observe(heading)
		observer.observe(rows)
		fillViewport()
		return () => observer.disconnect()
	}, [sheetRef, sheetWidth, emptyWidth, emptyHeight])

	function emptyCell(row: number, column: number) {
		const active = activeSelection?.row === row && activeSelection.column === column
		return (
			<td
				key={column}
				className='sheet-empty-cell'
				data-column={column}
				data-active={active}
				tabIndex={active ? 0 : -1}
				onFocus={() => setSelected({ row, column })}
				onClick={event => event.currentTarget.focus({ preventScroll: true })}
			/>
		)
	}

	useEffect(() => {
		if (!open) return
		function closeOutside(event: PointerEvent | FocusEvent) {
			if (!menu.current?.contains(event.target as Node)) setOpen(false)
		}
		document.addEventListener('pointerdown', closeOutside)
		document.addEventListener('focusin', closeOutside)
		return () => {
			document.removeEventListener('pointerdown', closeOutside)
			document.removeEventListener('focusin', closeOutside)
		}
	}, [open])

	async function toggleMenu() {
		setOpen(!open)
		if (open || pdf || preparing) return
		setPreparing(true)
		setShareMessage('')
		try {
			const { estimatePdf } = await import('./estimatePdf')
			setPdf(await estimatePdf(estimate))
		} catch {
			setOpen(false)
			setShareMessage('Не удалось создать PDF. Откройте меню ещё раз.')
		} finally {
			setPreparing(false)
		}
	}

	async function download(file: File) {
		setShareMessage('')
		const browser = window as Window & {
			showSaveFilePicker?: (options: { suggestedName: string }) => Promise<FileSystemFileHandle>
		}
		if (browser.showSaveFilePicker) {
			try {
				const handle = await browser.showSaveFilePicker({ suggestedName: file.name })
				const stream = await handle.createWritable()
				await stream.write(file)
				await stream.close()
				return
			} catch (error) {
				if (error instanceof DOMException && error.name === 'AbortError') return
				setShareMessage('Не удалось сохранить в выбранную папку. Запускаем загрузку через браузер.')
			}
		}

		const url = URL.createObjectURL(file.slice(0, file.size, 'application/octet-stream'))
		const link = document.createElement('a')
		link.href = url
		link.download = file.name
		document.body.appendChild(link)
		link.click()
		link.remove()
		setTimeout(() => URL.revokeObjectURL(url), 60000)
	}

	async function share(file: File) {
		setOpen(false)
		const data = { files: [file] }
		if (!window.isSecureContext || !navigator.share || !navigator.canShare?.(data)) {
			download(file)
			setShareMessage('Системная отправка недоступна. Прикрепите скачанный файл в мессенджере.')
			return
		}

		setShareMessage('')
		setSharing(true)
		try {
			await navigator.share(data)
		} catch (error) {
			if (!(error instanceof DOMException && error.name === 'AbortError')) {
				setShareMessage('Не удалось открыть меню отправки. Попробуйте ещё раз.')
			}
		} finally {
			setSharing(false)
		}
	}

	function startDrag(event: ReactPointerEvent<HTMLDivElement>) {
		const sheet = event.currentTarget
		if (event.pointerType !== 'mouse') return
		const middle = event.button === 1
		const emulatedTouch = event.button === 0 && window.matchMedia('(pointer: coarse)').matches
		if (!middle && !emulatedTouch) return

		event.preventDefault()
		dragRef.current = {
			pointerId: event.pointerId,
			x: event.clientX,
			y: event.clientY,
			left: sheet.scrollLeft,
			top: sheet.scrollTop
		}
		if (middle) {
			sheet.setPointerCapture(event.pointerId)
			sheet.dataset.dragging = 'true'
		}
	}

	function moveDrag(event: ReactPointerEvent<HTMLDivElement>) {
		const drag = dragRef.current
		if (!drag || drag.pointerId !== event.pointerId) return

		const sheet = event.currentTarget
		const dx = event.clientX - drag.x
		const dy = event.clientY - drag.y
		if (!sheet.hasPointerCapture(event.pointerId)) {
			if (Math.hypot(dx, dy) < 6) return
			sheet.setPointerCapture(event.pointerId)
			sheet.dataset.dragging = 'true'
		}
		sheet.scrollLeft = drag.left - dx
		sheet.scrollTop = drag.top - dy
	}

	function endDrag(event: ReactPointerEvent<HTMLDivElement>) {
		if (dragRef.current?.pointerId !== event.pointerId) return
		dragRef.current = null
		delete event.currentTarget.dataset.dragging
	}

	function handleArrow(event: KeyboardEvent<HTMLTableElement>) {
		const offset = arrowOffsets[event.key]
		if (!offset || !(event.target instanceof HTMLTableCellElement)) return

		const cell = event.target
		const row = Number(cell.parentElement?.dataset.row)
		const column = Number(cell.dataset.column)
		if (!row || !column) return
		event.preventDefault()

		const nextRow = row + offset[0]
		const nextColumn = column + (offset[1] > 0 ? cell.colSpan : offset[1])
		const nextCells = event.currentTarget.querySelectorAll<HTMLTableCellElement>(
			`tr[data-row="${nextRow}"] [data-column]`
		)
		for (const nextCell of nextCells) {
			const start = Number(nextCell.dataset.column)
			if (nextColumn >= start && nextColumn < start + nextCell.colSpan) {
				nextCell.focus()
				break
			}
		}
	}

	const zoomControls = (
		<div role='group' aria-label='Масштаб сметы' className='flex w-fit items-center rounded-xl bg-white text-slate-700 dark:bg-neutral-800 dark:text-neutral-300'>
			<button type='button' className={zoomButtonClass} disabled={zoom <= sheetZoomMin} onClick={zoomOut} aria-label='Уменьшить масштаб' title='Уменьшить масштаб'>
				<Minus size={16} aria-hidden='true' />
			</button>
			<output aria-label='Текущий масштаб' className='min-w-10 text-center text-xs tabular-nums'>{Math.round(zoom)}%</output>
			<button type='button' className={zoomButtonClass} disabled={zoom >= sheetZoomMax} onClick={zoomIn} aria-label='Увеличить масштаб' title='Увеличить масштаб'>
				<Plus size={16} aria-hidden='true' />
			</button>
		</div>
	)

	return (
		<div
			ref={headingContainer}
			role='region'
			tabIndex={-1}
			aria-labelledby='estimate-preview-title'
			className='flex h-full w-full flex-col overflow-hidden outline-none'
		>
			<Header
				headerClasses='w-full lg:px-7'
				title='Сформированная смета'
				titleId='estimate-preview-title'
				subtitle={file.name}
				backLabel='Назад к смете'
				onBackClick={onClose}
				action={desktop ? zoomControls : undefined}
				child={desktop ? undefined : <div className='flex justify-end'>{zoomControls}</div>}
			/>
			<div
				ref={sheetRef}
				className='estimate-preview-sheet flex-1'
				onAuxClick={event => {
					if (event.button === 1) event.preventDefault()
				}}
				onPointerDown={startDrag}
				onPointerMove={moveDrag}
				onPointerUp={endDrag}
				onPointerCancel={endDrag}
				onLostPointerCapture={endDrag}
				onPointerLeave={event => {
					if (!event.currentTarget.hasPointerCapture(event.pointerId)) endDrag(event)
				}}
			>
				<table aria-label='Лист сметы' onKeyDown={handleArrow} style={{ width: sheetWidth + empty.columns * emptyWidth, fontSize: 14 * scale }}>
					<colgroup>
						<col style={{ width: rowNumberWidth * scale }} />
						{columns.map((letter, index) => <col key={letter} style={{ width: (columnWidths[index] ?? emptyColumnWidth) * scale }} />)}
					</colgroup>
					<thead ref={headingRef}>
						<tr>
							<th className='sheet-row-number' aria-label='Номер строки' />
							{columns.map((letter, index) => (
								<th key={letter} scope='col' data-axis={activeSelection?.column === index + 1}>{letter}</th>
							))}
						</tr>
					</thead>
					<tbody ref={rowsRef}>
						{estimate.preview.map(row => (
							<tr key={row.number} data-row={row.number} data-framed={row.framed} style={{ height: (row.height ?? defaultRowHeight) * scale }}>
								<th scope='row' className='sheet-row-number' data-axis={activeSelection?.row === row.number}>{row.number}</th>
								{row.cells.map(cell => {
									const activeCell = activeSelection?.row === row.number && activeSelection.column === cell.column
									const CellTag = row.number === 8 ? 'th' : 'td'
									const contractParts = row.number === 6 && cell.span === 6 ? cell.text.split(/ {2,}/) : []

									return (
										<CellTag
											key={cell.column}
											scope={CellTag === 'th' ? 'col' : undefined}
											colSpan={cell.span}
											data-column={cell.column}
											data-active={activeCell}
											data-serif={cell.serif}
											tabIndex={activeCell || (!activeSelection && row.number === 8 && cell.column === 2) ? 0 : -1}
											onFocus={() => setSelected({ row: row.number, column: cell.column })}
											onClick={event => event.currentTarget.focus({ preventScroll: true })}
											style={{
												backgroundColor: cell.background,
												color: cell.color,
												textAlign: cell.align,
												whiteSpace: cell.column === 3 && cell.text === 'комплекс' ? 'nowrap' : undefined,
												verticalAlign: cell.verticalAlign,
												fontSize: cell.fontSize ? cell.fontSize * 4 / 3 * scale : undefined,
												fontWeight: cell.bold ? 700 : 400,
												fontStyle: cell.italic ? 'italic' : undefined,
												textDecoration: cell.underline ? 'underline' : undefined
											}}
										>
											{contractParts.length === 4 ? (
												<span className='sheet-contract'>
													{contractParts.map((part, index) => <span key={index}>{part}</span>)}
												</span>
											) : cell.text}
										</CellTag>
									)
								})}
								{extraColumns.map((_, index) => emptyCell(row.number, columnWidths.length + index + 1))}
							</tr>
						))}
					</tbody>
					<tbody>
						{Array.from({ length: empty.rows }, (_, index) => {
							const row = lastRow + index + 1
							return (
								<tr key={row} data-row={row} style={{ height: emptyHeight }}>
									<th scope='row' className='sheet-row-number' data-axis={activeSelection?.row === row}>{row}</th>
									{columns.map((_, column) => emptyCell(row, column + 1))}
								</tr>
							)
						})}
					</tbody>
				</table>
			</div>
			<footer ref={trackWorkspaceFooter} className='app-bottom-bar shrink-0 border-t border-slate-200 dark:border-neutral-800'>
				<div className='mx-auto flex max-w-md flex-col gap-2'>
					{shareMessage && <p className='rounded-xl bg-white px-3 py-2 text-sm text-slate-600 dark:bg-neutral-900 dark:text-neutral-300' role='status'>{shareMessage}</p>}
					<div className='flex gap-1.5'>
						<button type='button' onClick={() => download(file)} className={`${secondaryActionClass} flex-1 whitespace-nowrap`}>
							<Download size={18} aria-hidden='true' />
							Скачать XLSX
						</button>
						<div ref={menu} className='relative flex flex-1' onKeyDown={event => {
							if (open && event.key === 'Escape') {
								event.preventDefault()
								setOpen(false)
								menu.current?.querySelector('button')?.focus()
							}
						}}>
							<button type='button' className={`${primaryActionClass} w-full !gap-1 !px-2`} onClick={toggleMenu} aria-expanded={open} disabled={sharing}>
								<Share size={16} aria-hidden='true' />
								Поделиться
								<ChevronUp size={16} className={`motion-safe:transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden='true' />
							</button>
							<div inert={!open} className={`absolute right-0 bottom-full z-30 mb-2 grid w-max origin-bottom-right divide-y divide-slate-200 overflow-hidden rounded-2xl bg-white shadow-xl dark:divide-neutral-700 motion-safe:transition dark:bg-neutral-900 ${open ? 'scale-100 opacity-100' : 'scale-95 opacity-0'}`}>
								<button type='button' className={shareItemClass} onClick={() => share(file)}>
									<FileIcon excel /> Поделиться Excel
								</button>
								<button type='button' className={shareItemClass} disabled={!pdf} onClick={() => pdf && share(pdf)}>
									<FileIcon /> {preparing ? 'Подготовка PDF…' : 'Поделиться PDF'}
								</button>
							</div>
						</div>
					</div>
				</div>
			</footer>
		</div>
	)
}
