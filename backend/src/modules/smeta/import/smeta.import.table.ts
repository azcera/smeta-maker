import ExcelJS from 'exceljs'
import { validateWorkbook } from './validateWorkbook'
import { AppError } from '../../../utils/appError'

const columnLabels = {
	number: /^(?:№(?: п\/п)?|номер)$/,
	name: /^(?:наименование(?: работ[ы]?)?|работы)$/,
	unit: /^(?:ед\.? изм\.?|единица измерения)$/,
	quantity: /^(?:количество|кол-во)$/,
	price: /^(?:цена(?: за ед(?:иницу|\.)?)?|расценка)$/,
	total: /^(?:общая стоимость|сумма|итоговая стоимость)$/
}

type Columns = Partial<Record<keyof typeof columnLabels, number>>

export function normalize(text: string) {
	return text.trim().replace(/\s+/g, ' ').toLowerCase()
}

export function getText(cell: ExcelJS.Cell) {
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

export function getNumber(cell: ExcelJS.Cell) {
	const value = cell.type === ExcelJS.ValueType.Formula ? cell.result : cell.value
	if (typeof value === 'number' && Number.isFinite(value) && value >= 0) return value
	if (typeof value !== 'string') return
	const text = value.trim()
	if (!/^(?:\d+|\d{1,3}(?:[ \u00a0\u202f]\d{3})+)(?:[.,]\d+)?$/.test(text)) return
	const number = Number(text.replace(/\s/g, '').replace(',', '.'))
	if (Number.isFinite(number)) return number
}

export async function readEstimateTable(file: Buffer) {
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

	return tables[0]
}
