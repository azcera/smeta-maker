import type ExcelJS from 'exceljs'

const numberFormat = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 20 })
const moneyFormat = new Intl.NumberFormat('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

function cellText(cell: ExcelJS.Cell, money: boolean) {
	const value = cell.result ?? cell.value
	if (typeof value !== 'number') return cell.text

	if (!money) return numberFormat.format(value)
	return `${moneyFormat.format(value).replace(/,00$/, '')}\u00a0₽`
}

export function getSmetaPreview(sheet: ExcelJS.Worksheet, totalRow: number, lastRow: number) {
	const columnWidths = Array.from({ length: 6 }, (_, index) =>
		Math.round((sheet.getColumn(index + 1).width ?? sheet.properties.defaultColWidth ?? 9) * 7)
	)
	const rows = []
	for (let number = 1; number <= lastRow; number++) {
		const row = sheet.getRow(number)
		const cells = []
		for (let column = 1; column <= 6; column++) {
			const cell = row.getCell(column)
			if (cell.master !== cell) continue

			let span = 1
			while (column + span <= 6 && row.getCell(column + span).master === cell) span++
			if (number > totalRow && column === 2) span = 5

			const fill = cell.fill?.type === 'pattern' ? cell.fill.fgColor : undefined
			const ink = cell.font?.color
			const align = cell.alignment?.horizontal
			const vertical = cell.alignment?.vertical
			cells.push({
				column,
				span,
				text: cellText(cell, number >= 9 && number <= totalRow && column >= 5).trim(),
				background: fill?.argb ? `#${fill.argb.slice(-6)}` : number === 8 ? '#345b86' : undefined,
				color: ink?.argb ? `#${ink.argb.slice(-6)}` : number === 8 ? '#ffffff' : undefined,
				align: align === 'center' || align === 'right' ? align : 'left',
				verticalAlign: vertical === 'top' || vertical === 'middle' ? vertical : 'bottom',
				fontSize: cell.font?.size,
				serif: cell.font?.name === 'Cambria',
				bold: cell.font?.bold,
				italic: cell.font?.italic,
				underline: Boolean(cell.font?.underline)
			})
			column += span - 1
		}
		rows.push({
			number,
			height: (row.height ?? sheet.properties.defaultRowHeight) * 4 / 3,
			framed: number >= 8 && number <= totalRow,
			cells
		})
	}
	return { rows, columnWidths }
}
