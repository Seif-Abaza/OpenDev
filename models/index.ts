import type { ModelProvider, FreeProviderName, PaidProviderName } from "../config/types"

const FREE_PROVIDERS: FreeProviderName[] = ["OpenRouter", "OpenCode Zen", "DeepSeek", "LM Studio", "Ollama", "Z.AI"]

const PAID_PROVIDERS: PaidProviderName[] = [
  "OpenAI",
  "Anthropic",
  "Google",
  "AWS Bedrock",
  "Azure",
  "Groq",
  "Mistral",
  "Together",
  "xAI",
  "Perplexity",
  "DeepInfra",
  "Cerebras",
  "Cohere",
  "OpenRouter",
]

const useFree = (): boolean => process.argv.includes("/useFree")

export const getModelProvider = (name?: string): ModelProvider => {
  if (name) {
    const isFree = FREE_PROVIDERS.includes(name as FreeProviderName) || useFree()
    return { name, isFree }
  }

  // Use default provider based on flag
  if (useFree()) {
    return { name: "OpenCode Zen", isFree: true }
  }

  return { name: "DeepSeek", isFree: false }
}

export const getAvailableProviders = (): ModelProvider[] => {
  const free = useFree()
  if (free) {
    return FREE_PROVIDERS.map((name) => ({ name, isFree: true }))
  }
  return PAID_PROVIDERS.map((name) => ({ name, isFree: false }))
}

export const isFreeMode = useFree
