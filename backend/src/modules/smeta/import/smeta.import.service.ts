import ExcelJS from 'exceljs'
import { validateWorkbook } from './validateWorkbook'
import { AppError } from '../../../utils/appError'
import { unitAdapter } from '../../../utils/unitAdapter'
import { uploadSmetaResultSchema, type SmetaItem } from './smeta.import.schema'

const columnLabels = {
	number: /^(?:№(?: п\/п)?|номер)$/,
	name: /^(?:наименование(?: работ[ы]?)?|работы)$/,
	unit: /^(?:ед\.? изм\.?|единица измерения)$/,
	quantity: /^(?:количество|кол-во)$/,
	price: /^(?:цена(?: за ед(?:иницу|\.)?)?|расценка)$/,
	total: /^(?:общая стоимость|сумма|итоговая стоимость)$/
}

type Columns = Partial<Record<keyof typeof columnLabels, number>>

function normalize(text: string) {
	return text.trim().replace(/\s+/g, ' ').toLowerCase()
}

function getText(cell: ExcelJS.Cell) {
	return cell.type === ExcelJS.ValueType.Merge ? '' : cell.text.trim()
}

function getColumns(row: ExcelJS.Row) {
	const columns: Columns = {}
	let ambiguous = false
	row.eachCell((cell, index) => {
		const label = normalize(getText(cell))
		for (const field of Object.keys(columnLabels) as (keyof Columns)[]) {
			if (!columnLabels[field].test(label)) continue
			if (columns[field]) ambiguous = true
			columns[field] = index
		}
	})
	const { name, unit, quantity, price } = columns
	if (!ambiguous && name && unit && quantity && price) {
		return { ...columns, name, unit, quantity, price }
	}
}

function getNumber(cell: ExcelJS.Cell) {
	const value = cell.type === ExcelJS.ValueType.Formula ? cell.result : cell.value
	if (typeof value === 'number' && Number.isFinite(value) && value >= 0) return value
	if (typeof value !== 'string') return
	const text = value.trim()
	if (!/^(?:\d+|\d{1,3}(?:[ \u00a0\u202f]\d{3})+)(?:[.,]\d+)?$/.test(text)) return
	const number = Number(text.replace(/\s/g, '').replace(',', '.'))
	if (Number.isFinite(number)) return number
}

export const uploadSmeta = async (file: Buffer) => {
	const workbook = new ExcelJS.Workbook()
	try {
		await validateWorkbook(file)
		await workbook.xlsx.load(file as unknown as Parameters<typeof workbook.xlsx.load>[0])
	} catch (error) {
		if (error instanceof AppError) throw error
		throw new AppError(
			'Не удалось прочитать Excel. Пересохраните смету в формате .xlsx и загрузите снова.',
			400
		)
	}

	const tables: {
		sheet: ExcelJS.Worksheet
		header: number
		columns: NonNullable<ReturnType<typeof getColumns>>
	}[] = []
	for (const sheet of workbook.worksheets) {
		sheet.eachRow((row, header) => {
			const columns = getColumns(row)
			if (columns) tables.push({ sheet, header, columns })
		})
	}
	if (tables.length !== 1) {
		throw new AppError(
			tables.length
				? 'Найдено несколько таблиц сметы. Оставьте в файле одну таблицу работ.'
				: 'Не найдена таблица сметы с колонками «Наименование работ», «Ед. изм.», «Количество» и «Цена за единицу».',
			400
		)
	}

	const [{ sheet, header, columns }] = tables
	const places = new Map<string, SmetaItem[]>()
	const unassigned = 'Без помещения'
	let object: string | null = null
	let section: {
		name: string
		row: number
		merged: boolean
		firstNumber?: string
		works: SmetaItem[]
	} | undefined
	let transportCost: number | undefined
	let trashCost: number | undefined
	let isEnd = false

	function rowError(row: number, message: string): never {
		throw new AppError(`Лист «${sheet.name}», строка ${row}. ${message}`, 400)
	}

	function saveSection(confirmedBySubtotal = false) {
		if (!section) return
		const { name, row, merged, firstNumber, works } = section
		if (!confirmedBySubtotal && !(merged && (!works.length || !columns.number || firstNumber === '1'))) {
			rowError(row, 'Не удалось подтвердить заголовок помещения.')
		}
		if (works.length) {
			const place = normalize(name) === 'дополнительные работы' ? unassigned : name
			places.set(place, (places.get(place) ?? []).concat(works))
		}
		section = undefined
	}

	sheet.eachRow((row, rowNum) => {
		if (rowNum < header) {
			row.eachCell((cell, col) => {
				if (normalize(getText(cell)).replace(/:$/, '') === 'объект') {
					object = getText(row.getCell(col + 1)) || null
				}
			})
			return
		}
		if (rowNum === header) return

		const nameCell = row.getCell(columns.name)
		const name = getText(nameCell)
		const label = normalize(name)
		const number = columns.number ? getText(row.getCell(columns.number)) : ''
		const unit = unitAdapter(getText(row.getCell(columns.unit)))
		const quantityCell = row.getCell(columns.quantity)
		const priceCell = row.getCell(columns.price)
		const numbered = /^\d+\.?$/.test(number)

		if (isEnd) {
			if (name && unit && (numbered || !columns.number)) {
				rowError(rowNum, 'Найдена позиция после общего итога сметы.')
			}
			return
		}

		if (!number && !unit && /^(?:итого|всего)(?: по всем разделам(?: работ)?| по смете)?\s*:?$/.test(label)) {
			saveSection()
			isEnd = true
			return
		}

		const subtotal = !number && !unit && label.match(/^итого(?:\s*:\s*|\s+)(.+)$/)
		if (subtotal) {
			if (
				!section ||
				subtotal[1] !== normalize(section.name) ||
				!columns.total ||
				row.getCell(columns.total).value == null
			) {
				rowError(rowNum, 'Не удалось сопоставить промежуточный итог с помещением.')
			}
			saveSection(true)
			return
		}

		const transport = !number && label === 'транспортные расходы'
		const trash = !number && /^(?:вынос, )?уборка мусора$/.test(label)
		if (transport || trash) {
			const cost = getNumber(priceCell)
			if (cost === undefined) rowError(rowNum, 'Не удалось прочитать сумму дополнительных расходов.')
			if (transport ? transportCost !== undefined : trashCost !== undefined) {
				rowError(rowNum, 'Найдена повторная строка дополнительных расходов.')
			}
			if (transport) transportCost = cost
			else trashCost = cost
			return
		}

		let filledCells = 0
		row.eachCell(cell => {
			if (getText(cell) || cell.type === ExcelJS.ValueType.Formula) filledCells++
		})
		if (!filledCells) return
		if (name && filledCells === 1) {
			saveSection()
			const merged =
				nameCell.font?.bold === true &&
				[columns.unit, columns.quantity, columns.price].every(col => row.getCell(col).master === nameCell)
			section = { name, row: rowNum, merged, works: [] }
			return
		}

		const quantity = getNumber(quantityCell)
		const price = getNumber(priceCell)
		if (!name || !unit || (columns.number && !numbered) || quantity === undefined || price === undefined) {
			rowError(rowNum, 'Не удалось прочитать позицию. Проверьте номер, название, ед. изм., количество и цену.')
		}
		const work = { name, price, quantity, unit }
		if (section) {
			if (!section.works.length) section.firstNumber = number.replace(/\.$/, '')
			section.works.push(work)
		} else {
			const works = places.get(unassigned) ?? []
			works.push(work)
			places.set(unassigned, works)
		}
	})

	saveSection()
	if (!places.size) throw new AppError('В таблице сметы нет позиций для импорта.', 400)
	return uploadSmetaResultSchema.parse({
		object,
		places: Object.fromEntries(places),
		transportCost,
		trashCost
	})
}
