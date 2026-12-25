import { createHmac } from 'node:crypto';
import type { PoolConnection, ResultSetHeader } from 'mysql2/promise';
import pool from '../config/database.js';
import { sendToAll } from './websocketService.js';

export function encodeQueueCommand(
  command: string,
  secret = process.env.WEBBRIDGE_COMMAND_SECRET ?? '',
) {
  if (secret && secret.length < 32) {
    throw new Error('Invalid web bridge signing configuration');
  }
  const payload = secret
    ? `${createHmac('sha256', secret).update(command).digest('hex')}:${command}`
    : command;
  if (payload.length > 512) throw new Error('Web command exceeds queue size');
  return payload;
}

/**
 * Adds a Minecraft command to the secure execution queue.
 * @param command - The command string to execute (without leading /).
 * @returns Object indicating success or failure.
 */
export const queueCommand = async (command: string) => {
  try {
    const [result] = await pool.query('INSERT INTO web_pending_commands (command) VALUES (?)', [
      encodeQueueCommand(command),
    ]);
    const insertId = (result as { insertId: number }).insertId;
    // Only the id: the command can carry relayed chat, and the full text is
    // already audited in system_logs by the bridge route.
    console.log(`[Command Queue] Queued command #${insertId}`);

    // Notify WebSocket clients (Plugin) to fetch immediately
    notifyCommandQueue();

    return { success: true, id: insertId };
  } catch (error) {
    // mysql2 errors can include the entire SQL statement, including signed chat payloads.
    const code =
      typeof error === 'object' && error !== null && 'code' in error ? error.code : undefined;
    console.error('[Command Queue] Failed to queue command', code);
    return { success: false, error: 'Database error' };
  }
};

// The caller commits the queue and charge together. Notify only after commit.
export async function enqueueBatch(conn: PoolConnection, commands: string[]) {
  if (!commands.length) return;
  const [result] = await conn.query<ResultSetHeader>(
    'INSERT INTO web_pending_commands (command) VALUES ?',
    [commands.map((command) => [encodeQueueCommand(command)])],
  );
  if (result.affectedRows !== commands.length) throw new Error('INCOMPLETE_COMMAND_BATCH');
}

export function notifyCommandQueue() {
  try {
    sendToAll('REFRESH_COMMANDS');
  } catch (error) {
    console.error('[Command Queue] Refresh notification failed', error);
  }
}
