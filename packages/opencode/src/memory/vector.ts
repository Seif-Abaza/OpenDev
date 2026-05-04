import { Effect, Layer, Context } from "effect"
import { Log } from "@/util/log"

export namespace VectorStore {
  const log = Log.create({ service: "memory.vector" })

  export interface Interface {
    readonly embed: (text: string) => Effect.Effect<number[]>
    readonly cosineSimilarity: (a: number[], b: number[]) => number
    readonly search: (query: string, entries: { id: string; text: string }[], k?: number) => Effect.Effect<{ id: string; score: number }[]>
  }

  export class Service extends Context.Service<Service, Interface>()("@opencode/VectorStore") {}

  const termFrequency = (text: string): Map<string, number> => {
    const terms = text.toLowerCase().split(/\W+/).filter(Boolean)
    const freq = new Map<string, number>()
    for (const term of terms) {
      freq.set(term, (freq.get(term) ?? 0) + 1)
    }
    return freq
  }

  const dotProduct = (a: Map<string, number>, b: Map<string, number>): number => {
    let dot = 0
    for (const [key, val] of a) {
      const bVal = b.get(key)
      if (bVal !== undefined) dot += val * bVal
    }
    return dot
  }

  const magnitude = (v: Map<string, number>): number => {
    let sum = 0
    for (const val of v.values()) sum += val * val
    return Math.sqrt(sum)
  }

  const cosineSimilarity = (a: number[], b: number[]): number => {
    let dot = 0
    let magA = 0
    let magB = 0
    const len = Math.min(a.length, b.length)
    for (let i = 0; i < len; i++) {
      dot += a[i] * b[i]
      magA += a[i] * a[i]
      magB += b[i] * b[i]
    }
    const denom = Math.sqrt(magA) * Math.sqrt(magB)
    return denom === 0 ? 0 : dot / denom
  }

  const tfidfVector = (text: string, allDocs: string[]): number[] => {
    const tf = termFrequency(text)
    const maxFreq = Math.max(1, ...tf.values())
    const terms = [...tf.keys()]
    const nDocs = allDocs.length + 1

    const vector: number[] = []
    for (const term of terms) {
      const tfNorm = (tf.get(term) ?? 0) / maxFreq
      const docCount = allDocs.filter((d) => d.toLowerCase().includes(term)).length + 1
      const idf = Math.log(nDocs / docCount)
      vector.push(tfNorm * idf)
    }

    if (vector.length === 0) vector.push(0)
    return vector
  }

  export const layer: Layer.Layer<Service> = Layer.effect(
    Service,
    Effect.sync(() => {
      const allDocs: string[] = []
      const self: Interface = {
        embed: Effect.fn("VectorStore.embed")(function* (text: string) {
          return tfidfVector(text, allDocs)
        }),

        cosineSimilarity: (a: number[], b: number[]) => cosineSimilarity(a, b),

        search: Effect.fn("VectorStore.search")(function* (query, entries, k = 5) {
          const queryVec = tfidfVector(query, allDocs)

          const scored = entries.map((entry) => ({
            id: entry.id,
            score: cosineSimilarity(queryVec, tfidfVector(entry.text, allDocs)),
          }))

          return scored.sort((a, b) => b.score - a.score).slice(0, k)
        }),
      }

      return Service.of(self)
    }),
  )
}
