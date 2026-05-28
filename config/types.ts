export interface PdfToolResult {
  stdout: string
  stderr: string
  code: number
}

export interface ModelProvider {
  name: string
  isFree: boolean
  endpoint?: string
}

export type FreeProviderName = "OpenRouter" | "OpenCode Zen" | "DeepSeek" | "LM Studio" | "Ollama" | "Z.AI"

export type PaidProviderName =
  | "OpenAI"
  | "Anthropic"
  | "Google"
  | "AWS Bedrock"
  | "Azure"
  | "Groq"
  | "Mistral"
  | "Together"
  | "xAI"
  | "Perplexity"
  | "DeepInfra"
  | "Cerebras"
  | "Cohere"
  | "OpenRouter"
