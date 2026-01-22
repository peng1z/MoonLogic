export type Role = 'Werewolf' | 'Villager' | 'Seer' | 'Doctor' | 'Witch' | 'Hunter'

export type Phase =
  | 'RoleAssigning'
  | 'Night_Werewolf_Discussion'
  | 'Night_Werewolf'
  | 'Night_Seer'
  | 'Night_Witch'
  | 'Day_Report'
  | 'Day_Discussion'
  | 'Day_Voting'
  | 'Day_Tie_Discussion'
  | 'Day_Tie_Voting'
  | 'Finished'

export type Persona = 'calm' | 'witty' | 'humorous' | 'leader' | 'skeptic' | 'quiet'

export interface Player {
  id: string
  name: string
  role: Role
  alive: boolean
  isHuman: boolean
  persona: Persona
  innerThoughts?: string
  lastSpeech?: string
  avatarUrl?: string
  memory?: string // Contextual memory of past events/identities
}

export interface GameLog {
  turn: number
  phase: Phase
  event: string
  actorId?: string
  targetId?: string
  isPublic: boolean
  detail?: string
}

export interface ChatMessage {
  id: string
  turn: number
  phase: Phase
  speakerId: string
  text: string
  isHuman: boolean
  timestamp: number
}

export interface GameState {
  id: string
  turn: number
  totalPlayers: number
  phase: Phase
  players: Player[]
  nightActions: {
    killedId?: string
    protectedId?: string
    checkedId?: string
    checkedRole?: Role
    witchPoisonId?: string
    witchSaveId?: string
  }
  dayVotes: Record<string, string>
  tieCandidates: string[] // IDs of players in a tie
  witchPotions: {
    healUsed: boolean
    poisonUsed: boolean
  }
  logs: GameLog[]
  winner?: 'Villagers' | 'Werewolves'
  speakingId?: string       // Current player speaking
  discussionOrder?: string[] // Order of player IDs for discussion
  chatHistory: ChatMessage[]
}
