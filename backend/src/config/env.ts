const supabaseUrl = process.env.SUPABASE_URL
const supabaseKey =
	process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_PUBLISHABLE_KEY

if (!supabaseUrl || !supabaseKey) {
	throw new Error(
		'Supabase не настроен: задайте SUPABASE_URL и ключ в окружении'
	)
}

export const env = {
	supabaseUrl,
	supabaseKey,
	aiApiKey: process.env.AI_API_KEY?.trim(),
	aiBaseUrl: process.env.AI_BASE_URL?.trim() || 'https://api.deepseek.com',
	aiModel: process.env.AI_MODEL?.trim() || 'deepseek-flash'
}
