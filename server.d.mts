import type { IncomingMessage, Server, ServerResponse } from 'node:http'

/** Handle `POST /api/roll` and `POST /api/log`; returns true when the request was handled. */
export function handleLogApi(req: IncomingMessage, res: ServerResponse): boolean
export function createDiceServer(root: string): Server
export const MAX_LOG_MESSAGE_LENGTH: number
