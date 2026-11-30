import { LIST_TABLE, supabase } from '../../../config/supabase'
import { unwrap } from '../../../utils/supabaseHelper'
import type { FetchWorksType } from './lists.works.schema'

export const fetchWorks = async ({ id, category }: FetchWorksType) => {
	if (!id && !category) {
		const rows = []
		const pageSize = 500
		const signal = AbortSignal.timeout(10_000)
		for (let start = 0; ; start += pageSize) {
			const page = await fetchWorksPage(start, pageSize, signal)
			rows.push(...page)
			if (page.length < pageSize) return rows
		}
	}

	let query = supabase.from(LIST_TABLE).select('_id,vid,price,izmer,kategor')

	if (id) {
		query = query.eq('_id', id)
	} else if (category) {
		query = query.ilike('kategor', `%${category}%`)
	}

	return unwrap(query)
}

export const fetchWorksPage = (start: number, size: number, signal?: AbortSignal) => {
	const query = supabase.from(LIST_TABLE).select('_id,vid,price,izmer,kategor').order('_id').range(start, start + size - 1)
	return unwrap(signal ? query.abortSignal(signal) : query)
}
