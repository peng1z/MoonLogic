// Groq 后端代理的简单封装，前端通过此服务请求代理端点
export async function promptGroq(prompt: string, tone: string = 'calm', maxTokens: number = 120): Promise<string> {
  try {
    const res = await fetch('/api/groq/prompt', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt, tone, maxTokens })
    })
    if (!res.ok) {
      console.warn('Groq proxy failed', res.status)
      return ''
    }
    const data = await res.json()
    return data.text ?? ''
  } catch (e) {
    console.error('Groq proxy error', e)
    return ''
  }
}
