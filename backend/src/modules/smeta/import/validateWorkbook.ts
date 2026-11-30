import { StringDecoder } from 'node:string_decoder'
import { SaxesParser } from 'saxes'
import { fromBufferPromise } from 'yauzl'
import { AppError } from '../../../utils/appError'

const maxUnpackedBytes = 24 * 1024 * 1024
const maxRows = 10_000
const maxColumns = 128

function address(value = '') {
	const match = /^([A-Z]{1,3})([1-9]\d{0,4})$/.exec(value)
	if (!match) throw new AppError('В книге есть некорректный адрес ячейки.', 400)
	const [, letters, index] = match
	const column = Array.from(letters).reduce((count, letter) => count * 26 + letter.charCodeAt(0) - 64, 0)
	const row = Number(index)
	if (row > maxRows || column > maxColumns) throw new AppError('Таблица выходит за допустимый размер.', 413)
	return { row, column }
}

export async function validateWorkbook(file: Buffer) {
	const zip = await fromBufferPromise(file, { lazyEntries: true, validateEntrySizes: true, strictFileNames: true })
	try {
		if (zip.entryCount > 256) throw new AppError('Слишком много вложений в книге Excel.', 413)

		const names = new Set<string>()
		let unpackedBytes = 0
		let elements = 0
		let mergedCells = 0

		for await (const entry of zip.eachEntry()) {
			if (names.has(entry.fileName)) throw new AppError('В книге есть повторяющиеся вложения.', 400)
			names.add(entry.fileName)
			unpackedBytes += entry.uncompressedSize
			if (unpackedBytes > maxUnpackedBytes) throw new AppError('Книга Excel слишком большая после распаковки.', 413)
			if (entry.fileName.endsWith('/')) continue

			const sheet = /^xl\/worksheets\/sheet\d+\.xml$/i.test(entry.fileName)
			const decoder = new StringDecoder('utf8')
			const parser = /\.xml$/i.test(entry.fileName) ? new SaxesParser() : undefined
			parser?.on('opentag', ({ name, attributes }) => {
				if (++elements > 300_000) throw new AppError('Книга Excel слишком сложная.', 413)
				if (!sheet) return

				if (name === 'row' && Number(attributes.r) > maxRows) {
					throw new AppError('В таблице слишком много строк.', 413)
				}
				if (name === 'c' && attributes.r) address(attributes.r)
				if (name === 'mergeCell') {
					const [first, last = first] = (attributes.ref ?? '').split(':')
					const start = address(first)
					const end = address(last)
					mergedCells += (Math.abs(end.row - start.row) + 1) * (Math.abs(end.column - start.column) + 1)
					if (mergedCells > 20_000) throw new AppError('В таблице слишком много объединённых ячеек.', 413)
				}
			})
			const stream = await zip.openReadStreamPromise(entry)
			// yauzl validates the uncompressed byte count as it reads each stream.
			await new Promise<void>((resolve, reject) => {
				stream.on('error', reject).once('end', resolve)
				stream.on('data', (chunk: Buffer) => {
					try {
						if (parser) parser.write(decoder.write(chunk))
					} catch (error) {
						reject(error)
						stream.destroy()
					}
				})
			})
			parser?.write(decoder.end()).close()
		}

		if (!names.has('[Content_Types].xml') || !names.has('xl/workbook.xml')) {
			throw new AppError('Загрузите книгу Excel в формате XLSX.', 400)
		}
	} finally {
		zip.close()
	}
}
