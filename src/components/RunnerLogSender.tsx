import { useState, type FormEvent } from 'react'

type LogLevel = 'log' | 'warn' | 'error'
type Status = { kind: 'idle' } | { kind: 'sending' } | { kind: 'sent'; level: LogLevel } | { kind: 'failed'; reason: string }

const LEVELS: { value: LogLevel; label: string }[] = [
  { value: 'log', label: 'Log' },
  { value: 'warn', label: 'Warning' },
  { value: 'error', label: 'Error' },
]

/** Sends a user-typed message to the server, which prints it to the runner logs. */
export function RunnerLogSender() {
  const [message, setMessage] = useState('')
  const [level, setLevel] = useState<LogLevel>('log')
  const [status, setStatus] = useState<Status>({ kind: 'idle' })

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    const text = message.trim()
    if (!text) return
    setStatus({ kind: 'sending' })
    try {
      const res = await fetch('/api/log', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ level, message: text }),
      })
      if (!res.ok) throw new Error(`server answered HTTP ${res.status}`)
      setStatus({ kind: 'sent', level })
      setMessage('')
    } catch (err) {
      setStatus({ kind: 'failed', reason: err instanceof Error ? err.message : String(err) })
    }
  }

  return (
    <section className="log-sender" data-cmp="runner-log-sender">
      <h2 data-cmp="runner-log-sender-title">Send to runner logs</h2>
      <form onSubmit={handleSubmit} data-cmp="runner-log-sender-form">
        <textarea
          aria-label="Log message"
          placeholder="Type a message…"
          value={message}
          maxLength={1000}
          rows={3}
          onChange={(e) => setMessage(e.target.value)}
          data-cmp="runner-log-sender-message"
        />
        <div className="log-sender-row" data-cmp="runner-log-sender-row">
          <select
            aria-label="Log type"
            value={level}
            onChange={(e) => setLevel(e.target.value as LogLevel)}
            data-cmp="runner-log-sender-level"
          >
            {LEVELS.map((l) => (
              <option key={l.value} value={l.value} data-cmp={`runner-log-sender-level-${l.value}`}>
                {l.label}
              </option>
            ))}
          </select>
          <button
            type="submit"
            disabled={!message.trim() || status.kind === 'sending'}
            data-cmp="runner-log-sender-submit"
          >
            {status.kind === 'sending' ? 'Sending…' : 'Send'}
          </button>
        </div>
        <p className="log-sender-status" role="status" data-cmp="runner-log-sender-status">
          {status.kind === 'sent' && `Sent as ${status.level} ✓`}
          {status.kind === 'failed' && `Could not send (${status.reason})`}
        </p>
      </form>
    </section>
  )
}
