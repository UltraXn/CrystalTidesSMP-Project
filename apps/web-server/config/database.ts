import mysql from 'mysql2/promise';

function createMockPool(): mysql.Pool {
  console.warn('⚠️ [Database] Using Mock Database Pool (MOCK_DATABASE=true)');

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const mockQueryHandler = async (
    statement: string | mysql.QueryOptions,
    values?: any[],
  ): Promise<[any, any]> => {
    const sqlUpper = (typeof statement === 'string' ? statement : statement.sql).toUpperCase();

    // 1. SHOW TABLES
    if (sqlUpper.includes('SHOW TABLES')) {
      return [[{ Table_name: 'skins' }], []];
    }

    // 2. Skins query
    if (sqlUpper.includes('SELECT VALUE FROM') && sqlUpper.includes('WHERE NAME =')) {
      return [
        [
          {
            Value:
              'eyJ0ZXh0dXJlcyI6eyJTS0lOIjp7InVybCI6Imh0dHA6Ly90ZXh0dXJlcy5taW5lY3JhZnQubmV0L3RleHR1cmUvM2Y1MDFlNWI3OWE5Mzg3MmU1ZjhlNWIyNTVkYjQ0OTRiMmNmMDlhZjI5MTlhMzQ0MGE5YTIyYTMxZjQyIn19fQ==',
          },
        ],
        [],
      ];
    }

    // 3. Gacha balance query
    if (sqlUpper.includes('SELECT GACHA_BALANCE FROM')) {
      return [[{ gacha_balance: 1000 }], []];
    }

    // 4. Unlocked tiers query
    if (sqlUpper.includes('SELECT UNLOCKED_TIERS FROM')) {
      return [[{ unlocked_tiers: '["bronze", "silver"]' }], []];
    }

    // 5. Minecraft Name query
    if (sqlUpper.includes('SELECT MINECRAFT_NAME FROM')) {
      return [[{ minecraft_name: 'MockPlayer' }], []];
    }

    // 6. Linked account full query
    if (sqlUpper.includes('SELECT * FROM LINKED_ACCOUNTS')) {
      return [
        [
          {
            web_user_id: values?.[0] || 'mock-user-id',
            gacha_balance: 1000,
            minecraft_name: 'MockPlayer',
            unlocked_tiers: '["bronze", "silver"]',
            discord_id: '123456789012345678',
            discord_tag: 'MockUser#0000',
          },
        ],
        [],
      ];
    }

    // 7. Named locks (gacha roll lock): always free in the mock
    if (sqlUpper.includes('GET_LOCK(')) {
      return [[{ acquired: 1 }], []];
    }

    // 8. Mutating queries (UPDATE, INSERT, DELETE, ALTER, etc.)
    if (
      sqlUpper.startsWith('UPDATE') ||
      sqlUpper.startsWith('INSERT') ||
      sqlUpper.startsWith('DELETE') ||
      sqlUpper.startsWith('ALTER')
    ) {
      return [{ affectedRows: 1, insertId: 1, warningStatus: 0, changedRows: 1 }, []];
    }

    // Fallback for any other query
    return [[], []];
  };

  return {
    execute: mockQueryHandler,
    query: mockQueryHandler,
    getConnection: async () => ({
      query: mockQueryHandler,
      execute: mockQueryHandler,
      beginTransaction: async () => {},
      commit: async () => {},
      rollback: async () => {},
      release: () => {},
    }),
    end: async () => {},
  } as unknown as mysql.Pool;
}

const pool: mysql.Pool =
  process.env.MOCK_DATABASE === 'true'
    ? createMockPool()
    : mysql.createPool({
        host: process.env.MC_DB_HOST ?? process.env.DB_HOST ?? '127.0.0.1',
        port: Number.parseInt(process.env.MC_DB_PORT ?? process.env.DB_PORT ?? '3306', 10),
        user: process.env.MC_DB_USER ?? process.env.DB_USER ?? 'root',
        password: process.env.MC_DB_PASSWORD ?? process.env.DB_PASSWORD,
        // Trusted PEM supplied out of band, either multiline or escaped in an env file.
        serverPublicKey: process.env.MC_DB_SERVER_PUBLIC_KEY?.replaceAll('\\n', '\n'),
        database: process.env.MC_DB_NAME ?? process.env.DB_NAME ?? 'crystaltides_test',
        waitForConnections: true,
        connectionLimit: 25,
        queueLimit: 0,
        connectTimeout: 5000, // Timeout fast if DB is offline
      });

export default pool;
