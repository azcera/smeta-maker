import path from 'path'
import dotenv from 'dotenv'

// На хостинге переменные уже находятся в process.env. Локально
// читаем .env из родительской папки backend; существующие переменные
// окружения dotenv не перезаписывает.
if (typeof __dirname !== 'undefined') {
	dotenv.config({
		path: [
			path.resolve(process.cwd(), '.env'),
			path.resolve(process.cwd(), '../.env'),
			path.resolve(__dirname, '../../.env')
		],
		quiet: true
	})
}

const supabaseUrl = process.env.SUPABASE_URL
const supabaseAuthKey = process.env.SUPABASE_PUBLISHABLE_KEY?.trim()
const supabaseKey = process.env.SUPABASE_SECRET_KEY?.trim() || supabaseAuthKey

if (!supabaseUrl || !supabaseKey || !supabaseAuthKey) {
	throw new Error(
		'Supabase не настроен: задайте SUPABASE_URL и SUPABASE_PUBLISHABLE_KEY'
	)
}

export const env = {
	supabaseUrl,
	supabaseKey,
	supabaseAuthKey,
	aiApiKey: process.env.AI_API_KEY?.trim(),
	aiBaseUrl: process.env.AI_BASE_URL?.trim() || 'https://api.deepseek.com',
	aiModel: process.env.AI_MODEL?.trim() || 'deepseek-flash'
}
