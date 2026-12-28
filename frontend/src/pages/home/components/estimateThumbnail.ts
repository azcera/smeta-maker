import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate'
import type { SmetaPreviewRow } from '../../../api/smetaApi'

function drawThumbnail(rows: SmetaPreviewRow[], widths: number[]) {
	const canvas = document.createElement('canvas')
	canvas.width = 192
	canvas.height = 272
	const ctx = canvas.getContext('2d')
	if (!ctx) return

	ctx.fillStyle = '#fff'
	ctx.fillRect(0, 0, canvas.width, canvas.height)
	const scale = (canvas.width - 12) / widths.reduce((sum, width) => sum + width, 0)
	ctx.translate(6, 6)
	ctx.scale(scale, scale)
	ctx.textBaseline = 'middle'
	ctx.strokeStyle = '#475569'
	let y = 0
	for (const row of rows) {
		const height = row.height || 20
		if ((y + height) * scale > canvas.height - 12) break
		let x = 0
		for (const cell of row.cells) {
			const width = widths.slice(cell.column - 1, cell.column - 1 + cell.span).reduce((sum, w) => sum + w, 0)
			if (cell.background) {
				ctx.fillStyle = cell.background
				ctx.fillRect(x, y, width, height)
			}
			if (row.framed) ctx.strokeRect(x, y, width, height)
			if (cell.text) {
				ctx.fillStyle = cell.color ?? '#111'
				ctx.font = `${cell.bold ? 'bold ' : ''}${(cell.fontSize ?? 12) * 4 / 3}px Arial`
				ctx.textAlign = cell.align
				const offset = cell.align === 'center' ? width / 2 : cell.align === 'right' ? width - 3 : 3
				ctx.fillText(cell.text, x + offset, y + height / 2, width - 6)
			}
			x += width
		}
		y += height
	}
	return Uint8Array.from(atob(canvas.toDataURL('image/jpeg', 0.8).split(',')[1]), byte => byte.charCodeAt(0))
}

export function withEstimateThumbnail(bytes: Uint8Array<ArrayBuffer>, rows: SmetaPreviewRow[], widths: number[]) {
	try {
		const thumbnail = drawThumbnail(rows, widths)
		if (!thumbnail) return bytes
		const parts = unzipSync(bytes)
		const rels = strFromU8(parts['_rels/.rels'])
		if (rels.includes('/metadata/thumbnail')) return bytes

		parts['docProps/thumbnail.jpeg'] = thumbnail
		parts['_rels/.rels'] = strToU8(rels.replace('</Relationships>',
			'<Relationship Id="rIdThumbnail" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/thumbnail" Target="docProps/thumbnail.jpeg"/></Relationships>'
		))
		parts['[Content_Types].xml'] = strToU8(strFromU8(parts['[Content_Types].xml']).replace('</Types>',
			'<Override PartName="/docProps/thumbnail.jpeg" ContentType="image/jpeg"/></Types>'
		))
		return zipSync(parts, { level: 4 })
	} catch {
		// Если браузер не разрешает получить изображение, оставляем исходную книгу.
		return bytes
	}
}
