import { supabase } from '../../../config/supabase'
import { unwrap } from '../../../utils/supabaseHelper'
import {
	lastUpdateRowSchema,
	type LastUpdateRow
} from './lists.last-update.schema'

export const fetchLastUpdate = async (): Promise<LastUpdateRow | null> => {
	const raw = await unwrap<unknown>(
		supabase.from('tula_last_update').select('updated_at').maybeSingle()
	)

	if (raw === null) return null

	// parse вернёт { updated_at: Date }
	return lastUpdateRowSchema.parse(raw)
}
