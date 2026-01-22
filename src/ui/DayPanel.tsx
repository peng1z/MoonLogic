import React from 'react'
import { GameState } from '../game/types'

interface Props {
  game: GameState
  isProcessing: boolean
  onAction: (action: string, targetId: string) => void
  onSpeech: (text: string) => void
  isMyTurn: boolean
  onHoverTarget: (id: string | null) => void
}

const DayPanel: React.FC<Props> = ({ game, isProcessing, onAction, onSpeech, isMyTurn, onHoverTarget }) => {
  const [speech, setSpeech] = React.useState('')
  const [seerResult, setSeerResult] = React.useState<{ name: string; isGood: boolean } | null>(null)
  const alivePlayers = game.players.filter(p => p.alive && p.id !== game.players.find(p => p.isHuman)?.id)
  const me = game.players.find(p => p.isHuman)

  if (!me || !me.alive) {
    return <div className="day-panel secondary-status">你已死亡，请观察局势。</div>
  }

  const handleSpeech = () => {
    if (speech.trim()) {
      onSpeech(speech)
      setSpeech('')
    }
  }

  const renderActionSelection = () => {
    switch (game.phase) {
      case 'Night_Werewolf_Discussion':
        if (me.role === 'Werewolf') {
          return (
            <div className="speech-input-area">
              <p>狼人频道：商量一下战术（或者直接去开刀）</p>
              <textarea
                className="speech-box"
                value={speech}
                onChange={(e) => setSpeech(e.target.value)}
                placeholder="在此输入你要对同伴说的话..."
                rows={3}
              />
              <div className="btn-group horizontal">
                <button className="btn-send" onClick={handleSpeech}>发送战术</button>
                <button className="btn-target" onClick={() => onAction('confirm_kill', '')}>去开刀</button>
              </div>
            </div>
          )
        }
        return <p className="waiting-text">黑夜降临，请闭眼...</p>

      case 'Night_Werewolf':
        if (me.role === 'Werewolf') {
          return (
            <div className="action-area">
              <p>请选择你要击杀的目标：</p>
              <div className="target-list">
                {alivePlayers.map(p => (
                  <button
                    key={p.id}
                    className="btn-target"
                    onMouseEnter={() => onHoverTarget(p.id)}
                    onMouseLeave={() => onHoverTarget(null)}
                    onClick={() => onAction('kill', p.id)}
                  >
                    击杀 {p.name}
                  </button>
                ))}
              </div>
            </div>
          )
        }
        return <p className="waiting-text">狼人正在行动...</p>

      case 'Night_Seer':
        if (me.role === 'Seer') {
          if (seerResult) {
            return (
              <div className="action-area">
                <p>查验结果：</p>
                <div className="result-card">
                  <div className={`result-badge ${seerResult.isGood ? 'good' : 'bad'}`}>
                    {seerResult.name} 是 {seerResult.isGood ? '好人' : '狼人'}
                  </div>
                </div>
                <button className="btn-finish" onClick={() => { setSeerResult(null); onAction('finish_seer', ''); }}>完成</button>
              </div>
            )
          }
          return (
            <div className="action-area">
              <p>请选择你要查验的目标：</p>
              <div className="target-list">
                {alivePlayers.map(p => (
                  <button
                    key={p.id}
                    className="btn-target"
                    onMouseEnter={() => onHoverTarget(p.id)}
                    onMouseLeave={() => onHoverTarget(null)}
                    onClick={() => {
                      const isGood = p.role !== 'Werewolf'
                      setSeerResult({ name: p.name, isGood })
                      onAction('investigate', p.id)
                    }}
                  >
                    查验 {p.name}
                  </button>
                ))}
              </div>
            </div>
          )
        }
        return <p className="waiting-text">预言家正在行动...</p>

      case 'Night_Witch':
        if (me.role === 'Witch') {
          const killedId = game.nightActions.killedId
          const victim = game.players.find(p => p.id === killedId)
          const canHeal = !game.witchPotions.healUsed && killedId
          const canPoison = !game.witchPotions.poisonUsed

          return (
            <div className="action-area">
              <p>昨晚 {victim ? <span className="highlight-text">{victim.name}</span> : '没有'} 被刀了</p>
              <div className="btn-group-vertical">
                {canHeal && (
                  <button className="btn-target heal" onClick={() => onAction('witch_save', killedId!)}>
                    使用救药 (1/1)
                  </button>
                )}
                {canPoison && (
                  <div className="poison-section">
                    <p className="sub-label">选择一名玩家使用毒药：</p>
                    <div className="target-list small">
                      {alivePlayers.map(p => (
                        <button
                          key={p.id}
                          className="btn-target poison"
                          onMouseEnter={() => onHoverTarget(p.id)}
                          onMouseLeave={() => onHoverTarget(null)}
                          onClick={() => onAction('witch_poison', p.id)}
                        >
                          毒杀 {p.name}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                <button className="btn-target secondary" onClick={() => onAction('witch_pass', '')}>不作为 / 跳过</button>
              </div>
            </div>
          )
        }
        return <p className="waiting-text">女巫正在行动...</p>

      case 'Day_Discussion':
      case 'Day_Tie_Discussion':
        if (isMyTurn) {
          const isTie = game.phase === 'Day_Tie_Discussion'
          return (
            <div className="speech-input-area">
              <p>{isTie ? '平票对决：请作为候选人进行拉票' : '轮到你发言了'}：</p>
              <textarea
                className="speech-box"
                value={speech}
                onChange={(e) => setSpeech(e.target.value)}
                placeholder="输入你的发言逻辑..."
                rows={3}
              />
              <button className="btn-send" onClick={handleSpeech}>发送发言</button>
            </div>
          )
        }
        return (
          <p className="waiting-text">
            {game.players.find(p => p.id === game.speakingId)?.name || '神秘人'} 正在发言...
          </p>
        )

      case 'Day_Voting':
      case 'Day_Tie_Voting':
        const isTieVote = game.phase === 'Day_Tie_Voting'
        const candidates = isTieVote ? game.players.filter(p => game.tieCandidates.includes(p.id)) : alivePlayers
        return (
          <div className="action-area">
            <p>{isTieVote ? '平票决胜：请在候选人中投票' : '请投出你神圣的一票'}：</p>
            <div className="target-list">
              {candidates.map(p => (
                <button
                  key={p.id}
                  className="btn-target"
                  onMouseEnter={() => onHoverTarget(p.id)}
                  onMouseLeave={() => onHoverTarget(null)}
                  onClick={() => onAction('vote', p.id)}
                >
                  投给 {p.name}
                </button>
              ))}
              <button className="btn-target secondary" onClick={() => onAction('vote', 'skip')}>弃票</button>
            </div>
          </div>
        )

      default:
        return <p className="waiting-text">当前阶段：{game.phase}</p>
    }
  }

  return (
    <div className="day-panel">
      {isProcessing ? <p className="processing-text">正在整理对局情况...</p> : renderActionSelection()}
    </div>
  )
}

export default DayPanel
