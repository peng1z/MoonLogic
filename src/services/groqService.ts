export interface ChatMessage {
    role: 'system' | 'user' | 'assistant'
    content: string
}

// Prioritized list of models - will try in order until one succeeds
const MODEL_FALLBACK_LIST = [
    'llama-3.1-8b-instant',
    'llama-3.3-70b-versatile',
    'moonshotai/kimi-k2-instruct',
    'moonshotai/kimi-k2-instruct-0905',
    'meta-llama/llama-4-scout-17b-16e-instruct',
    'meta-llama/llama-4-maverick-17b-128e-instruct',
    'qwen/qwen3-32b',
    'openai/gpt-oss-120b',
    'openai/gpt-oss-20b',
]

export async function chatWithGroq(
    messages: ChatMessage[],
    options: { model?: string; temperature?: number; maxTokens?: number } = {}
): Promise<any> {
    const { temperature = 0.7, maxTokens = 500 } = options

    // If a specific model is requested, try it first, then fall back to the list
    const modelsToTry = options.model
        ? [options.model, ...MODEL_FALLBACK_LIST.filter(m => m !== options.model)]
        : MODEL_FALLBACK_LIST

    // @ts-ignore
    const baseUrl = import.meta.env.MODE === 'production'
        ? 'https://your-proxy-domain.com'
        : 'http://localhost:4000'

    let lastError: any = null

    // Try each model in sequence
    for (let i = 0; i < modelsToTry.length; i++) {
        const model = modelsToTry[i]

        try {
            const res = await fetch(`${baseUrl}/api/groq/chat`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    messages,
                    model,
                    temperature,
                    max_tokens: maxTokens
                })
            })

            if (res.ok) {
                const data = await res.json()
                const content = data.choices[0].message.content

                // Log successful model if it wasn't the first choice
                if (i > 0) {
                    console.log(`✓ Fallback successful with model: ${model}`)
                }

                try {
                    return JSON.parse(content)
                } catch (e) {
                    return content
                }
            }

            // If not ok, try next model
            const errorData = await res.json().catch(() => ({ error: 'Unknown error' }))
            lastError = errorData

            if (i < modelsToTry.length - 1) {
                console.warn(`Model ${model} failed, trying next model...`)
            }
        } catch (e) {
            lastError = e
            if (i < modelsToTry.length - 1) {
                console.warn(`Model ${model} error, trying next model...`, e)
            }
        }
    }

    // All models failed
    console.error('All Groq models failed:', lastError)
    throw new Error('All available models failed to respond')
}
