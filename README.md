# 月神逻辑 (MoonLogic) - AI Werewolf Game
A premium, AI-driven Werewolf (Mafia) game where you play against LLM-powered agents with distinct personalities.

## 📸 Screenshots

### Start Page
![Start Page](src/assets/start-page.png)

### In-Game Experience
![In-Game Page](src/assets/in-game-page.png)

## 🌟 Key Features

### 🧠 Intelligent AI Agents
- **Distinct Personas**: Agents are calm, witty, aggressive, or chaotic based on their assigned personality.
- **Context Awareness**: They remember past rounds, specific accusations, and role behaviors.
- **Dynamic Discussion**: AI players debate, defend themselves, and accuse others with reasoning.

### 🎨 Premium UI/UX
- **Immersive Design**: Dark mode aesthetic with glassmorphism effects and smooth animations.
- **Central Speech Stage**: A focused area displaying the active speaker to avoid visual clutter.
- **Real-time Feedback**: Animations for "Brain Waves" when AI is thinking.
- **Dual Sidebar**: Toggle between **Battle Logs** (events) and **Chat History** (dialogue).

### 🕹️ Gameplay Mechanics
- **Flexible Player Count**: Supports 5-10 players.
- **Role System**: Automatically assigns Seer (预言家), Witch (女巫), Hunter (猎人), and Villagers/Werewolves based on player count.
- **Tie-Break System**: If votes are tied, a dedicated debate phase ("Battle") occurs before a re-vote.
- **Post-Game Analysis**: The AI Mentor analyzes your performance and offers strategic advice after each game.

## 🛠️ Tech Stack
- **Frontend**: React, TypeScript, Vanilla CSS (Custom Design System)
- **AI Backend**: Groq API (via Node.js Proxy)
- **State Management**: React Hooks + Custom Engine Logic

## 🚀 Getting Started

1. **Install Dependencies**
   ```bash
   npm install
   cd backend && npm install
   ```

2. **Configure Environment Variables**
   Create a `.env` file in the `backend` folder and add your Groq API key:
   ```bash
   # backend/.env
   GROQ_API_KEY=your_api_key_here
   PORT=4000
   ```

3. **Start Backend Proxy** (Required for AI)
   ```bash
   cd backend
   npm start
   ```

4. **Start Game Client**
   ```bash
   npm start
   ```

5. **Play**: Open [http://localhost:5173](http://localhost:5173) in your browser.
