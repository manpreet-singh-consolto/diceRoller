import { DiceRoller } from './components/DiceRoller'
import { RunnerLogSender } from './components/RunnerLogSender'
import './App.css'

function App() {
  return (
    <div className="app" data-cmp="app">
      <h1 data-cmp="app-title">Dice Roller</h1>
      <DiceRoller />
      <RunnerLogSender />
    </div>
  )
}

export default App
