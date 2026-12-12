import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

// OpenAI-compatible cloud providers live next to this file in providers.json,
// which is gitignored — API keys never enter the repository or browser storage.
const configPath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), 'providers.json')

export function loadProviders() {
  try {
    if (!existsSync(configPath)) return []
    const parsed = JSON.parse(readFileSync(configPath, 'utf8'))
    if (!Array.isArray(parsed?.providers)) return []
    return parsed.providers
      .filter((entry) => entry && typeof entry.id === 'string' && typeof entry.baseUrl === 'string' && typeof entry.apiKey === 'string')
      .map((entry) => ({
        id: entry.id,
        name: String(entry.name || entry.id).slice(0, 40),
        baseUrl: entry.baseUrl.replace(/\/$/, ''),
        apiKey: entry.apiKey,
        models: (Array.isArray(entry.models) ? entry.models : [])
          .filter((model) => model && typeof model.id === 'string')
          .map((model) => ({ id: model.id.slice(0, 100), vision: model.vision === true }))
          .slice(0, 40),
      }))
      .filter((entry) => entry.models.length > 0)
  } catch {
    return []
  }
}

export function saveProviders(providers) {
  writeFileSync(configPath, `${JSON.stringify({ providers }, null, 2)}\n`, 'utf8')
}

// What the client sees — the API key stays on the server.
export function publicProvider(provider) {
  return {
    id: provider.id,
    name: provider.name,
    baseUrl: provider.baseUrl,
    models: provider.models,
    configured: true,
  }
}

export function slugifyProviderId(name) {
  const slug = String(name || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30)
  return slug || 'provider'
}

export function validateBaseUrl(value) {
  try {
    const url = new URL(value)
    if (url.protocol === 'https:') return url.toString().replace(/\/$/, '')
    // http is only acceptable for local relays like LiteLLM or a dev proxy.
    if (url.protocol === 'http:' && ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)) return url.toString().replace(/\/$/, '')
  } catch {
    // fall through
  }
  return ''
}

// Model names are "providerId:modelId" — the first colon splits them, which
// leaves model ids free to hold their own separators (e.g. OpenRouter's
// "openrouter:openai/gpt-4o"). Returns null for plain Ollama model names.
export function splitRemoteModel(model, providers) {
  if (typeof model !== 'string') return null
  const colon = model.indexOf(':')
  if (colon < 0) return null
  const provider = (providers || loadProviders()).find((entry) => entry.id === model.slice(0, colon))
  if (!provider) return null
  return { provider, modelId: model.slice(colon + 1) }
}

export function remoteModelDescriptors(providers) {
  return providers.flatMap((provider) =>
    provider.models.map((model) => ({
      name: `${provider.id}:${model.id}`,
      remote: true,
      provider: provider.name,
      size: 0,
      family: 'cloud',
      parameterSize: '',
      quantization: '',
      format: '',
      vision: model.vision === true,
    })),
  )
}

// Ollama message format → OpenAI chat/completions format. Images travel as
// data URLs inside content parts on user turns.
export function toOpenAiMessages(messages) {
  return messages.map(({ role, content, images }) => {
    if (role === 'user' && Array.isArray(images) && images.length) {
      return {
        role,
        content: [
          { type: 'text', text: content || '' },
          ...images.map((image) => ({ type: 'image_url', image_url: { url: `data:image/jpeg;base64,${image}` } })),
        ],
      }
    }
    return { role, content }
  })
}

export function openAiChatPayload({ modelId, messages, stream, options = {} }) {
  const payload = {
    model: modelId,
    messages: toOpenAiMessages(messages),
    stream,
    temperature: typeof options.temperature === 'number' ? options.temperature : 0.25,
  }
  if (typeof options.num_predict === 'number') payload.max_tokens = options.num_predict
  if (stream) payload.stream_options = { include_usage: true }
  return payload
}

export async function requestChatCompletions(provider, payload, { signal, timeout = 120000 }) {
  const timeoutSignal = AbortSignal.timeout(timeout)
  const requestSignal = signal ? AbortSignal.any([signal, timeoutSignal]) : timeoutSignal
  return fetch(`${provider.baseUrl}/chat/completions`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${provider.apiKey}` },
    body: JSON.stringify(payload),
    signal: requestSignal,
  })
}

// Normalize an OpenAI chat completion into the Ollama-ish shape the rest of
// the server already reads — message.content, thinking fallback, and the
// *_count/*_duration fields getInferenceMetrics consumes.
export function normalizeChatResult(payload, elapsedNs) {
  const message = payload?.choices?.[0]?.message || {}
  const usage = payload?.usage || {}
  return {
    message: { content: message.content || '', thinking: message.reasoning_content || '' },
    prompt_eval_count: usage.prompt_tokens || 0,
    eval_count: usage.completion_tokens || 0,
    eval_duration: elapsedNs,
    prompt_eval_duration: 0,
    load_duration: 0,
    total_duration: elapsedNs,
  }
}

// Parse one SSE line from an OpenAI stream into the Ollama packet shape the
// stream reader emits: { message: { content }, done, usage? }.
export function parseOpenAiStreamLine(line) {
  const trimmed = line.trim()
  if (!trimmed.startsWith('data:')) return null
  const data = trimmed.slice(5).trim()
  if (data === '[DONE]') return { done: true }
  let packet
  try {
    packet = JSON.parse(data)
  } catch {
    return null
  }
  const delta = packet.choices?.[0]?.delta || {}
  return {
    message: { content: typeof delta.content === 'string' ? delta.content : '' },
    done: Boolean(packet.choices?.[0]?.finish_reason),
    usage: packet.usage || null,
  }
}
