import path from 'path'
import dotenv from 'dotenv'

// Node.js может взять настройки из корневого .env при запуске из backend.
dotenv.config({
	path: path.resolve(process.cwd(), '../.env')
})
