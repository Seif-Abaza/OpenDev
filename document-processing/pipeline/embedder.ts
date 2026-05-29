import type { Chunk } from "./chunker"

export interface Embedding {
  chunk: Chunk
  vector: number[]
}

export interface Embedder {
  embed(chunks: Chunk[]): Embedding[]
  similarity(a: number[], b: number[]): number
  search(query: string, embeddings: Embedding[], k?: number): { chunk: Chunk; score: number }[]
}

function termFrequency(text: string): Map<string, number> {
  const terms = text.toLowerCase().split(/\W+/).filter(Boolean)
  const freq = new Map<string, number>()
  for (const term of terms) {
    freq.set(term, (freq.get(term) ?? 0) + 1)
  }
  return freq
}

function buildVocabulary(chunks: Chunk[]): string[] {
  const terms = new Set<string>()
  for (const chunk of chunks) {
    const tf = termFrequency(chunk.text)
    for (const term of tf.keys()) {
      terms.add(term)
    }
  }
  return [...terms].sort()
}

function tfidfVector(text: string, vocabulary: string[], allTexts: string[]): number[] {
  const tf = termFrequency(text)
  const maxFreq = Math.max(1, ...tf.values())
  const nDocs = allTexts.length + 1

  return vocabulary.map((term) => {
    const tfNorm = (tf.get(term) ?? 0) / maxFreq
    const docCount = allTexts.filter((d) => d.toLowerCase().includes(term)).length + 1
    const idf = Math.log(nDocs / docCount)
    return tfNorm * idf
  })
}

function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0
  let magA = 0
  let magB = 0
  const len = Math.min(a.length, b.length)
  for (let i = 0; i < len; i++) {
    const ai = a[i] ?? 0
    const bi = b[i] ?? 0
    dot += ai * bi
    magA += ai * ai
    magB += bi * bi
  }
  const denom = Math.sqrt(magA) * Math.sqrt(magB)
  return denom === 0 ? 0 : dot / denom
}

export function createEmbedder(): Embedder {
  return {
    embed(chunks: Chunk[]): Embedding[] {
      const vocabulary = buildVocabulary(chunks)
      const allTexts = chunks.map((c) => c.text)

      return chunks.map((chunk) => ({
        chunk,
        vector: tfidfVector(chunk.text, vocabulary, allTexts),
      }))
    },

    similarity: cosineSimilarity,

    search(query: string, embeddings: Embedding[], k = 5): { chunk: Chunk; score: number }[] {
      const allTexts = embeddings.map((e) => e.chunk.text)
      const vocabulary = buildVocabulary(embeddings.map((e) => e.chunk))
      const queryVec = tfidfVector(query, vocabulary, allTexts)

      const scored = embeddings.map((e) => ({
        chunk: e.chunk,
        score: cosineSimilarity(queryVec, e.vector),
      }))

      scored.sort((a, b) => b.score - a.score)
      return scored.slice(0, k)
    },
  }
}
