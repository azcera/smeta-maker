import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import path from 'path'
import { defineConfig, loadEnv } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

const envDir = path.resolve(import.meta.dirname, '../')

export default defineConfig(({ mode }) => {
	const { PORT, VITE_PORT } = loadEnv(mode, envDir, '')
	return {
		plugins: [
			react(),
			tailwindcss(),
			VitePWA({
				registerType: 'autoUpdate',
				includeAssets: [
					'favicon.svg',
					'favicon.ico',
					'favicon-96x96.png',
					'apple-touch-icon.png',
					'web-app-manifest-192x192.png',
					'web-app-manifest-512x512.png'
				],
				manifest: {
					name: 'Сметовик',
					short_name: 'Сметовик',
					theme_color: '#0a0a0a',
					background_color: '#0a0a0a',
					display: 'standalone',
					orientation: 'portrait-primary',
					start_url: '/',
					scope: '/',
					lang: 'ru',
					icons: [
						{
							src: 'web-app-manifest-192x192.png',
							sizes: '192x192',
							type: 'image/png'
						},
						{
							src: 'web-app-manifest-512x512.png',
							sizes: '512x512',
							type: 'image/png'
						},
						{
							src: 'web-app-manifest-512x512.png',
							sizes: '512x512',
							type: 'image/png',
							purpose: 'maskable'
						}
					]
				},
				workbox: {
					// кэш статики приложения
					globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
					navigateFallbackDenylist: [/^\/api(?:\/|$)/],
					runtimeCaching: [
						{
							urlPattern: ({ url }) => /^\/api\/(?:works|units|last-update)$/.test(url.pathname),
							handler: 'NetworkFirst',
							options: {
								cacheName: 'api-cache',
								expiration: {
									maxEntries: 50,
									maxAgeSeconds: 60 * 60 * 24 // 1 день
								},
								networkTimeoutSeconds: 5
							}
						}
					]
				}
			})
		],
		envDir,
		server: {
			host: true,
			port: Number(VITE_PORT) || 5173,
			proxy: {
				'/api': {
					target: 'http://127.0.0.1:' + (Number(PORT) || 3000),
					changeOrigin: true
				}
			}
		}
	}
})
