import type { Config } from '@react-router/dev/config';

// Modo framework sin servidor: la portada se pre-genera a HTML estático al compilar
// y el resto de rutas sigue siendo SPA (nginx sirve dist/client/__spa-fallback.html).
export default {
  appDirectory: 'src',
  buildDirectory: 'dist',
  ssr: false,
  prerender: ['/'],
} satisfies Config;
