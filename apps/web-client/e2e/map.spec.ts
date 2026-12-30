import { FEATURES } from '../src/config/features';
import { test, expect } from './support/test';

function buildUniformCm1Snapshot(): Buffer {
  // 18-byte CM v1 header + 16-byte uncompressed payload = 34 bytes
  const buf = Buffer.alloc(34);
  buf.write('CM', 0, 'ascii');
  buf.writeUInt8(1, 2); // version
  buf.writeUInt8(0x01, 3); // MSG_CHUNK_SECTION_SNAPSHOT
  buf.writeUInt8(0x04, 4); // FLAG_SURFACE_MASKED (uncompressed)
  buf.writeUInt8(0, 5); // Overworld
  buf.writeUInt32LE(1, 6); // seq_or_tick
  buf.writeUInt32LE(16, 10); // payload_len
  buf.writeUInt32LE(16, 14); // uncompressed_len

  buf.writeUInt32LE(1, 18); // palette_epoch
  buf.writeInt32LE(0, 22); // chunk_x
  buf.writeInt8(4, 26); // section_y
  buf.writeInt32LE(0, 27); // chunk_z
  buf.writeUInt8(0, 31); // bits_per_entry = 0 (uniform)
  buf.writeUInt16LE(1, 32); // palette_len = 1 (Wait: 18+14=32, need 1 byte for varint)
  // Adjust buffer to 35 bytes for 1-byte varint palette_ids[0] = 3
  const full = Buffer.alloc(35);
  buf.copy(full, 0, 0, 34);
  full.writeUInt32LE(17, 10);
  full.writeUInt32LE(17, 14);
  full.writeUInt8(3, 34); // grass_block
  return full;
}

test('renders /map archive snapshot, switches dimension, and disposes cleanly without WebGL context loss', async ({
  page,
}) => {
  test.skip(!FEATURES.map, '/map says «Próximamente» while its feature is off');

  const errors: string[] = [];
  const contextLostMessages: string[] = [];

  page.on('pageerror', (err) => {
    errors.push(err.message);
  });
  page.on('console', (msg) => {
    const text = msg.text();
    if (text.includes('CONTEXT_LOST_WEBGL') || text.includes('webglcontextlost')) {
      contextLostMessages.push(text);
    }
    if (msg.type() === 'error' && !text.startsWith('Failed to load resource')) {
      errors.push(text);
    }
  });

  await page.routeWebSocket('**/ws/map', (ws) => {
    ws.onMessage(() => {
      // Accept AOI_SUBSCRIBE binary frames cleanly
    });
  });

  await page.route('**/api/map/bootstrap', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        live: false,
        paletteEpoch: 1,
        cdnBaseUrl: 'https://cdn.crystaltidessmp.net/map/',
        wsPath: '/ws/map',
        dimensions: ['overworld', 'nether', 'end'],
      }),
    });
  });

  await page.route('**/api/server/status/live', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        online: true,
        players: { online: 4, max: 100 },
      }),
    });
  });

  await page.route('**/snapshots/latest/overworld/0_0.cm1', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/octet-stream',
      body: buildUniformCm1Snapshot(),
    });
  });

  await page.goto('/map');

  await expect(page.getByRole('button', { name: 'Overworld' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Nether' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'The End' })).toBeVisible();
  await expect(page.getByText(/En Vivo|Live|Offline|Modo Archivo|Archive Mode/i)).toBeVisible();

  await page.getByRole('button', { name: 'Nether' }).click();
  await page.goto('/');
  await expect(page).toHaveURL(/\/$/);

  expect(contextLostMessages).toEqual([]);
  expect(errors).toEqual([]);
});
