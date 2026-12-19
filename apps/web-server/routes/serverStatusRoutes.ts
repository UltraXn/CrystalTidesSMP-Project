import express, { Request, Response } from 'express';
import { getMinecraftAddress, pingMinecraft } from '../services/minecraftStatusService.js';

const router = express.Router();

// Route: Get Live Server Status (Online/Offline, Player Count, List)
// Endpoint: /api/status/live
router.get('/live', async (req: Request, res: Response) => {
  const { host, port } = getMinecraftAddress();

  try {
    const result = await pingMinecraft({ host, port });

    // Success
    res.json({
      online: true,
      motd: result.motd.clean,
      version: result.version.name,
      players: {
        online: result.players.online,
        max: result.players.max,
        sample: result.players.sample || [], // List of names if provided
      },
      icon: result.favicon, // Base64 icon
      latency: result.roundTripLatency,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.warn(`[Server Status] Check Failed for ${host}:${port}: ${message}`);

    // Fallback: Return offline structure so frontend handles it gracefully
    res.json({
      online: false,
      motd: 'Server Unreachable',
      version: 'Unknown',
      players: {
        online: 0,
        max: 0,
        sample: [],
      },
      error: message,
    });
  }
});

export default router;
