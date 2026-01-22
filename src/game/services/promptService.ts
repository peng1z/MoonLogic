import { Player, GameState, Role } from '../types'
import { chatWithGroq, ChatMessage } from '../../services/groqService'

export const SYSTEM_PROMPTS = {
  GAME_MASTER: `你是一场《月神逻辑》游戏的上帝。请根据夜晚发生的事件和当前游戏状态，提供一个简洁、有氛围的总结。`,

  FEEDBACK: `你是一位专业的《月神逻辑》教练。请分析提供的游戏日志，并对“人类玩家”的表现给出建设性的反馈。重点分析其逻辑、伪装和团队配合水平。指出对局的关键转折点。`,

  GAME_RULES: `
【狼人杀游戏规则】

1. 游戏流程
游戏流程为黑夜→白天→黑夜...→游戏结束。在黑夜中，狼人、女巫和预言家可以睁眼，依次选择玩家并发动技能。白天，所有玩家参与发言和投票，被投票最多的玩家将被放逐出局。

2. 游戏结束条件
- 狼人阵营获胜：杀死所有平民或杀死所有神。
- 好人阵营获胜：放逐所有狼人。

3. 角色技能与玩法

【平民】
- 技能：无特殊技能，夜间闭眼
- 玩法：依靠白天倾听他人发言获取信息，通过逻辑分析协助好人找出狼人。表现得让场上所有玩家相信你是好人，在合适时机可适当扮演神的角色以保护神（高级玩法）。专心寻找狼人，无需去找神。

【狼人】
- 技能：夜间可刺杀玩家
- 玩法：悍跳狼、倒钩狼、阴阳倒钩狼、隐狼等。白天假装平民以混淆好人视线并隐藏身份。当真实身份暴露时，可选择自爆以进入下一个黑夜。

【预言家】
- 技能：夜间可查验其他玩家身份
- 玩法：利用查验信息控场。通常需要在合适时机公开身份，并将验人信息告知其他好人玩家。面对悍跳狼，需要果断回击。

【女巫】
- 技能：拥有一瓶解药（救人）和一瓶毒药（毒杀），两瓶药不能在同一晚使用
- 玩法：前期以平民身份隐藏自己。通常首夜会使用解药救人，使用毒药时需谨慎。当两瓶药用完后，可公开身份引导队伍。
  `
}

const ROLE_STRATEGIES: { [key: string]: string } = {
  Villager: `
【平民策略】
- 你没有特殊技能，但你的投票和发言同样重要
- 仔细倾听每个人的发言，寻找逻辑漏洞
- 不要轻易相信自称神职的人，可能是狼人悍跳
- 在关键时刻，可以假装神职吸引狼人注意，保护真神
- 专注于找狼人，不要浪费时间找神
  `,
  Werewolf: `
【狼人策略】
- 夜晚优先击杀神职（预言家、女巫），其次是发言有逻辑的平民
- 白天要假装好人，可以选择：
  * 悍跳预言家，给假查验信息误导好人
  * 隐藏身份，假装平民，适当附和好人观点
  * 倒钩：适当质疑狼队友，建立好人形象
- 与狼队友配合时要隐蔽，不要在发言中暴露关系
- 当身份暴露时，可选择自爆进入夜晚
  `,
  Seer: `
【预言家策略】
- 每晚查验一名玩家，优先查验发言可疑的人
- 不要过早暴露身份，避免首夜被狼人击杀
- 当掌握关键信息（如查到狼人）时，可选择跳出来公开身份
- 面对悍跳狼时，要果断回击，用查验结果证明自己
- 利用查验信息引导好人投票
  `,
  Witch: `
【女巫策略】
- 解药和毒药不能同一晚使用，需谨慎决策
- 首夜通常使用解药救人（除非确定被杀的是狼人）
- 毒药要留给关键时刻，毒掉确认的狼人
- 前期隐藏身份，以平民身份发言
- 两瓶药用完后，可公开身份引导队伍
- 不要轻易暴露自己知道谁被杀，避免被狼人针对
  `
}

function buildPlayerContext(player: Player, state: GameState): string {
  // 0. Game Rules Foundation
  let context = SYSTEM_PROMPTS.GAME_RULES

  context += `\n${ROLE_STRATEGIES[player.role]}\n`

  // 1. Identity & Personality
  context += `
    【你的角色设定】
    角色名：${player.name}
    身份：${player.role}
    性格特征：${player.persona}
    
    【核心目标】
    ${player.role === 'Werewolf' ? '隐藏身份，在白天误导好人，在夜晚准确击杀关键角色，存活到最后。' : '通过逻辑推理找出所有狼人，保护平民，将狼人公之于众。'}
  `

  // 2. Secret Knowledge (Role specific)
  if (player.role === 'Werewolf') {
    const teammates = state.players.filter(p => p.role === 'Werewolf' && p.id !== player.id)
    context += `
    【秘密信息 - 狼人同伴】
    你的狼人队友是：${teammates.map(p => p.name).join(', ') || '无（你是唯一的狼）'}。
    请在白天发言时假装不认识他们，但在需要时暗中配合。
    `
  } else if (player.role === 'Seer') {
    // Identify known roles from memory/logs
    const known = state.logs
      .filter(l => l.actorId === player.id && l.phase === 'Night_Seer' && l.detail)
      .map(l => l.detail)
      .join('; ')
    context += `
     【秘密信息 - 预言家视野】
     你之前的查验结果：${known || '暂无'}。
     请根据这些信息引导好人，但不要过早暴露自己，以免被杀。
     `
  } else if (player.role === 'Witch') {
    context += `
    【秘密信息 - 女巫药水】
    你拥有一瓶解药（${state.witchPotions.healUsed ? '已使用' : '未使用'}）和一瓶毒药（${state.witchPotions.poisonUsed ? '已使用' : '未使用'}）。
    ${state.phase === 'Night_Witch' ? `昨晚被杀害的是：${state.nightActions.killedId ? state.players.find(p => p.id === state.nightActions.killedId)?.name : '没有人'}。` : ''}
    请根据药水剩余情况和夜晚伤亡做出明智决定。
    `
  }

  // 3. Current Situation
  const alivePlayers = state.players.filter(p => p.alive).map(p => p.name).join(', ')
  const recentLogs = state.logs
    .filter(l => l.isPublic || l.actorId === player.id || (player.role === 'Werewolf' && l.phase.includes('Werewolf')))
    .slice(-8)
    .map(l => `[${l.phase}] ${l.event} ${l.detail || ''}`)
    .join('\n    ')

  context += `
    【当前局势】
    - 天数：第 ${state.turn} 天
    - 阶段：${state.phase}
    ${(state.phase === 'Day_Tie_Discussion' || state.phase === 'Day_Tie_Voting') ? `- 【重要】平票对决候选人：${state.tieCandidates.map(id => state.players.find(p => p.id === id)?.name).join(', ')}` : ''}
    - 存活玩家：${alivePlayers}
    - 近期关键事件：
    ${recentLogs}
  `

  // 4. Discussion Logic (Conversation History)
  if (state.phase === 'Day_Discussion' || state.phase === 'Day_Tie_Discussion' || state.phase === 'Night_Werewolf_Discussion') {
    const speakers = state.players.filter(p => p.lastSpeech && p.id !== player.id).map(p => `${p.name}: "${p.lastSpeech}"`).join('\n    ')
    context += `
    【讨论现场】
    其他人的发言：
    ${speakers || '(此时无人发言)'}
    
    请根据上述发言进行回应。${state.phase === 'Day_Tie_Discussion' ? '你现在处于平票对决阶段，如果你是候选人，请尽力拉票或自证；如果你不是，请分析局势。' : ''}
    如果你是预言家，可以适时抛出查验信息。如果你是狼人，可以抓住逻辑漏洞进行攻击。
     `
  }

  return context
}

export async function getAIDecision(player: Player, state: GameState) {
  const systemPrompt = buildPlayerContext(player, state)

  // Build list of valid targets based on phase
  const alivePlayers = state.players.filter(p => p.alive && p.id !== player.id)
  const validTargets = alivePlayers.map(p => `${p.name} (ID: ${p.id})`).join(', ')

  let phaseSpecificInstruction = ''
  if (state.phase === 'Day_Voting' || state.phase === 'Day_Tie_Voting') {
    phaseSpecificInstruction = `
    【投票阶段特别提醒】
    - 你只能投票给存活的玩家！
    - 当前存活且可投票的玩家：${validTargets}
    - 请从上述列表中选择一个玩家的ID作为targetId
    - 死亡玩家不能被投票！
    `
  } else if (state.phase.startsWith('Night_')) {
    phaseSpecificInstruction = `
    【夜晚行动特别提醒】
    - 你只能对存活的玩家使用技能！
    - 当前存活的玩家：${validTargets}
    - 请从上述列表中选择一个玩家的ID作为targetId
    `
  }

  const instruction = `
    作为一个真实的狼人杀玩家，请根据你的身份和当前局势做出决定。
    ${phaseSpecificInstruction}
    
    指令：
    1. 生成一段简短的【内心独白】（inner_thoughts），分析局势，制定策略。
    2. 决定你的行动（decision）。
       - 如果是发言阶段，action通常是 "speak" 或 "skip"。
       - 如果是夜晚行动，action对应你的技能（kill, investigate, poison, etc）。
       - **重要**：targetId 必须是存活玩家的ID，不能选择已死亡的玩家！
    3. 如果是发言阶段，生成一段【发言】（speech）。风格要符合你的性格（${player.persona}）。
       - 此时请直接以第一人称说话，不要带任何前缀。
       - 如果你不想多说，可以简短附和。
    
    请严格返回 JSON 格式：
    {
      "innerThoughts": "...",
      "decision": { "targetId": "...", "action": "..." },
      "speech": "..."
    }
  `

  const messages: ChatMessage[] = [
    { role: 'system', content: systemPrompt },
    { role: 'user', content: instruction }
  ]

  return await chatWithGroq(messages, { temperature: 0.8 })
}

export async function getGameSummary(state: GameState) {
  const messages: ChatMessage[] = [
    { role: 'system', content: SYSTEM_PROMPTS.GAME_MASTER },
    { role: 'user', content: `Summarize the events from turn ${state.turn}, phase ${state.phase}. Game logs: ${JSON.stringify(state.logs.slice(-5))}` }
  ]

  return await chatWithGroq(messages)
}
