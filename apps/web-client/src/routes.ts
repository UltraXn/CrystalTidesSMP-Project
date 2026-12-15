import { type RouteConfig, index, layout, route } from '@react-router/dev/routes';

// Cada archivo de página es un módulo de ruta: React Router lo divide en su propio chunk.
// Los archivos reutilizados en varias rutas necesitan un `id` único.
export default [
  layout('components/Layout/RootLayout.tsx', [
    index('pages/Home.tsx'),

    route('u/:username', 'pages/PublicProfile.tsx'),
    route('account', 'pages/Account.tsx'),
    route('login', 'pages/Login.tsx'),
    route('forgot-password', 'pages/ForgotPassword.tsx'),
    route('reset-password', 'pages/ResetPassword.tsx'),
    route('register', 'pages/Register.tsx'),
    route('register/success', 'pages/RegisterSuccess.tsx'),
    route('gacha', 'pages/Gacha.tsx'),
    route('admin', 'pages/AdminPanel.tsx'),

    route('forum', 'pages/Forum.tsx'),
    route('forum/create', 'pages/CreateThread.tsx'),
    route('forum/:id', 'pages/ForumCategory.tsx'),
    route('forum/thread/:id', 'pages/ForumThread.tsx', { id: 'forum-thread' }),
    route('forum/thread/:type/:id', 'pages/ForumThread.tsx', { id: 'forum-thread-typed' }),
    route('map', 'pages/Map.tsx'),
    route('status', 'pages/Status.tsx'),

    route('support', 'pages/Support.tsx'),
    route('support/:id', 'pages/TicketDetail.tsx'),
    route('policies/:slug', 'pages/PolicyPage.tsx'),
    route('wiki', 'pages/Wiki.tsx', { id: 'wiki' }),
    route('wiki/:slug', 'pages/Wiki.tsx', { id: 'wiki-slug' }),
    route('about-redesign', 'pages/AboutRedesign.tsx'),
    route('launcher', 'pages/LauncherPage.tsx'),

    route('verify', 'pages/Verify.tsx'),
    route('maintenance', 'pages/Maintenance.tsx'),

    // Secciones de la portada con URL propia.
    route('rules', 'pages/Home.tsx', { id: 'home-rules' }),
    route('donors', 'pages/Home.tsx', { id: 'home-donors' }),
    route('news', 'pages/Home.tsx', { id: 'home-news' }),
    route('suggestions', 'pages/Home.tsx', { id: 'home-suggestions' }),
    route('contests', 'pages/Home.tsx', { id: 'home-contests' }),
    route('stories', 'pages/Home.tsx', { id: 'home-stories' }),

    route('*', 'pages/NotFound.tsx'),
  ]),
] satisfies RouteConfig;
