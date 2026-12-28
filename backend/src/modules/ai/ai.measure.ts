import { AppError } from '../../utils/appError'
import type { Room, RoomPlan } from './ai.schema'

export const round = (value: number) => Math.round(value * 10000) / 10000

export function measureRoom(room: Room): RoomPlan {
	const { width, length, height, openings } = room
	const perimeter = 2 * (width + length)
	const wallsGross = height === null ? null : perimeter * height
	const spans = new Map<string, { start: number; end: number }[]>()
	let openingArea = 0
	let complete = true
	for (const opening of openings) {
		const { wall, offset, width: openingWidth, height: openingHeight } = opening
		if (openingHeight !== null && height !== null && openingHeight > height) {
			throw new AppError(`Высота проёма превышает высоту помещения «${room.name}».`, 422)
		}
		if (wall) {
			const wallLength = wall === 'top' || wall === 'bottom' ? width : length
			const end = (offset ?? 0) + (openingWidth ?? 0)
			if (end > wallLength + 1e-8) throw new AppError(`Проём выходит за границы стены в помещении «${room.name}».`, 422)
			if (offset !== null && openingWidth !== null) {
				const intervals = spans.get(wall) ?? []
				if (intervals.some(span => end > span.start + 1e-8 && offset < span.end - 1e-8)) {
					throw new AppError(`Проёмы перекрываются в помещении «${room.name}».`, 422)
				}
				spans.set(wall, [...intervals, { start: offset, end }])
			}
		}
		if (openingWidth === null || openingHeight === null) complete = false
		else openingArea += openingWidth * openingHeight
	}
	return {
		...room,
		metrics: {
			floor: round(width * length), ceiling: round(width * length), perimeter: round(perimeter),
			wallsGross: wallsGross === null ? null : round(wallsGross),
			wallsNet: wallsGross === null || !complete || openingArea > wallsGross ? null : round(wallsGross - openingArea)
		}
	}
}
