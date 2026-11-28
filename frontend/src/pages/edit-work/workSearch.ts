import type { NormalizedWork } from '../../types'

const wordFamilies = [
	/^(?:покрас|окрас|красит|красил|крашен|выкрас)/u,
	/^(?:(?:по|о|на|при)кле|клеи(?:ть|л)|клеен)/u,
	/^(?:обои|обоев|обоем|обоя|обой|обоек)/u,
	/^(?:шпакл|шпатл)/u,
	/^(?:грунт(?:ов|у[ею]|оват|ован)|прогрунт)/u,
	/^(?:штукатур|оштукатур)/u,
	/^(?:выравн|выровн)/u,
	/^(?:монтаж|монтир|смонтир|устан(?:ов|авл))/u,
	/^(?:демонтаж|демонтир|снят|сним|удален|удалит|разбор|разобрат)/u,
	/^(?:уклад|улож|настил|постел|стелит)/u,
	/^(?:гкл$|гипсокартон)/u,
	/^(?:кафел|плитк)/u,
	/^керамогранит/u,
	/^(?:штроб|штраб)/u
]

const endings = /(?:иями|ями|ами|ого|его|ому|ему|ыми|ими|ая|яя|ое|ее|ую|юю|ые|ие|ой|ей|ов|ев|ам|ям|ах|ях|ом|ем|ию|ия|ий|ый|ть|[аеиоуыэюяьй])$/u
const prepositions = new Set(['в', 'на', 'по', 'под', 'из', 'к', 'с', 'со', 'за', 'у', 'о', 'от', 'до', 'над', 'для', 'и'])

function words(value: string) {
	return value.toLowerCase().replace(/ё/g, 'е').match(/[\p{L}\p{N}]+/gu) ?? []
}

function prepare(word: string) {
	const stem = word.replace(endings, '')
	return {
		word,
		stem: stem.length >= 3 ? stem : word,
		family: wordFamilies.findIndex(pattern => pattern.test(word))
	}
}

function closeSpelling(first: string, second: string, limit: number) {
	if (Math.abs(first.length - second.length) > limit) return false

	let previous = Array.from({ length: second.length + 1 }, (_, index) => index)
	let beforePrevious = previous
	for (let row = 1; row <= first.length; row++) {
		const current = [row]
		for (let column = 1; column <= second.length; column++) {
			const cost = first[row - 1] === second[column - 1] ? 0 : 1
			let distance = Math.min(
				current[column - 1] + 1,
				previous[column] + 1,
				previous[column - 1] + cost
			)
			if (
				row > 1 && column > 1 &&
				first[row - 1] === second[column - 2] &&
				first[row - 2] === second[column - 1]
			) {
				distance = Math.min(distance, beforePrevious[column - 2] + 1)
			}
			current.push(distance)
		}
		beforePrevious = previous
		previous = current
	}
	return previous[second.length] <= limit
}

function matchScore(query: ReturnType<typeof prepare>, candidate: ReturnType<typeof prepare>) {
	if (query.word === candidate.word) return 8
	if (candidate.word.startsWith(query.word)) return 6
	if (query.stem === candidate.stem) return 5
	if (query.family >= 0 && query.family === candidate.family) return 4
	if (query.family >= 0 && candidate.family >= 0) return 0
	if (candidate.word.includes(query.word)) return 3
	if (
		query.word.length < 4 ||
		!/^\p{L}+$/u.test(query.word) ||
		!/^\p{L}+$/u.test(candidate.word)
	) return 0

	const limit = query.word.length >= 8 ? 2 : 1
	const closeStems = query.stem.length >= 4 && candidate.stem.length >= 4 &&
		closeSpelling(query.stem, candidate.stem, limit)
	return closeStems || closeSpelling(query.word, candidate.word, limit) ? 1 : 0
}

export function searchWorks(works: NormalizedWork[], query: string) {
	const queryWords = words(query)
	if (!queryWords.length) return works
	const significantWords = queryWords.filter(word => !prepositions.has(word))
	const terms = (significantWords.length ? significantWords : queryWords).map(prepare)
	const phrase = queryWords.join(' ')

	const matches = works.flatMap(work => {
		const nameWords = words(work.name)
		const candidates = nameWords.map(prepare)
		let score = 0
		for (const term of terms) {
			let best = 0
			for (const candidate of candidates) {
				best = Math.max(best, matchScore(term, candidate))
				if (best === 8) break
			}
			if (!best) return []
			score += best
		}
		const name = nameWords.join(' ')
		const phraseIndex = ` ${name} `.indexOf(` ${phrase} `)
		const phraseRank = Number(phraseIndex >= 0) + Number(phraseIndex === 0) + Number(name === phrase)
		const firstMatch = candidates[0] ? matchScore(terms[0], candidates[0]) : 0
		return [{ work, phraseRank, score: score * 2 + firstMatch }]
	})

	return matches
		.sort((a, b) => b.phraseRank - a.phraseRank || b.score - a.score)
		.map(result => result.work)
}
