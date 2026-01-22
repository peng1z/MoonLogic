import React, { useState } from 'react'
import GameRoom from './GameRoom'
import logo from '../assets/logo.png'

const Lobby: React.FC = () => {
  const [started, setStarted] = useState(false)
  const [total, setTotal] = useState<number>(6)
  const [myAvatar, setMyAvatar] = useState<string>(`https://api.dicebear.com/7.x/avataaars/svg?seed=Felix`)
  const [userName, setUserName] = useState<string>('')

  const handleStart = () => {
    setStarted(true)
  }

  const avatarSeeds = ['Felix', 'Aneka', 'Zoe', 'Midnight', 'Luna', 'Max', 'Buddy', 'Coco']

  const roleConfigs = [
    { num: 5, roles: ['1 狼人', '1 预言家', '3 村民'] },
    { num: 6, roles: ['2 狼人', '1 预言家', '3 村民'] },
    { num: 7, roles: ['2 狼人', '1 预言家', '1 女巫', '3 村民'] },
    { num: 8, roles: ['2 狼人', '1 预言家', '1 女巫', '4 村民'] },
    { num: 9, roles: ['3 狼人', '1 预言家', '1 女巫', '4 村民'] },
    { num: 10, roles: ['3 狼人', '1 预言家', '1 女巫', '1 猎人', '4 村民'] },
  ]

  const currentConfig = roleConfigs.find(c => c.num === total)

  return (
    <div className="lobby-v2">
      {!started ? (
        <div className="setup-container">
          <header className="app-header-lobby">
            <img src={logo} alt="MoonLogic Logo" className="app-logo-lobby" />
            <h1>月神逻辑 MoonLogic</h1>
            <p>AI 驱动的沉浸式狼人杀对局</p>
          </header>

          <div className="setup-card">
            <h1>对局设置</h1>
            <p className="subtitle">选择参与月神逻辑的玩家人数</p>

            <div className="number-selector">
              {[5, 6, 7, 8, 9, 10].map(n => (
                <button
                  key={n}
                  className={`num-btn ${total === n ? 'active' : ''}`}
                  onClick={() => setTotal(n)}
                >
                  {n}
                </button>
              ))}
            </div>

            <div className="username-input-section">
              <h3>输入你的名字</h3>
              <input
                type="text"
                className="username-input"
                placeholder="请输入你的游戏昵称..."
                value={userName}
                onChange={(e) => setUserName(e.target.value)}
                maxLength={10}
              />
            </div>

            <div className="avatar-preview">
              <h3>选择你的形象</h3>
              <div className="avatar-grid">
                {avatarSeeds.map(seed => {
                  const url = `https://api.dicebear.com/7.x/avataaars/svg?seed=${seed}`
                  return (
                    <img
                      key={seed}
                      src={url}
                      className={`avatar-option ${myAvatar === url ? 'selected' : ''}`}
                      onClick={() => setMyAvatar(url)}
                      alt="avatar"
                    />
                  )
                })}
              </div>
            </div>

            <div className="role-preview">
              <h3>角色构成</h3>
              <div className="role-tags">
                {currentConfig?.roles.map((r, i) => (
                  <span key={i} className="role-tag-item">{r}</span>
                ))}
              </div>
            </div>

            <button
              className="btn-start-game"
              onClick={handleStart}
              disabled={!userName.trim()}
            >
              开启新征程
            </button>
          </div>

          <div className="setup-footer">
            <span>MoonLogic Engine v1.0</span>
            <span>•</span>
            <span>AI Powered Board Game</span>
          </div>
        </div>
      ) : (
        <GameRoom
          totalPlayers={total}
          userAvatar={myAvatar}
          userName={userName}
          onBack={() => setStarted(false)}
        />
      )}
    </div>
  )
}

export default Lobby
