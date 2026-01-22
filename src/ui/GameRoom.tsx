import React, { useEffect, useState, useCallback, useRef, useMemo } from 'react'
import { GameState, Player, Phase, ChatMessage } from '../game/types'
import { createGame, nextPhase } from '../game/engine'
import { aiDecideAction } from '../game/ai'
import DayPanel from './DayPanel'
import AIAvatar from './AIAvatar'

interface Props {
  totalPlayers: number
  userAvatar: string
  userName: string
  onBack: () => void
}

const GameRoom: React.FC<Props> = ({ totalPlayers, userAvatar, userName, onBack }) => {
  const [game, setGame] = useState<GameState | null>(null)
  const [isProcessing, setIsProcessing] = useState(false)
  const [feedback, setFeedback] = useState<string | null>(null)
  const [votingSummary, setVotingSummary] = useState<{ [key: string]: string[] } | null>(null) // targetId -> voterIds[]
  const [hoveredTargetId, setHoveredTargetId] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<'logs' | 'chat'>('logs')
  const [isSidebarExpanded, setIsSidebarExpanded] = useState(true)
  const humanId = useRef<string>('')

  // Init game
  useEffect(() => {
    const g = createGame(totalPlayers, userName || '你', userAvatar)
    const human = g.players.find(p => p.isHuman)
    if (human) humanId.current = human.id
    setGame(g)
    setGame(g)
  }, [totalPlayers, userAvatar])

  // Static feedback when game ends
  useEffect(() => {
    if (game?.winner && !feedback) {
      setFeedback('游戏结束！感谢参与，期待下次对局！')
    }
  }, [game?.winner, feedback])

  // Dynamic Layout Logic
  const layout = useMemo(() => {
    if (!game) return { mode: 'circle', positions: [] }

    const count = game.players.length
    const mode = count > 10 ? 'oval' : 'circle'
    const positions: { top: string; left: string; bubbleClass: string }[] = []

    // Circle params
    const radius = 42 // percentage
    const centerX = 50
    const centerY = 50

    // Oval params
    const radiusX = 46
    const radiusY = 32

    for (let i = 0; i < count; i++) {
      let angle = (i * (360 / count)) - 90 // Start from top (-90deg)
      const rad = (angle * Math.PI) / 180

      let top, left

      if (mode === 'circle') {
        left = centerX + Math.cos(rad) * radius
        top = centerY + Math.sin(rad) * radius
      } else {
        left = centerX + Math.cos(rad) * radiusX
        top = centerY + Math.sin(rad) * radiusY
      }

      // Determine bubble direction based on position
      let bubbleClass = 'bubble-pos-bottom' // default (player is at top)
      if (top > 60) bubbleClass = 'bubble-pos-top' // player is at bottom
      else if (left < 15) bubbleClass = 'bubble-pos-right' // player is left
      else if (left > 85) bubbleClass = 'bubble-pos-left' // player is right
      else if (top < 40) bubbleClass = 'bubble-pos-bottom' // player is top

      positions.push({
        top: `${top}%`,
        left: `${left}%`,
        bubbleClass
      })
    }

    return { mode, positions }
  }, [game?.players.length])

  // Handle AI Actions & Phase Transitions
  const advanceGame = useCallback(async (state: GameState) => {
    if (state.phase === 'Finished' || isProcessing) return
    setIsProcessing(true)

    let currentState = { ...state }
    const me = currentState.players.find(p => p.isHuman)

    // 0. Process Night Werewolf Discussion
    if (currentState.phase === 'Night_Werewolf_Discussion') {
      const me = currentState.players.find(p => p.isHuman)
      const otherWerewolves = currentState.players.filter(p => p.role === 'Werewolf' && p.alive && !p.isHuman)

      if (!me || me.role !== 'Werewolf' || !me.alive || otherWerewolves.length === 0) {
        // Skip or move forward if human can't participate or is alone
        await new Promise(r => setTimeout(r, 2000))
        setGame(nextPhase(currentState))
      }
      // If human IS a werewolf and not alone, we wait in DayPanel
      setIsProcessing(false)
      return
    }

    // 1. Process Night Actions (if AI)
    if (currentState.phase.startsWith('Night_')) {
      const activeRole = currentState.phase.split('_')[1]
      const playerWithRole = currentState.players.find(p => p.role === activeRole && p.alive)

      if (!playerWithRole) {
        // Skip phase if role dead (engine usually handles this, but safety check)
        setGame(nextPhase(currentState))
        setIsProcessing(false)
        return
      }

      if (!playerWithRole.isHuman) {
        // AI Turn
        await new Promise(r => setTimeout(r, 1500))
        const result = await aiDecideAction(playerWithRole, currentState)

        // Apply AI decision to state
        if (activeRole === 'Werewolf') {
          // Robustness: If AI returns empty/skip/wait but they are Werewolf, force a kill
          // unless it's strictly a 'pass' strategy (which wolves shouldn't do usually)
          let target = result.decision.targetId
          if ((!target || target === 'skip' || target === 'wait') && activeRole === 'Werewolf') {
            const validTargets = currentState.players.filter(p => !p.isHuman && p.alive && p.role !== 'Werewolf')
            if (validTargets.length > 0) {
              target = validTargets[Math.floor(Math.random() * validTargets.length)].id
              console.warn('AI Werewolf failed to pick target, forced random kill:', target)
            }
          }
          currentState.nightActions.killedId = target
        }
        if (activeRole === 'Seer') {
          currentState.nightActions.checkedId = result.decision.targetId
          currentState.nightActions.checkedRole = currentState.players.find(p => p.id === result.decision.targetId)?.role
        }
        if (activeRole === 'Witch') {
          // Witch logic simplified for now
          if (result.decision.action === 'save') currentState.nightActions.witchSaveId = currentState.nightActions.killedId
          if (result.decision.action === 'poison') currentState.nightActions.witchPoisonId = result.decision.targetId
        }

        const pIdx = currentState.players.findIndex(p => p.id === playerWithRole.id)
        currentState.players[pIdx].innerThoughts = result.innerThoughts

        setGame(nextPhase(currentState))
      }
      setIsProcessing(false)
      return
    }

    // 2. Process Day Report (Auto-transition)
    if (currentState.phase === 'Day_Report') {
      await new Promise(r => setTimeout(r, 3000))
      setGame(nextPhase(currentState))
      setIsProcessing(false)
      return
    }

    // 3. Process Discussion (Speaking Order)
    if (currentState.phase === 'Day_Discussion') {
      const currentSpeakerId = currentState.speakingId
      const speaker = currentState.players.find(p => p.id === currentSpeakerId)

      if (speaker && !speaker.isHuman) {
        await new Promise(r => setTimeout(r, 2000))
        const result = await aiDecideAction(speaker, currentState)

        // Record AI speech to chat history
        const newChatMessage: ChatMessage = {
          id: `${currentState.turn}-${currentState.phase}-${speaker.id}`,
          turn: currentState.turn,
          phase: currentState.phase,
          speakerId: speaker.id,
          text: result.speech || '',
          isHuman: false,
          timestamp: Date.now()
        }

        // Update state to show AI speech and record to history
        setGame(prev => {
          if (!prev) return prev
          const newPlayers = prev.players.map(p =>
            p.id === speaker.id ? { ...p, lastSpeech: result.speech, innerThoughts: result.innerThoughts } : p
          )
          const newHistory = [...(prev.chatHistory || []), newChatMessage]
          return { ...prev, players: newPlayers, chatHistory: newHistory }
        })

        // Wait for user to read the speech
        await new Promise(r => setTimeout(r, 6000))

        const order = currentState.discussionOrder || []
        const currentIndex = order.indexOf(speaker.id)

        // Prepare state for next step
        const finalPlayers = currentState.players.map(p =>
          p.id === speaker.id ? { ...p, lastSpeech: result.speech, innerThoughts: result.innerThoughts } : p
        )
        const updatedHistory = [...(currentState.chatHistory || []), newChatMessage]

        if (currentIndex < order.length - 1) {
          // Next speaker
          setGame({ ...currentState, players: finalPlayers, chatHistory: updatedHistory, speakingId: order[currentIndex + 1] })
        } else {
          // Discussion finished
          setGame(nextPhase({ ...currentState, players: finalPlayers, chatHistory: updatedHistory }))
        }
      }
      setIsProcessing(false)
      return
    }

    // 4. Process Voting (AI only or human dead)
    if (currentState.phase === 'Day_Voting' || currentState.phase === 'Day_Tie_Voting') {
      const me = currentState.players.find(p => p.isHuman)
      if (!me || !me.alive) {
        await new Promise(r => setTimeout(r, 2000))
        for (const p of currentState.players.filter(p => !p.isHuman && p.alive)) {
          const res = await aiDecideAction(p, currentState)
          currentState.dayVotes[p.id] = res.decision.targetId
        }

        const summary: { [key: string]: string[] } = {}
        Object.entries(currentState.dayVotes).forEach(([voterId, targetId]) => {
          if (!summary[targetId]) summary[targetId] = []
          summary[targetId].push(voterId)
        })
        setVotingSummary(summary)
        await new Promise(r => setTimeout(r, 6000))
        setVotingSummary(null)

        const finalState = nextPhase(currentState)
        setGame(finalState)
      }
      setIsProcessing(false)
      return
    }

    // 5. Process Tie-break Discussion (AI speaking)
    if (currentState.phase === 'Day_Tie_Discussion') {
      const currentSpeakerId = currentState.speakingId
      const speaker = currentState.players.find(p => p.id === currentSpeakerId)

      if (speaker && !speaker.isHuman) {
        await new Promise(r => setTimeout(r, 2000))
        const result = await aiDecideAction(speaker, currentState)

        // Record AI speech to chat history
        const newChatMessage: ChatMessage = {
          id: `${currentState.turn}-${currentState.phase}-${speaker.id}`,
          turn: currentState.turn,
          phase: currentState.phase,
          speakerId: speaker.id,
          text: result.speech || '',
          isHuman: false,
          timestamp: Date.now()
        }

        setGame(prev => {
          if (!prev) return prev
          const newPlayers = prev.players.map(p =>
            p.id === speaker.id ? { ...p, lastSpeech: result.speech, innerThoughts: result.innerThoughts } : p
          )
          const newHistory = [...(prev.chatHistory || []), newChatMessage]
          return { ...prev, players: newPlayers, chatHistory: newHistory }
        })

        await new Promise(r => setTimeout(r, 5000))

        const order = currentState.discussionOrder || []
        const currentIndex = order.indexOf(speaker.id)
        const updatedHistory = [...(currentState.chatHistory || []), newChatMessage]

        if (currentIndex < order.length - 1) {
          setGame({ ...currentState, chatHistory: updatedHistory, speakingId: order[currentIndex + 1] })
        } else {
          setGame(nextPhase({ ...currentState, chatHistory: updatedHistory }))
        }
      }
      setIsProcessing(false)
      return
    }

  }, [isProcessing])

  // Auto-trigger Effect
  useEffect(() => {
    if (game && !isProcessing && game.phase !== 'Finished') {
      const me = game.players.find(p => p.isHuman)

      // Check if it's human's turn to act
      const isHumanTurn = !!me && (
        (game.phase === 'Night_Werewolf' && me.role === 'Werewolf' && me.alive) ||
        (game.phase === 'Night_Seer' && me.role === 'Seer' && me.alive) ||
        (game.phase === 'Night_Witch' && me.role === 'Witch' && me.alive) ||
        (game.phase === 'Night_Werewolf_Discussion' && me.role === 'Werewolf' && me.alive) ||
        (game.phase === 'Day_Discussion' && game.speakingId === me.id && me.alive) ||
        (game.phase === 'Day_Tie_Discussion' && game.speakingId === me.id && me.alive) ||
        (game.phase === 'Day_Voting' && me.alive) ||
        (game.phase === 'Day_Tie_Voting' && me.alive)
      )

      if (!isHumanTurn) {
        advanceGame(game)
      }
    }
  }, [game, isProcessing, advanceGame])

  // Human Handlers
  const handleHumanAction = async (action: string, targetId: string) => {
    if (!game) return
    let currentState = { ...game }

    if (game.phase.startsWith('Night_')) {
      if (action === 'confirm_kill') {
        setGame(nextPhase(currentState))
        return
      }
      if (action === 'finish_seer') {
        // Seer finished viewing result, advance to next phase
        setGame(nextPhase(currentState))
        return
      }

      if (game.phase === 'Night_Werewolf') currentState.nightActions.killedId = targetId
      if (game.phase === 'Night_Seer') {
        if (action === 'investigate') {
          // Just record the check, don't advance phase yet
          currentState.nightActions.checkedId = targetId
          currentState.nightActions.checkedRole = currentState.players.find(p => p.id === targetId)?.role
          setGame(currentState)
          return
        }
      }
      if (game.phase === 'Night_Witch') {
        if (action === 'witch_save') currentState.nightActions.witchSaveId = targetId
        if (action === 'witch_poison') currentState.nightActions.witchPoisonId = targetId
        // witch_pass does nothing to nightActions
      }
      setGame(nextPhase(currentState))
    } else if (game.phase === 'Day_Voting' || game.phase === 'Day_Tie_Voting') {
      setIsProcessing(true)
      for (const p of game.players.filter(p => !p.isHuman && p.alive)) {
        const res = await aiDecideAction(p, game)
        currentState.dayVotes[p.id] = res.decision.targetId
      }
      currentState.dayVotes[humanId.current] = targetId

      // Calculate Summary
      const summary: { [key: string]: string[] } = {}
      Object.entries(currentState.dayVotes).forEach(([voterId, tId]) => {
        if (!summary[tId]) summary[tId] = []
        summary[tId].push(voterId)
      })
      setVotingSummary(summary)

      // Wait for user to see results
      await new Promise(r => setTimeout(r, 6000))
      setVotingSummary(null)

      setGame(nextPhase(currentState))
      setIsProcessing(false)
    }
  }

  const handleHumanSpeech = async (text: string) => {
    if (!game) return
    setIsProcessing(true)
    const order = game.discussionOrder || []
    const currentIndex = order.indexOf(humanId.current)

    const updatedPlayers = game.players.map(p => p.id === humanId.current ? { ...p, lastSpeech: text } : p)
    const newHistory = [...(game.chatHistory || []), {
      id: `msg-${Date.now()}`,
      turn: game.turn,
      phase: game.phase,
      speakerId: humanId.current,
      text: text,
      isHuman: true,
      timestamp: Date.now()
    }]

    setGame({ ...game, players: updatedPlayers, chatHistory: newHistory })
    await new Promise(r => setTimeout(r, 3000))

    if (game.phase === 'Night_Werewolf_Discussion') {
      // Trigger AI Werewolf response
      const otherWerewolves = game.players.filter(p => p.role === 'Werewolf' && p.alive && !p.isHuman)
      if (otherWerewolves.length > 0) {
        const responder = otherWerewolves[Math.floor(Math.random() * otherWerewolves.length)]
        const result = await aiDecideAction(responder, { ...game, players: updatedPlayers })
        setGame(prev => {
          if (!prev) return prev
          const finalPlayers = prev.players.map(p =>
            p.id === responder.id ? { ...p, lastSpeech: result.speech, innerThoughts: result.innerThoughts } :
              p.id === humanId.current ? { ...p, lastSpeech: text } : p
          )

          const newHistory = [...(prev.chatHistory || []), {
            id: `msg-ai-${Date.now()}`,
            turn: prev.turn,
            phase: prev.phase,
            speakerId: responder.id,
            text: result.speech || '',
            isHuman: false,
            timestamp: Date.now()
          }]

          return { ...prev, players: finalPlayers, chatHistory: newHistory }
        })
        await new Promise(r => setTimeout(r, 5000))
      }
    } else {
      if (currentIndex < order.length - 1) {
        setGame({ ...game, players: updatedPlayers, chatHistory: newHistory, speakingId: order[currentIndex + 1] })
      } else {
        setGame(nextPhase({ ...game, players: updatedPlayers, chatHistory: newHistory }))
      }
    }
    setIsProcessing(false)
  }

  // Static Feedback Effect
  useEffect(() => {
    if (game?.phase === 'Finished' && !feedback) {
      setFeedback('游戏结束！感谢参与，期待下次对局！')
    }
  }, [game?.phase, feedback])

  if (!game) return <div className="loading-screen">正在潜入村庄...</div>

  return (
    <div className={`game-room-v2 phase-${game.phase.toLowerCase()}`}>
      <div className="game-backdrop"></div>

      <div className="room-container">
        {/* Header Section */}
        <header className="game-header">
          <div className="header-left">
            <div className="game-brand">
              <span className="brand-name">月神逻辑 <small>MoonLogic</small></span>
            </div>
          </div>
          <div className="header-center">
            <div className="phase-badge">
              <span className="turn-text">Turn {game.turn}</span>
              <span className="phase-text">{game.phase.replace(/_/g, ' ')}</span>
            </div>
          </div>
          <div className="header-right">
            <div className="player-identity">
              <span>你是: <strong>{game.players.find(p => p.isHuman)?.role}</strong></span>
              <button className="btn-quit" onClick={onBack}>× 放弃离开</button>
            </div>
          </div>
        </header>

        {/* Players Area */}
        <main className="game-main">
          <div className="players-circle">
            <div className={`game-table ${layout.mode}`}>
              {/* Central Speech Stage */}
              {(() => {
                const activeSpeaker = game.players.find(p => p.id === game.speakingId)
                // Also show werewolf discussion
                const werewolfSpeaker = game.phase.includes('Werewolf') ?
                  game.players.find(p => p.role === 'Werewolf' && p.lastSpeech && p.id !== humanId.current) : null

                const speakerToDisplay = activeSpeaker || werewolfSpeaker

                if (speakerToDisplay && speakerToDisplay.lastSpeech && speakerToDisplay.alive) {
                  return (
                    <div className="central-speech-stage">
                      <div className="stage-avatar">
                        <AIAvatar persona={speakerToDisplay.persona} alive={true} avatarUrl={speakerToDisplay.avatarUrl} />
                      </div>
                      <div className="stage-content">
                        <div className="stage-name">{speakerToDisplay.name}</div>
                        <div className="stage-text">"{speakerToDisplay.lastSpeech}"</div>
                      </div>
                    </div>
                  )
                }
                return null
              })()}
            </div>
            {game.players.map((p, i) => {
              const pos = layout.positions[i] || { top: '50%', left: '50%', bubbleClass: '' }

              return (
                <div
                  key={p.id}
                  className={`player-node ${p.alive ? 'alive' : 'dead'} ${game.speakingId === p.id ? 'speaking' : ''} ${hoveredTargetId === p.id ? 'highlighted' : ''}`}
                  style={{ top: pos.top, left: pos.left, transform: 'translate(-50%, -50%)' }}
                >
                  <div className="avatar-wrapper">
                    <AIAvatar persona={p.persona} alive={p.alive} avatarUrl={p.avatarUrl} />
                    {p.innerThoughts && p.alive && !p.isHuman && <div className="brain-wave"></div>}
                  </div>
                  <div className="player-meta">
                    <div className="p-name">{p.name} {p.isHuman && '(你)'}</div>
                    <div className="p-role">
                      {(() => {
                        const me = game.players.find(player => player.isHuman)
                        // Show role if: 1) it's you, 2) you're a werewolf and they're a werewolf
                        // Dead players' roles are NOT revealed until game ends
                        if (p.isHuman) return p.role
                        if (me?.role === 'Werewolf' && p.role === 'Werewolf') return '🐺 狼人'
                        return null
                      })()}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>

          {/* Central Info / Controls */}
          <div className="game-core">
            {votingSummary ? (
              <div className="voting-results-overlay">
                <h3>投票结果</h3>
                <div className="votes-grid">
                  {Object.entries(votingSummary).map(([targetId, voterIds]) => {
                    const targetPlayer = game.players.find(p => p.id === targetId)
                    const targetName = targetId === 'skip' ? '弃票' : (targetPlayer?.name || targetId)
                    const voterNames = voterIds.map(vid => {
                      const voter = game.players.find(p => p.id === vid)
                      return voter?.name || vid
                    }).join(', ')
                    return (
                      <div key={targetId} className="vote-group">
                        <div className="vote-target">【{targetName}】获得 {voterIds.length} 票</div>
                        <div className="voters-list">
                          投票者: {voterNames}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            ) : game.winner ? (
              <div className="victory-card">
                <h2>{game.winner === 'Villagers' ? '🎉 村民胜利' : '🐺 狼人胜利'}</h2>

                <div className="role-reveal-section">
                  <h3>角色揭晓</h3>
                  <div className="role-reveal-grid">
                    {game.players.map(player => (
                      <div key={player.id} className={`role-reveal-item ${player.role.toLowerCase()}`}>
                        <div className="role-reveal-avatar">
                          <AIAvatar persona={player.persona} alive={player.alive} avatarUrl={player.avatarUrl} />
                        </div>
                        <div className="role-reveal-info">
                          <div className="role-reveal-name">{player.name}</div>
                          <div className="role-reveal-role">
                            {player.role === 'Werewolf' ? '🐺 狼人' :
                              player.role === 'Seer' ? '🔮 预言家' :
                                player.role === 'Witch' ? '🧪 女巫' :
                                  '👤 平民'}
                          </div>
                          {!player.alive && <div className="role-reveal-status">💀 已死亡</div>}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="feedback-section">
                  <h3>教练点评</h3>
                  <div className="feedback-scroll">
                    {feedback ? <div className="feedback-text">{feedback}</div> : <p>导师正在复盘...</p>}
                  </div>
                </div>

                <button className="btn-finish" onClick={onBack}>返回大厅</button>
              </div>
            ) : (
              <DayPanel
                game={game}
                isProcessing={isProcessing}
                isMyTurn={game.speakingId === humanId.current}
                onAction={handleHumanAction}
                onSpeech={handleHumanSpeech}
                onHoverTarget={setHoveredTargetId}
              />
            )}
          </div>
        </main>

        {/* Sidebar: Logs & Chat (Floating/Collapsible) */}
        <aside className={`game-sidebar ${!isSidebarExpanded ? 'collapsed' : ''}`}>
          {!isSidebarExpanded ? (
            <div className="collapsed-pill" onClick={() => setIsSidebarExpanded(true)}>
              <div className="pill-item">
                <span className="pill-icon">📜</span>
                <span className="pill-text">历史记录</span>
              </div>
            </div>
          ) : (
            <>
              <div className="sidebar-header-row">
                <div className="sidebar-tabs">
                  <button
                    className={`tab-btn ${activeTab === 'logs' ? 'active' : ''}`}
                    onClick={() => setActiveTab('logs')}
                  >
                    战局记录
                  </button>
                  <button
                    className={`tab-btn ${activeTab === 'chat' ? 'active' : ''}`}
                    onClick={() => setActiveTab('chat')}
                  >
                    发言历史
                  </button>
                </div>
                <button className="btn-minimize" onClick={() => setIsSidebarExpanded(false)}>
                  <span className="minimize-icon">−</span>
                </button>
              </div>

              <div className="sidebar-content">
                {activeTab === 'logs' ? (
                  // Event Logs
                  game.logs.filter(log => {
                    if (log.isPublic) return true
                    const me = game.players.find(p => p.isHuman)
                    if (!me) return false
                    if (log.phase.includes('Werewolf') && me.role !== 'Werewolf') return false
                    if (log.phase.includes('Seer') && me.role !== 'Seer') return false
                    if (log.phase.includes('Witch') && me.role !== 'Witch') return false
                    return true
                  }).map((log, i) => (
                    <div key={i} className={`log-item ${log.isPublic ? 'public' : 'private'}`}>
                      <span className="log-badge">{log.phase.split('_')[0]}</span>
                      <span className="log-text">{log.event}</span>
                      {log.detail && <div className="log-detail-v2">{log.detail}</div>}
                    </div>
                  )).reverse()
                ) : (
                  // Chat History
                  <div className="chat-history-list">
                    {game.chatHistory?.length === 0 && <div className="empty-state">暂无发言</div>}
                    {game.chatHistory?.map((msg) => {
                      const speaker = game.players.find(p => p.id === msg.speakerId)
                      return (
                        <div key={msg.id} className={`chat-message ${msg.isHuman ? 'mine' : 'theirs'}`}>
                          <div className="chat-avatar-small">
                            {speaker && <AIAvatar persona={speaker.persona} alive={true} avatarUrl={speaker.avatarUrl} />}
                          </div>
                          <div className="chat-bubble-content">
                            <div className="chat-speaker-name">{speaker?.name || 'Unknown'}</div>
                            <div className="chat-text">{msg.text}</div>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            </>
          )}
        </aside>
      </div>
    </div>
  )
}

export default GameRoom
