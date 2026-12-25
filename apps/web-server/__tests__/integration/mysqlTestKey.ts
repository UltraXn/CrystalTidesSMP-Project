import type { StartedMySqlContainer } from '@testcontainers/mysql';

export async function mysqlTestKey(container: StartedMySqlContainer) {
  const key = await container.exec(['cat', '/var/lib/mysql/public_key.pem']);
  if (key.exitCode !== 0 || !key.output.includes('BEGIN PUBLIC KEY')) {
    throw new Error('Missing public key in the MySQL test container');
  }
  return key.output;
}
