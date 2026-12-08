import { Download, Minus, Plus, Share } from 'lucide-react'
import { useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import type { GeneratedSmeta } from '../../../api/smetaApi'
import { Header } from '../../../components/layout/Header'
import { useDesktopWorkspace } from '../../../components/layout/workspaceMode'
import { primaryActionClass } from '../../../components/ui/buttonStyles'
import { sheetZoomMax, sheetZoomMin, useEstimateSheetZoom } from '../hooks/useEstimateSheetZoom'
import './EstimatePreview.css'

const defaultColumnWidths = [37, 458, 69, 69, 112, 100]
const rowNumberWidth = 25
const emptyColumnWidth = 64
const defaultRowHeight = 20
const zoomButtonClass = 'grid size-12 shrink-0 place-items-center rounded-xl hover:bg-slate-200 focus-visible:outline-blue-500 disabled:opacity-40 dark:hover:bg-neutral-700'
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
	const [sharing, setSharing] = useState(false)
	const [empty, setEmpty] = useState({ rows: 0, columns: 0 })
	const scale = zoom / 100
	const columnWidths = estimate.columnWidths ?? defaultColumnWidths
	const sheetWidth = (rowNumberWidth + columnWidths.reduce((sum, width) => sum + width, 0)) * scale
	const emptyWidth = emptyColumnWidth * scale
	const emptyHeight = defaultRowHeight * scale
	const columns = Array.from({ length: columnWidths.length + empty.columns }, (_, index) => columnLetter(index))
	const extraColumns = columns.slice(columnWidths.length)
	const lastRow = estimate.preview.at(-1)?.number ?? 0
	const activeSelection = selected && selected.row <= lastRow + empty.rows && selected.column <= columns.length ? selected : null
	const file = useMemo(() => {
		const bytes = Uint8Array.from(atob(estimate.xlsx), byte => byte.charCodeAt(0))
		return new File([bytes], estimate.filename, {
			type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
		})
	}, [estimate.filename, estimate.xlsx])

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

	function download() {
		const url = URL.createObjectURL(file)
		const link = document.createElement('a')
		link.href = url
		link.download = file.name
		document.body.appendChild(link)
		link.click()
		link.remove()
		setTimeout(() => URL.revokeObjectURL(url), 5000)
	}

	async function share() {
		const data = { files: [file] }
		if (!window.isSecureContext) {
			setShareMessage('Для системной отправки откройте «Сметовик» по HTTPS. Здесь можно скачать XLSX.')
			return
		}
		if (!navigator.share || !navigator.canShare?.(data)) {
			setShareMessage('Этот браузер не поддерживает системную отправку XLSX. Скачайте файл и прикрепите его в мессенджере.')
			return
		}

		setShareMessage('')
		setSharing(true)
		try {
			await navigator.share(data)
		} catch (error) {
			if (!(error instanceof DOMException && error.name === 'AbortError')) {
				setShareMessage('Не удалось открыть меню отправки. Скачайте XLSX и прикрепите его в мессенджере.')
			}
		} finally {
			setSharing(false)
		}
	}

	function startDrag(event: PointerEvent<HTMLDivElement>) {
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

	function moveDrag(event: PointerEvent<HTMLDivElement>) {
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

	function endDrag(event: PointerEvent<HTMLDivElement>) {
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
			<footer className='shrink-0 border-t border-slate-200 pt-2 pr-[max(0.75rem,env(safe-area-inset-right))] pb-[max(0.5rem,env(safe-area-inset-bottom))] pl-[max(0.75rem,env(safe-area-inset-left))] dark:border-neutral-800'>
				<div className='mx-auto flex max-w-md flex-col gap-2'>
					{shareMessage && <p className='rounded-xl bg-white px-3 py-2 text-sm text-slate-600 dark:bg-neutral-900 dark:text-neutral-300' role='status'>{shareMessage}</p>}
					<div className='flex gap-1.5'>
						<button type='button' onClick={download} className='flex min-h-12 flex-1 items-center justify-center gap-1.5 rounded-xl bg-slate-200 px-3 text-sm font-semibold whitespace-nowrap text-slate-700 transition-colors hover:bg-slate-300 dark:bg-neutral-800 dark:text-neutral-300 dark:hover:bg-neutral-700'>
							<Download size={18} aria-hidden='true' />
							Скачать XLSX
						</button>
						<button type='button' className={`flex-1 whitespace-nowrap ${primaryActionClass}`} onClick={share} disabled={sharing}>
							<Share size={18} aria-hidden='true' />
							Поделиться
						</button>
					</div>
				</div>
			</footer>
		</div>
	)
}
