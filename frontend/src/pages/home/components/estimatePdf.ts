import pdfMake from 'pdfmake/build/pdfmake'
import fonts from 'pdfmake/build/vfs_fonts'
import type { TableCell } from 'pdfmake/interfaces'
import type { GeneratedSmeta } from '../../../api/smetaApi'

pdfMake.addVirtualFileSystem(fonts)

export async function estimatePdf(estimate: GeneratedSmeta) {
	const body = estimate.preview.map(row => {
		const cells: TableCell[] = Array.from({ length: 6 }, () => ({}))
		for (const cell of row.cells) {
			cells[cell.column - 1] = {
				text: cell.text.replace(/ {3,}/g, '    '),
				colSpan: cell.span,
				alignment: cell.align,
				fillColor: cell.background,
				color: cell.color,
				fontSize: Math.min(12, (cell.fontSize ?? 12) * 0.75),
				bold: cell.bold,
				italics: cell.italic,
				decoration: cell.underline ? 'underline' : undefined,
				border: row.framed ? [true, true, true, true] : [false, false, false, false]
			}
		}
		return cells
	})
	const blob = await pdfMake.createPdf({
		pageSize: 'A4',
		pageMargins: [24, 28, 24, 28],
		content: {
			table: { widths: [19, '*', 52, 48, 73, 73], body, dontBreakRows: true },
			layout: {
				hLineWidth: () => 0.5,
				vLineWidth: () => 0.5,
				paddingLeft: () => 2,
				paddingRight: () => 2
			}
		}
	}).getBlob()
	return new File([blob], estimate.filename.replace(/\.xlsx$/i, '.pdf'), { type: 'application/pdf' })
}
