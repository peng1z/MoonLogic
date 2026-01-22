import { GameState, Player } from './types'
import { getAIDecision } from './services/promptService'

export async function aiDecideAction(ai: Player, state: GameState): Promise<{
  innerThoughts: string;
  decision: { targetId: string; action: string };
  speech?: string
}> {
  try {
    const result = await getAIDecision(ai, state)

    // Fallback if AI fails to return valid JSON
    if (!result || !result.decision) {
      console.warn(`AI ${ai.id} failed to make a structured decision, falling back to random.`)
      const targets = state.players.filter(p => p.alive && p.id !== ai.id)
      const target = targets[Math.floor(Math.random() * targets.length)]
      return {
        innerThoughts: "I'm confused, but I'll pick someone at random.",
        decision: { targetId: target.id, action: ai.role === 'Werewolf' ? 'kill' : 'vote' },
        speech: "我还没想好，先静观其变吧。"
      }
    }

    return result
  } catch (e) {
    console.error(`Error getting AI decision for ${ai.id}:`, e)
    // Absolute fallback
    const targets = state.players.filter(p => p.alive && p.id !== ai.id)
    const target = targets[Math.floor(Math.random() * targets.length)]
    return {
      innerThoughts: "System error, choosing random target.",
      decision: { targetId: target?.id || '', action: 'wait' },
      speech: "（思考中...）我刚才走神了，不好意思。"
    }
  }
}
