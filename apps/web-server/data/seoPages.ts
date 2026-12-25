export const SITE_URL = 'https://crystaltidessmp.net';

export type SeoLang = 'es' | 'en';

interface SeoText {
  title: string;
  description: string;
}

/**
 * Titles and descriptions of the fixed pages for the HTML nginx sends. They repeat the ones in the
 * locale files of the web client; `seoPages.test.ts` fails when the two differ.
 */
export const SEO_PAGES: Record<string, Record<SeoLang, SeoText>> = {
  '/': {
    es: {
      title: 'CrystalTides SMP | Servidor de Minecraft Survival Java 1.21+',
      description:
        'CrystalTides SMP: Servidor exclusivo de Minecraft Java Edition 1.21+ Survival RPG con jefes 3D, economía KilluCoins, eventos en vivo y launcher oficial.',
    },
    en: {
      title: 'CrystalTides SMP | Minecraft Survival RPG Java 1.21+ Server',
      description:
        'CrystalTides SMP: Exclusive Minecraft Java Edition 1.21+ Survival RPG server featuring 3D bosses, KilluCoins economy, live events and an official launcher.',
    },
  },
  '/wiki': {
    es: {
      title: 'Guía de Juego, Bestiario y Comandos (Wiki) | CrystalTides SMP',
      description:
        'Manual completo del jugador para CrystalTides SMP 1.21+. Tutoriales, Bestiario con Tarjetas 3D Interactivas, protecciones y economía.',
    },
    en: {
      title: 'Game guide, bestiary and commands (Wiki) | CrystalTides SMP',
      description:
        'CrystalTides SMP 1.21+ player guide with tutorials, an interactive 3D bestiary, land protection and the economy.',
    },
  },
  '/launcher': {
    es: {
      title: 'Launcher Lite | Descarga el launcher oficial de CrystalTides SMP',
      description:
        'Descarga CrystalTides Launcher Lite para Windows: un archivo de 15 MB que prepara Java, NeoForge y los mods del servidor para entrar a CrystalTides SMP.',
    },
    en: {
      title: 'Launcher Lite | Download the official CrystalTides SMP launcher',
      description:
        'Download CrystalTides Launcher Lite for Windows: a 15 MB file that sets up Java, NeoForge and the server mods so you can join CrystalTides SMP.',
    },
  },
  '/forum': {
    es: {
      title: 'Foro Oficial de la Comunidad | CrystalTides SMP',
      description:
        'Participa en los debates, comparte tus construcciones e historias y conéctate con los jugadores en el foro de CrystalTides SMP.',
    },
    en: {
      title: 'Official community forum | CrystalTides SMP',
      description:
        'Join the discussions, share your builds and stories, and meet other players on the CrystalTides SMP forum.',
    },
  },
  '/news': {
    es: {
      title: 'Noticias y Notas de Parche Java 1.21+ | CrystalTides SMP',
      description:
        'Entérate de las últimas novedades, parches, eventos y actualizaciones del servidor CrystalTides SMP Java 1.21+.',
    },
    en: {
      title: 'Java 1.21+ news and patch notes | CrystalTides SMP',
      description: 'Read the latest news, patches and events for CrystalTides SMP Java 1.21+.',
    },
  },
  '/rules': {
    es: {
      title: 'Reglamento Oficial y Normas de Convivencia | CrystalTides SMP',
      description:
        'Consulta el reglamento oficial de CrystalTides SMP Java 1.21+. Normas sobre PvP, construcciones, fair play y convivencia comunitaria.',
    },
    en: {
      title: 'Official server rules | CrystalTides SMP',
      description:
        'Read the CrystalTides SMP Java 1.21+ rules for PvP, building, fair play and community conduct.',
    },
  },
  '/donors': {
    es: {
      title: 'Donadores y Rangos Exclusivos | CrystalTides SMP',
      description:
        'Conoce la lista de donadores de CrystalTides SMP y apoya el mantenimiento del servidor para obtener rangos y beneficios únicos.',
    },
    en: {
      title: 'Supporters and exclusive ranks | CrystalTides SMP',
      description: 'Meet our supporters and help maintain CrystalTides SMP to earn unique perks.',
    },
  },
  '/contests': {
    es: {
      title: 'Concursos y Eventos en Vivo | CrystalTides SMP',
      description:
        'Participa en torneos de construcción, eventos semanales y desafíos comunitarios en CrystalTides SMP Java 1.21+.',
    },
    en: {
      title: 'Contests and live events | CrystalTides SMP',
      description:
        'Join building tournaments, weekly events and community challenges on CrystalTides SMP Java 1.21+.',
    },
  },
  '/stories': {
    es: {
      title: 'Historias, Lore y Coordenadas del Mundo | CrystalTides SMP',
      description:
        'Descubre las crónicas, biomas abisales, monumentos y coordenadas /tp del mundo de CrystalTides SMP Java 1.21+.',
    },
    en: {
      title: 'Stories, lore and world coordinates | CrystalTides SMP',
      description:
        'Explore the stories, biomes, landmarks and teleport coordinates of CrystalTides SMP Java 1.21+.',
    },
  },
  '/suggestions': {
    es: {
      title: 'Sugerencias y Encuestas de la Comunidad | CrystalTides SMP',
      description:
        'Comparte tus ideas y vota en las encuestas activas para mejorar CrystalTides SMP (Minecraft Java 1.21+).',
    },
    en: {
      title: 'Community feedback and polls | CrystalTides SMP',
      description:
        'Share ideas and vote in polls to improve CrystalTides SMP (Minecraft Java 1.21+).',
    },
  },
  '/vote': {
    es: {
      title: 'Vota por CrystalTides SMP',
      description: 'Encuentra el servidor en NameMC y apoya a la comunidad de CrystalTides SMP.',
    },
    en: {
      title: 'Vote for CrystalTides SMP',
      description: 'Find our server on NameMC and support the CrystalTides SMP community.',
    },
  },
  '/status': {
    es: {
      title: 'Estado del Servidor en Tiempo Real | CrystalTides SMP',
      description:
        'Consulta en tiempo real los jugadores conectados, latencia y estado online de CrystalTides SMP (mc.crystaltidessmp.net — Minecraft Java 1.21+).',
    },
    en: {
      title: 'Live server status | CrystalTides SMP',
      description:
        'Check player count, latency and availability for mc.crystaltidessmp.net on Minecraft Java 1.21+.',
    },
  },
  '/support': {
    es: {
      title: 'Centro de Soporte y Tickets | CrystalTides SMP',
      description:
        'Obtén ayuda del staff de CrystalTides SMP, abre un ticket de soporte técnico o apela una sanción.',
    },
    en: {
      title: 'Support center and tickets | CrystalTides SMP',
      description: 'Contact our team, open a support ticket or appeal a penalty.',
    },
  },
};
