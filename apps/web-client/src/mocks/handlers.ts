import { http } from 'msw';
import {
  serverResourcesResponseSchema,
  serverStatusResponseSchema,
  staffPresenceResponseSchema,
  taskListResponseSchema,
  newsListResponseSchema,
  locationListResponseSchema,
  launcherVersionsResponseSchema,
} from '@crystaltides/shared';
import { contractJson } from './contractHelper.js';

export const handlers = [
  // Server resources & telemetry
  http.get('*/api/server/resources', () => {
    return contractJson(serverResourcesResponseSchema, {
      success: true,
      data: { cpu: 24.5, memory: { current: 4096, limit: 16384 } },
    });
  }),

  // Server status (Minecraft Ping)
  http.get('*/api/server/status', () => {
    return contractJson(serverStatusResponseSchema, {
      online: true,
      players: { online: 42, max: 100 },
      version: '1.20.1 Fabric',
      motd: '§bCrystalTides SMP §7- Temporada 2',
      latency: 28,
    });
  }),

  // Staff presence
  http.get('*/api/server/staff', () => {
    return contractJson(staffPresenceResponseSchema, {
      success: true,
      data: {
        members: [
          {
            username: 'AuraKeeper',
            avatar: 'AuraKeeper',
            role: 'moderator',
            login_time: null,
            mc_status: 'offline',
            discord_status: 'online',
          },
        ],
      },
    });
  }),

  // Admin Tasks
  http.get('*/api/tasks', () => {
    return contractJson(taskListResponseSchema, [
      { id: 'task-1', title: 'Actualizar modpack v1.4', status: 'done', priority: 'high' },
      {
        id: 'task-2',
        title: 'Configurar evento de Halloween',
        status: 'in_progress',
        priority: 'medium',
      },
    ]);
  }),

  // News & Announcements
  http.get('*/api/news', () => {
    return contractJson(newsListResponseSchema, {
      data: [
        {
          id: 'news-1',
          title: 'Apertura de la Gran Biblioteca de Cristal',
          slug: 'apertura-biblioteca',
          excerpt: 'Descubre los nuevos secretos arcanos en la actualización.',
          created_at: '2026-09-01T12:00:00Z',
          author: 'CrystalTides Staff',
        },
      ],
    });
  }),

  // World Locations
  http.get('*/api/locations', () => {
    return contractJson(locationListResponseSchema, [
      {
        id: 1,
        title: 'Gran Biblioteca de Cristal',
        description: 'Antiguo repositorio de sabiduría abisal.',
        x: 100,
        y: 64,
        z: -250,
        dimension: 'overworld',
        tags: ['PDI', 'Lore'],
        authors: ['NachoDev'],
      },
    ]);
  }),

  // Launcher versions
  http.get('*/api/launcher/versions', () => {
    return contractJson(launcherVersionsResponseSchema, [
      {
        id: '1.20.1-fabric',
        name: 'Crystal Client 1.20.1 Fabric',
        loader: 'fabric',
        loaderVersion: '0.15.11',
        mcVersion: '1.20.1',
        recommended: true,
      },
    ]);
  }),
];
