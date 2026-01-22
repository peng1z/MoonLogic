import React from 'react'
import Lobby from './ui/Lobby'
import logo from './assets/logo.png'

const App: React.FC = () => {
  return (
    <div className="app-root">
      <main>
        <Lobby />
      </main>
    </div>
  )
}

export default App
