import React from 'react'
import { Persona } from '../game/types'

interface Props {
  persona: Persona
  alive: boolean
  avatarUrl?: string
}

const AIAvatar: React.FC<Props> = ({ persona, alive, avatarUrl }) => {
  return (
    <div className={`ai-avatar ${alive ? 'alive' : 'dead'}`}>
      {avatarUrl ? (
        <img src={avatarUrl} alt="avatar" className="avatar-img" />
      ) : (
        <span className="persona-placeholder">👤</span>
      )}
    </div>
  )
}

export default AIAvatar
