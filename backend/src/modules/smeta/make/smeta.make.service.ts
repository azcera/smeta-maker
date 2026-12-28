import ExcelJS from 'exceljs'
import slugify from 'slugify'
import { TEMPLATE_BASE64 } from '../../../templateBase64'
import { finishSheet, writeItem, writePlace, writeSubtotal, writeTotal } from './smeta.make.rows'
import type { GenerateSmetaBody } from './smeta.make.schema'
import { getSmetaPreview } from './smeta.make.preview'

export const generateSmeta = async (body: GenerateSmetaBody) => {
	const year = new Date().getFullYear()

	const { object, places, includePlaceTotals = true, transportCost, trashCost, includePreview } = body

	const placeEntries = Object.entries(places)

	const showPlaceSubtotals = includePlaceTotals && placeEntries.length > 1

	const totalParts: string[] = []
	let grandTotal = 0

	const workbook = new ExcelJS.Workbook()

	await workbook.xlsx.load(Buffer.from(TEMPLATE_BASE64, 'base64') as unknown as Parameters<typeof workbook.xlsx.load>[0])

	const sheet = workbook.getWorksheet(1)

	if (!sheet) {
		throw new Error('Лист не найден в шаблоне')
	}

	sheet.getColumn('E').width = 16

	// Шапка сметы
	sheet.getCell('C4').value = object

	const cellA6 = sheet.getCell('A6')

	if (typeof cellA6.value === 'string') {
		cellA6.value = cellA6.value.replace('ГОД', year.toString())
	}

	let currentRow = 9

	// Работы по помещениям
	for (const [placeName, works] of placeEntries) {
		writePlace(sheet, currentRow++, placeName)
		const start = currentRow
		let total = 0
		for (const work of works) {
			total += writeItem(sheet.getRow(currentRow), work, currentRow - start + 1)
			currentRow++
		}
		grandTotal += total

		const range = currentRow > start ? `F${start}:F${currentRow - 1}` : undefined
		if (showPlaceSubtotals) {
			writeSubtotal(sheet.getRow(currentRow), placeName, range, total)
			totalParts.push(`F${currentRow}`)
			currentRow++
		} else if (range) {
			totalParts.push(range)
		}
	}

	// Дополнительные расходы
	const combined = transportCost !== undefined && trashCost !== undefined
	const price = (transportCost ?? 0) + (trashCost ?? 0)
	if (price || combined) {
		const name = combined
			? 'ТРАНСПОРТНЫЕ РАСХОДЫ И ВЫНОС, УБОРКА МУСОРА'
			: transportCost ? 'ТРАНСПОРТНЫЕ РАСХОДЫ' : 'ВЫНОС, УБОРКА МУСОРА'
		const row = sheet.getRow(currentRow)
		writeItem(row, { name, unit: 'комплекс', quantity: 1, price })
		if (combined) row.getCell(5).value = { formula: `${transportCost}+${trashCost}`, result: price }
		grandTotal += price
		totalParts.push(`F${currentRow}`)
		currentRow++
	}

	writeTotal(sheet.getRow(currentRow), totalParts, grandTotal)
	const lastRow = finishSheet(sheet, currentRow)

	// Имя файла
	const safeName = slugify(object, {
		lower: true,
		strict: true,
		replacement: '_'
	}).substring(0, 40)

	const filename = `smeta_${safeName || 'document'}.xlsx`
	const xlsxBuffer = Buffer.from(await workbook.xlsx.writeBuffer())

	return {
		xlsxBuffer,
		filename,
		preview: includePreview ? getSmetaPreview(sheet, currentRow, lastRow) : undefined
	}
}
