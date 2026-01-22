import { GameState, Player, Phase, Role, Persona, GameLog } from './types'

// Helpers
function shuffle<T>(arr: T[]): T[] {
  const a = arr.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
      ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

const PERSONAS: Persona[] = ['calm', 'witty', 'humorous', 'leader', 'skeptic', 'quiet']
const AI_NAMES = [
  '子涵', '嘉豪', '雨辰', '梓轩', '浩然',
  '诗涵', '俊杰', '雨桐', '博文', '思源',
  '晓明', '雅静', '建国', '秀兰', '志强'
]

const getAvatar = (id: string) => `https://api.dicebear.com/7.x/avataaars/svg?seed=${id}`

function generateRoles(total: number): Role[] {
  const wolves = Math.max(1, Math.floor(total / 3))
  const seer = total >= 5 ? 1 : 0
  const witch = total >= 6 ? 1 : 0
  const hunter = total >= 7 ? 1 : 0
  const villagers = total - wolves - seer - witch - hunter

  const roles: Role[] = []
  for (let i = 0; i < wolves; i++) roles.push('Werewolf')
  for (let i = 0; i < seer; i++) roles.push('Seer')
  for (let i = 0; i < witch; i++) roles.push('Witch')
  for (let i = 0; i < hunter; i++) roles.push('Hunter')
  for (let i = 0; i < villagers; i++) roles.push('Villager')

  return shuffle(roles)
}

export function createGame(totalPlayers: number, humanName: string, humanAvatarUrl?: string): GameState {
  const rolesAssigned = generateRoles(totalPlayers)
  const humanIndex = Math.floor(Math.random() * totalPlayers)
  const shuffledNames = shuffle(AI_NAMES)

  const players: Player[] = rolesAssigned.map((role, i) => {
    const id = `p-${i}`
    return {
      id,
      name: i === humanIndex ? humanName : shuffledNames[i % shuffledNames.length],
      role: role,
      alive: true,
      isHuman: i === humanIndex,
      persona: PERSONAS[i % PERSONAS.length],
      avatarUrl: (i === humanIndex && humanAvatarUrl) ? humanAvatarUrl : getAvatar(id)
    }
  })

  return {
    id: `g-${Date.now()}`,
    turn: 1,
    totalPlayers,
    phase: 'Night_Werewolf',
    players,
    nightActions: {},
    dayVotes: {},
    tieCandidates: [],
    witchPotions: { healUsed: false, poisonUsed: false },
    logs: [{
      turn: 0,
      phase: 'RoleAssigning',
      event: '游戏开始',
      isPublic: true
    }],
    chatHistory: []
  }
}

export function checkVictory(state: GameState): 'Villagers' | 'Werewolves' | null {
  const alivePlayers = state.players.filter(p => p.alive)
  const wolves = alivePlayers.filter(p => p.role === 'Werewolf')
  const others = alivePlayers.filter(p => p.role !== 'Werewolf')

  if (wolves.length === 0) return 'Villagers'
  if (wolves.length >= others.length) return 'Werewolves'
  return null
}

export function determineDiscussionOrder(state: GameState): string[] {
  const lastVictims = state.logs
    .filter(l => l.turn === state.turn && l.phase === 'Day_Report' && (l.event.includes('bloody') || l.event.includes('流血')))
    .map(l => l.detail?.match(/p-\d+/g) || [])
    .flat()

  let startIndex = 0
  if (lastVictims.length > 0) {
    const firstVictimId = lastVictims[0]
    const victimIndex = state.players.findIndex(p => p.id === firstVictimId)
    startIndex = (victimIndex + 1) % state.players.length
  } else {
    startIndex = Math.floor(Math.random() * state.players.length)
  }

  const order: string[] = []
  for (let i = 0; i < state.players.length; i++) {
    const idx = (startIndex + i) % state.players.length
    const p = state.players[idx]
    if (p.alive) order.push(p.id)
  }
  return order
}

export function processVotes(state: GameState): GameState {
  const voteCounts: Record<string, number> = {}
  Object.values(state.dayVotes).forEach(v => {
    if (v && v !== 'skip') voteCounts[v] = (voteCounts[v] || 0) + 1
  })

  let dieId: string | undefined
  let maxVotes = 0
  const tied: string[] = []

  for (const [id, count] of Object.entries(voteCounts)) {
    if (count > maxVotes) {
      maxVotes = count
      dieId = id
      tied.length = 0
    } else if (count === maxVotes) {
      tied.push(id)
    }
  }

  // Determine if this was a tie-break vote
  const isTieBreak = state.phase === 'Day_Tie_Voting'
  const newState = { ...state, dayVotes: {} }

  if (tied.length > 0 && !isTieBreak) {
    // Initial tie: transition to Tie Discussion
    const candidates = [dieId!, ...tied]
    newState.tieCandidates = candidates
    newState.phase = 'Day_Tie_Discussion'
    newState.logs.push({
      turn: state.turn,
      phase: 'Day_Voting',
      event: `投票结果持平：${candidates.map(id => state.players.find(p => p.id === id)?.name || id).join(', ')} 进入平票讨论。`,
      isPublic: true
    })

    // CRITICAL FIX: Initialize discussion order and speaker for the tie phase
    newState.discussionOrder = candidates
    newState.speakingId = candidates[0]

    return newState
  }

  if (dieId && tied.length === 0) {
    // Clear majority
    newState.players = newState.players.map(p => p.id === dieId ? { ...p, alive: false } : p)
    newState.logs.push({
      turn: state.turn,
      phase: 'Day_Voting',
      event: `${state.players.find(p => p.id === dieId)?.name || dieId} 被投票处决了。`,
      isPublic: true
    })
    newState.tieCandidates = [] // Reset
  } else {
    // Tie in tie-break OR no votes
    newState.logs.push({
      turn: state.turn,
      phase: 'Day_Voting',
      event: isTieBreak ? '平票讨论后依然持平，无人出局。' : '没有人被投票。',
      isPublic: true
    })
    newState.tieCandidates = [] // Reset
  }

  const winner = checkVictory(newState)
  return {
    ...newState,
    winner: winner || undefined,
    phase: winner ? 'Finished' : 'Night_Werewolf_Discussion',
    turn: winner ? state.turn : state.turn + 1
  }
}

export function nextPhase(state: GameState): GameState {
  const phaseOrder: Phase[] = [
    'Night_Werewolf_Discussion',
    'Night_Werewolf',
    'Night_Seer',
    'Night_Witch',
    'Day_Report',
    'Day_Discussion',
    'Day_Voting',
    'Day_Tie_Discussion',
    'Day_Tie_Voting'
  ]

  const currentIndex = phaseOrder.indexOf(state.phase)
  let nextIdx = (currentIndex + 1) % phaseOrder.length
  let upcomingPhase = phaseOrder[nextIdx]
  let upcomingTurn = state.turn

  if (state.phase === 'Day_Voting' || state.phase === 'Day_Tie_Voting') {
    return processVotes(state)
  }


  // Skip phases if roles are dead or not needed
  if (upcomingPhase === 'Night_Werewolf_Discussion') {
    const aliveWerewolves = state.players.filter(p => p.role === 'Werewolf' && p.alive)
    // Skip discussion if only one werewolf (no one to discuss with)
    if (aliveWerewolves.length <= 1) {
      return nextPhase({ ...state, phase: 'Night_Werewolf_Discussion' })
    }
  }
  if (upcomingPhase === 'Night_Seer' && !state.players.find(p => p.role === 'Seer' && p.alive)) {
    return nextPhase({ ...state, phase: 'Night_Seer' })
  }
  if (upcomingPhase === 'Night_Witch' && !state.players.find(p => p.role === 'Witch' && p.alive)) {
    return nextPhase({ ...state, phase: 'Night_Witch' })
  }

  const newState: GameState = {
    ...state,
    phase: upcomingPhase,
    turn: upcomingTurn,
    speakingId: undefined,
    discussionOrder: undefined,
    players: state.players.map(p => ({ ...p, lastSpeech: undefined }))
  }

  if (upcomingPhase === 'Day_Report') {
    return processNight(newState)
  }

  if (upcomingPhase === 'Day_Discussion') {
    const order = determineDiscussionOrder(newState)
    return { ...newState, discussionOrder: order, speakingId: order[0] }
  }

  if (upcomingPhase === 'Day_Tie_Discussion' && newState.tieCandidates.length > 0) {
    return { ...newState, discussionOrder: newState.tieCandidates, speakingId: newState.tieCandidates[0] }
  }

  return newState
}

function processNight(state: GameState): GameState {
  const { nightActions, players, witchPotions } = state
  let killedId = nightActions.killedId
  let updatedPotions = { ...witchPotions }

  // Witch logic
  if (nightActions.witchSaveId && nightActions.witchSaveId === killedId && !witchPotions.healUsed) {
    killedId = undefined
    updatedPotions.healUsed = true
  }
  if (nightActions.witchPoisonId && !witchPotions.poisonUsed) {
    const poisonTarget = players.find(p => p.id === nightActions.witchPoisonId)
    if (poisonTarget) {
      poisonTarget.alive = false
      updatedPotions.poisonUsed = true
    }
  }

  if (killedId) {
    const victim = players.find(p => p.id === killedId)
    if (victim) victim.alive = false
  }

  const logs = [...state.logs]
  const victims = [killedId, nightActions.witchPoisonId]
    .filter(id => id && id !== 'skip')
    .map(id => players.find(p => p.id === id))
    .filter(p => p) as Player[]

  if (victims.length > 0) {
    logs.push({
      turn: state.turn,
      phase: 'Day_Report',
      event: '昨晚是个流血之夜...',
      detail: `受害者: ${victims.map(p => p.name).join(', ')}`,
      isPublic: true
    })
  } else {
    logs.push({
      turn: state.turn,
      phase: 'Day_Report',
      event: '昨晚是个平安夜。',
      isPublic: true
    })
  }

  const newState = {
    ...state,
    players: [...players],
    logs,
    nightActions: {}, // Reset for next night
    witchPotions: updatedPotions
  }

  const winner = checkVictory(newState)
  return {
    ...newState,
    winner: winner || undefined,
    phase: winner ? 'Finished' : 'Day_Report'
  }
}
