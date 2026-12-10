import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, fireEvent, cleanup } from '@testing-library/react'
import { RunnerLogSender } from './RunnerLogSender'

describe('RunnerLogSender', () => {
  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
  })

  it('posts the message with the selected level and clears the input', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(null, { status: 204 }))
    render(<RunnerLogSender />)

    fireEvent.change(screen.getByLabelText('Log message'), { target: { value: 'boom' } })
    fireEvent.change(screen.getByLabelText('Log type'), { target: { value: 'error' } })
    fireEvent.click(screen.getByRole('button', { name: 'Send' }))

    expect(await screen.findByText('Sent as error ✓')).toBeTruthy()
    expect(fetchMock).toHaveBeenCalledWith('/api/log', expect.objectContaining({ method: 'POST' }))
    expect(JSON.parse(fetchMock.mock.calls[0][1]!.body as string)).toEqual({ level: 'error', message: 'boom' })
    expect((screen.getByLabelText('Log message') as HTMLTextAreaElement).value).toBe('')
  })

  it('disables Send while the message is empty', () => {
    render(<RunnerLogSender />)
    expect((screen.getByRole('button', { name: 'Send' }) as HTMLButtonElement).disabled).toBe(true)
  })

  it('shows an error when the server rejects the message', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(null, { status: 400 }))
    render(<RunnerLogSender />)
    fireEvent.change(screen.getByLabelText('Log message'), { target: { value: 'x' } })
    fireEvent.click(screen.getByRole('button', { name: 'Send' }))
    expect(await screen.findByText(/Could not send/)).toBeTruthy()
  })
})
