import { z } from 'zod'

export const problemDetailsSchema = z.object({
  type: z.string().optional(),
  title: z.string(),
  status: z.number(),
  detail: z.string().optional(),
  instance: z.string().optional(),
  errors: z.record(z.string(), z.array(z.string())).optional(),
})

export type ProblemDetails = z.infer<typeof problemDetailsSchema>

export class ApiError extends Error {
  public readonly status: number
  public readonly problem: ProblemDetails

  constructor(problem: ProblemDetails) {
    super(problem.detail ?? problem.title)
    this.name = 'ApiError'
    this.status = problem.status
    this.problem = problem
  }
}

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? '/api/v1'

let inMemoryAccessToken: string | null = null
let refreshInFlight: Promise<string | null> | null = null
let onUnauthorizedCallback: (() => void) | null = null

export function setInMemoryToken(token: string | null): void {
  inMemoryAccessToken = token
}

export function getInMemoryToken(): string | null {
  return inMemoryAccessToken
}

export function registerUnauthorizedHandler(cb: () => void): void {
  onUnauthorizedCallback = cb
}

async function refreshAccessToken(): Promise<string | null> {
  if (refreshInFlight) return refreshInFlight

  refreshInFlight = (async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
      })
      if (!response.ok) {
        inMemoryAccessToken = null
        onUnauthorizedCallback?.()
        return null
      }
      const data = (await response.json()) as { accessToken?: string }
      if (data.accessToken) {
        inMemoryAccessToken = data.accessToken
        return data.accessToken
      }
      return null
    } catch {
      inMemoryAccessToken = null
      return null
    } finally {
      refreshInFlight = null
    }
  })()

  return refreshInFlight
}

async function parseProblemDetails(response: Response): Promise<ProblemDetails> {
  try {
    const raw = await response.json()
    const parsed = problemDetailsSchema.safeParse(raw)
    if (parsed.success) return parsed.data
  } catch {
    // Non-JSON response
  }
  return {
    title: response.statusText || 'Request failed',
    status: response.status,
    detail: `HTTP ${response.status} from ${response.url}`,
  }
}

export interface RequestOptions<TOutput> extends Omit<RequestInit, 'body'> {
  body?: unknown
  schema?: z.ZodType<TOutput>
  skipAuthRetry?: boolean
}

export async function apiRequest<TOutput = unknown>(
  path: string,
  options: RequestOptions<TOutput> = {},
): Promise<TOutput> {
  const { body, schema, skipAuthRetry = false, headers: customHeaders, ...rest } = options
  const url = path.startsWith('http') ? path : `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`

  const headers = new Headers(customHeaders)
  if (body !== undefined && !(body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }
  if (inMemoryAccessToken) {
    headers.set('Authorization', `Bearer ${inMemoryAccessToken}`)
  }

  const execute = () =>
    fetch(url, {
      ...rest,
      credentials: 'include',
      headers,
      body:
        body === undefined
          ? undefined
          : body instanceof FormData
            ? body
            : JSON.stringify(body),
    })

  let response = await execute()

  if (response.status === 401 && !skipAuthRetry && !path.includes('/auth/refresh')) {
    const nextToken = await refreshAccessToken()
    if (nextToken) {
      headers.set('Authorization', `Bearer ${nextToken}`)
      response = await execute()
    }
  }

  if (!response.ok) {
    const problem = await parseProblemDetails(response)
    throw new ApiError(problem)
  }

  if (response.status === 204) {
    return undefined as TOutput
  }

  const json = (await response.json()) as unknown
  if (schema) {
    return schema.parse(json)
  }
  return json as TOutput
}
