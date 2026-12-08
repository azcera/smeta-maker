import { z } from 'zod'

const name = z.string().trim().min(1).max(240)
const id = z.string().min(1).max(80)
const money = z.number().nonnegative().max(1e9)
const size = z.number().positive().max(1000)

const opening = z.strictObject({
	kind: z.enum(['window', 'door']),
	wall: z.enum(['top', 'right', 'bottom', 'left']).nullable(),
	offset: z.number().nonnegative().max(1000).nullable(),
	width: size.nullable(),
	height: size.nullable()
})

const room = z.strictObject({
	name,
	width: size,
	length: size,
	height: size.nullable(),
	openings: z.array(opening).max(20)
})

export const metricsSchema = z.strictObject({
	floor: z.number(),
	ceiling: z.number(),
	perimeter: z.number(),
	wallsGross: z.number().nullable(),
	wallsNet: z.number().nullable()
})

const quantity = z.union([
	z.number().positive().max(1e8),
	z.strictObject({ room: name, measure: metricsSchema.keyof() })
])
const search = z.array(z.string().trim().min(2).max(100)).min(1).max(4)
const settings = z.strictObject({
	objectName: z.string().trim().max(240).optional(),
	transportCost: money.optional(),
	trashCost: money.optional(),
	isTransportCost: z.boolean().optional(),
	isTrashCost: z.boolean().optional()
})

const operation = z.discriminatedUnion('type', [
	z.strictObject({ type: z.literal('addPlace'), placeId: id, name }),
	z.strictObject({ type: z.literal('renamePlace'), placeId: id, name }),
	z.strictObject({ type: z.literal('movePlace'), placeId: id, beforePlaceId: id.optional() }),
	z.strictObject({ type: z.literal('removePlace'), placeId: id }),
	z.strictObject({
		type: z.literal('addWork'), placeId: id, name, unit: name, quantity,
		search: search.optional(), catalogId: z.number().int().positive().optional(), price: money.optional(),
		estimateAs: z.literal('bathtubSeal').optional()
	}),
	z.strictObject({
		type: z.literal('updateWork'), placeId: id, workId: id,
		name: name.optional(), unit: name.optional(), quantity: quantity.optional(),
		price: money.optional(), search: search.optional(), catalogId: z.number().int().positive().optional()
	}),
	z.strictObject({
		type: z.literal('adjustWorks'),
		targets: z.array(z.strictObject({ placeId: id, workIds: z.array(id).min(1).max(500).optional() })).min(1).max(100).optional(),
		field: z.enum(['quantity', 'price']),
		multiply: z.number().positive().max(1e8),
		add: z.number().min(-1e9).max(1e9).optional()
	}),
	z.strictObject({ type: z.literal('removeWork'), placeId: id, workId: id }),
	z.strictObject({ type: z.literal('moveWork'), placeId: id, workId: id, toPlaceId: id, beforeWorkId: id.optional() }),
	z.strictObject({ type: z.literal('settings'), values: settings })
])

const clarification = z.strictObject({
	question: z.string().trim().min(1).max(400),
	options: z.array(z.string().trim().min(1).max(240)).min(2).max(4)
})

export const replySchema = z.strictObject({
	message: z.string().trim().min(1).max(4500),
	plans: z.array(room).max(12).nullable(),
	operations: z.array(operation).max(80),
	catalogTopics: z.array(z.string().trim().min(2).max(100)).max(8).optional(),
	showCatalog: z.boolean().optional(),
	clarification: clarification.optional(),
	discardDraft: z.boolean().optional()
})

const work = z.strictObject({
	name: z.string().max(1000),
	unit: z.string().max(240),
	price: z.number(),
	quantity: z.number()
})
const place = z.strictObject({
	name: z.string().max(1000),
	works: z.array(work).max(500)
})
const referenceEstimate = settings.required().extend({
	objectName: z.string().max(1000),
	places: z.array(place).max(100)
})

export const requestSchema = z.strictObject({
	newProject: z.boolean().optional(),
	message: z.string().trim().min(1).max(4000),
	history: z.array(z.strictObject({
		role: z.enum(['user', 'assistant']),
		content: z.string().min(1).max(4500)
	})).max(12),
	plans: z.array(room).max(12),
	pendingDraft: z.string().max(18000).optional(),
	draftContext: z.strictObject({ unpricedWorkIds: z.array(id) }).optional(),
	referenceEstimates: z.array(referenceEstimate).optional(),
	estimate: referenceEstimate.extend({
		places: z.array(place.extend({
			id,
			works: z.array(work.extend({
				id,
				fromDb: z.boolean().optional()
			})).max(500)
		})).max(100)
	})
})

export type Room = z.infer<typeof room>
export type AiRequest = z.infer<typeof requestSchema>
type ModelOperation = z.infer<typeof operation>
export type CatalogOption = { id: number; name: string; unit: string; price: number; category: string }
export type RoomPlan = Room & { metrics: z.infer<typeof metricsSchema> }
export type DraftOperation =
	| Exclude<ModelOperation, { type: 'addWork' | 'updateWork' }>
	| (Omit<Extract<ModelOperation, { type: 'addWork' }>, 'search' | 'quantity' | 'catalogId' | 'estimateAs'> & {
		quantity: number; rates?: CatalogOption[]; suggestedRate?: number
	})
	| (Omit<Extract<ModelOperation, { type: 'updateWork' }>, 'search' | 'quantity' | 'catalogId'> & {
		quantity?: number; rates?: CatalogOption[]; suggestedRate?: number
	})

export type AiReply = { message: string; plans: RoomPlan[]; operations: DraftOperation[]; catalog?: CatalogOption[]; clarification?: z.infer<typeof clarification>; discardDraft?: boolean }
