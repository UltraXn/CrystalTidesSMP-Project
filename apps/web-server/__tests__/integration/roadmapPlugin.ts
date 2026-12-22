import type mysql from 'mysql2/promise';
import { inTransaction } from './roadmapContract.js';

/**
 * What CrystalCore does in game, statement by statement
 * (LinkedBalance.java, UltraXn/Crystalcore#3 at e662a0e). It only reaches MySQL.
 */
const handOff = (conn: mysql.PoolConnection, user: string, balance: number) =>
  conn.query(
    `INSERT INTO web_balance_handoffs (web_user_id, balance, include_profile) VALUES (?, ?, FALSE)
     ON DUPLICATE KEY UPDATE balance = balance + VALUES(balance)`,
    [user, balance],
  );

interface PluginAccount extends mysql.RowDataPacket {
  minecraft_uuid: string;
  web_user_id: string | null;
  balance: number;
}

async function lock(conn: mysql.PoolConnection, column: string, key: string) {
  const [rows] = await conn.query<PluginAccount[]>(
    `SELECT minecraft_uuid, web_user_id, COALESCE(gacha_balance, 0) AS balance
     FROM linked_accounts WHERE ?? = ? FOR UPDATE`,
    [column, key],
  );
  return rows[0] as PluginAccount | undefined;
}

/** `/link <code>` for a Minecraft account that may already have a row. */
export const pluginLink = (db: mysql.Pool, user: string, uuid: string): Promise<void> =>
  inTransaction(db, async (conn) => {
    const current = await lock(conn, 'web_user_id', user);
    if (current?.minecraft_uuid === uuid) return;
    const target = await lock(conn, 'minecraft_uuid', uuid);

    let balance = 0;
    if (target?.web_user_id) await handOff(conn, target.web_user_id, Number(target.balance));
    else balance = Number(target?.balance ?? 0);
    if (current) {
      balance += Number(current.balance);
      await conn.query(
        'UPDATE linked_accounts SET web_user_id = NULL, gacha_balance = 0, unlocked_tiers = NULL WHERE web_user_id = ?',
        [user],
      );
    }
    await conn.query(
      `INSERT INTO linked_accounts (minecraft_uuid, minecraft_name, web_user_id, gacha_balance)
       VALUES (?, 'Player', ?, ?) ON DUPLICATE KEY UPDATE minecraft_name = VALUES(minecraft_name),
       web_user_id = VALUES(web_user_id), gacha_balance = VALUES(gacha_balance)`,
      [uuid, user, balance],
    );
    if (current) return;
    await conn.query(
      `INSERT INTO web_balance_handoffs (web_user_id, balance, include_profile)
       VALUES (?, 0, TRUE) ON DUPLICATE KEY UPDATE balance = balance`,
      [user],
    );
    await conn.query(
      `UPDATE linked_accounts SET gacha_balance = gacha_balance +
         (SELECT balance FROM web_balance_handoffs WHERE web_user_id = ?) WHERE minecraft_uuid = ?`,
      [user, uuid],
    );
    await conn.query('UPDATE web_balance_handoffs SET balance = 0 WHERE web_user_id = ?', [user]);
    await conn.query(
      'DELETE FROM web_balance_handoffs WHERE web_user_id = ? AND NOT include_profile',
      [user],
    );
  });

/** `/unlink`: the row and its stats stay with the Minecraft account. */
export const pluginUnlink = (db: mysql.Pool, uuid: string): Promise<void> =>
  inTransaction(db, async (conn) => {
    const account = await lock(conn, 'minecraft_uuid', uuid);
    if (account?.web_user_id) await handOff(conn, account.web_user_id, Number(account.balance));
    await conn.query(
      `UPDATE linked_accounts SET web_user_id = NULL, discord_id = NULL, discord_tag = NULL,
         gacha_balance = 0, unlocked_tiers = NULL WHERE minecraft_uuid = ?`,
      [uuid],
    );
  });
