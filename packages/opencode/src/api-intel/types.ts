import z from "zod"

export const ApiEndpoint = z.object({
  method: z.enum(["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS", "HEAD"]),
  path: z.string(),
  requestBody: z.any().optional(),
  responseBody: z.any().optional(),
  params: z.record(z.string(), z.any()).optional(),
  headers: z.record(z.string(), z.string()).optional(),
})
export type ApiEndpoint = z.infer<typeof ApiEndpoint>

export const OpenApiSpec = z.object({
  openapi: z.string().default("3.0.0"),
  info: z.object({
    title: z.string(),
    version: z.string().default("1.0.0"),
    description: z.string().optional(),
  }),
  paths: z.record(
    z.string(),
    z.record(
      z.string(),
      z.object({
        summary: z.string().optional(),
        parameters: z.array(z.any()).optional(),
        requestBody: z.any().optional(),
        responses: z.record(z.string(), z.any()).optional(),
      }),
    ),
  ),
})
export type OpenApiSpec = z.infer<typeof OpenApiSpec>

export const SdkConfig = z.object({
  name: z.string(),
  baseUrl: z.string(),
  spec: OpenApiSpec,
})
export type SdkConfig = z.infer<typeof SdkConfig>
