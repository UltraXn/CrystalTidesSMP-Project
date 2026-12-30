import express from 'express';
import { isBridgeConnected } from '../services/mapBrokerService.js';

const router = express.Router();

router.get('/bootstrap', (_req, res) => {
  res.json({
    live: isBridgeConnected(),
    paletteEpoch: 1,
    cdnBaseUrl: 'https://cdn.crystaltidessmp.net/map/',
    wsPath: '/ws/map',
    dimensions: ['overworld', 'nether', 'end'],
  });
});

export default router;
