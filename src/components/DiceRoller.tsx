import { useState } from 'react'

function rollDie(): number {
  return Math.floor(Math.random() * 6) + 1
}

/** Report a roll to the server, which prints it to the runner logs. */
function reportRoll(value: number): void {
  fetch('/api/roll', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ value }),
  }).catch(() => {})
}

export function DiceRoller() {
  const [value, setValue] = useState<number>(() => rollDie())

  const handleRoll = () => {
    const next = rollDie()
    setValue(next)
    reportRoll(next)
  }

  return (
    <div className="dice-roller" data-cmp="dice-roller">
      <div className="die-face" data-testid="die-face" data-cmp="dice-roller-face">
        {value}
      </div>
      <button onClick={handleRoll} data-cmp="dice-roller-roll-btn">Roll</button>
    </div>
  )
}
