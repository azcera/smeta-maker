import ExcelJS from 'exceljs'
import {
	applyRowAlignment,
	changeRowColor,
	EXCEL_COLORS,
	setBorderRange
} from '../../../utils/excel'
import type { WorkItem } from './smeta.make.schema'

const RUBLE_FORMAT = '#,##0.00" ₽"'
const WHOLE_RUBLE_FORMAT = '#,##0" ₽"'

export function writePlace(sheet: ExcelJS.Worksheet, currentRow: number, placeName: string) {
	const placeRow = sheet.getRow(currentRow)

	sheet.mergeCells(`B${currentRow}:F${currentRow}`)
	changeRowColor(placeRow, EXCEL_COLORS.lightBlue)

	const placeNameCell = placeRow.getCell(2)
	placeNameCell.value = placeName
	placeNameCell.alignment = {
		vertical: 'middle',
		horizontal: 'center'
	}
	placeNameCell.font = {
		bold: true,
		color: { argb: `FF${EXCEL_COLORS.white}` }
	}

	placeRow.commit()
}

export function writeItem(row: ExcelJS.Row, item: WorkItem, number?: number) {
	const quantity = Number(item.quantity) || 0
	const price = Number(item.price) || 0
	const amount = quantity * price

	if (number === undefined) changeRowColor(row, EXCEL_COLORS.lightBlue)
	else row.getCell(1).value = number
	row.getCell(2).value = item.name || ''
	row.getCell(3).value = item.unit || ''
	row.getCell(4).value = quantity
	row.getCell(5).value = price
	row.getCell(6).value = { formula: `D${row.number}*E${row.number}`, result: amount }
	applyRowAlignment(row)
	row.commit()
	return amount
}

export function writeSubtotal(row: ExcelJS.Row, name: string, range: string | undefined, total: number) {
	changeRowColor(row, 'C5D9F1')
	for (let col = 1; col <= 6; col++) {
		const cell = row.getCell(col)
		cell.font = { ...cell.font, italic: true }
	}
	row.getCell(2).value = `ИТОГО: ${name}`
	row.getCell(6).value = range ? { formula: `SUM(${range})`, result: total } : 0
	for (const col of [2, 6]) {
		const cell = row.getCell(col)
		cell.font = { ...cell.font, bold: true, italic: true }
	}
	applyRowAlignment(row, true)
	row.commit()
}

export function writeTotal(totalRow: ExcelJS.Row, totalParts: string[], total: number) {
	totalRow.font = { bold: true }
	changeRowColor(totalRow, EXCEL_COLORS.darkBlue)

	totalRow.getCell(2).value = 'ИТОГО:'
	totalRow.getCell(2).font = {
		bold: true,
		color: { argb: `FF${EXCEL_COLORS.white}` }
	}

	totalRow.getCell(6).value = {
		formula: totalParts.length ? `SUM(${totalParts.join(',')})` : '0',
		result: total
	}

	totalRow.getCell(6).font = {
		bold: true,
		color: { argb: `FF${EXCEL_COLORS.white}` }
	}

	totalRow.commit()
}

export function finishSheet(sheet: ExcelJS.Worksheet, currentRow: number) {
	for (let rowNumber = 9; rowNumber <= currentRow; rowNumber++) {
		const row = sheet.getRow(rowNumber)
		for (const column of [5, 6]) {
			const cell = row.getCell(column)
			if (cell.type === ExcelJS.ValueType.Number || cell.type === ExcelJS.ValueType.Formula) {
				// Ячейки шаблона могут ссылаться на один объект стиля.
				cell.style = { ...cell.style, numFmt: RUBLE_FORMAT }
			}
		}
	}

	// Убираем нулевые копейки с учётом пересчёта формул в Excel.
	sheet.addConditionalFormatting({
		ref: `E9:F${currentRow}`,
		rules: [
			{
				type: 'expression',
				priority: 1,
				formulae: ['AND(ISNUMBER(E9),MOD(ROUND(E9,2),1)=0)'],
				style: { numFmt: WHOLE_RUBLE_FORMAT }
			}
		]
	})

	setBorderRange(sheet, 9, currentRow)

	// Примечание и согласие заказчика
	currentRow += 2

	sheet.getRow(currentRow).getCell(2).value =
		'Все дополнительные работы оговариваются с заказчиком и вносятся в смету.'

	sheet.getRow(currentRow).getCell(2).font = { bold: true }

	currentRow += 2

	sheet.getRow(currentRow).getCell(2).value =
		'Ознакомлен и согласен __________________________________________'

	// Размер шрифта
	sheet.eachRow((row, rowNum) => {
		if (rowNum <= 8) return

		row.eachCell(cell => {
			cell.font = { ...cell.font, size: 12 }
		})
	})

	// Параметры печати
	sheet.pageSetup.printArea = `A1:F${currentRow}`
	sheet.pageSetup.fitToPage = true
	sheet.pageSetup.fitToWidth = 1
	sheet.pageSetup.fitToHeight = 0
	sheet.pageSetup.orientation = 'portrait'
	sheet.pageSetup.paperSize = 9

	return currentRow
}
