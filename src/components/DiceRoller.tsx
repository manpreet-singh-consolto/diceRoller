import { useState } from 'react'

function rollDie(): number {
  const rollVal:number= Math.floor(Math.random() * 6) + 1
  if (rollVal === 3)
  {
    console.warn("test warning 3")
  }
  else if (rollVal===4)
  {
    console.error("test error 4")
  }
  else
  {
     console.log(`test number ${rollVal}`)
  }
  return rollVal
}

export function DiceRoller() {
  const [value, setValue] = useState<number>(() => rollDie())

  return (
    <div className="dice-roller">
      <div className="die-face" data-testid="die-face">
        {value}
      </div>
      <button onClick={() => setValue(rollDie())}>Roll</button>
    </div>
  )
}
