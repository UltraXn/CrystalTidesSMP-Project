import { lazy } from 'react';
import { createBrowserRouter, RouterProvider } from 'react-router';
import { MotionConfig, LazyMotion, domAnimation } from 'framer-motion';
import LazyWrapper from './components/Utils/LazyWrapper';
import { SidebarProvider } from './context/SidebarContext';
import RootLayout from './components/Layout/RootLayout';
import StatusSkeleton from './components/Home/skeletons/StatusSkeleton';
import {
  AccountSkeleton,
  AdminSkeleton,
  ArticleSkeleton,
  AuthSkeleton,
  CreateThreadSkeleton,
  ForumCategorySkeleton,
  ForumSkeleton,
  ForumThreadSkeleton,
  GachaSkeleton,
  LauncherSkeleton,
  MapSkeleton,
  NotFoundSkeleton,
  NoticeSkeleton,
  ProfileSkeleton,
  RankingsSkeleton,
  SupportSkeleton,
  TicketSkeleton,
  VoteSkeleton,
  WikiSkeleton,
} from './components/Skeletons/PageSkeletons';
import { LANDING_SECTIONS } from './config/landingSections';
import { FEATURES } from './config/features';

// Static Pages
import Home from './pages/Home';

// Lazy Pages
const Login = lazy(() => import('./pages/Login'));
const Register = lazy(() => import('./pages/Register'));
const RegisterSuccess = lazy(() => import('./pages/RegisterSuccess'));
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'));
const ResetPassword = lazy(() => import('./pages/ResetPassword'));
const Verify = lazy(() => import('./pages/Verify'));
const Maintenance = lazy(() => import('./pages/Maintenance'));
const NotFound = lazy(() => import('./pages/NotFound'));
const ComingSoonPage = lazy(() => import('./pages/ComingSoonPage'));

const PublicProfile = lazy(() => import('./pages/PublicProfile'));
const Account = lazy(() => import('./pages/Account'));
const Gacha = lazy(() => import('./pages/Gacha'));
const AdminPanel = lazy(() => import('./pages/AdminPanel'));
const MapPage = lazy(() => import('./pages/Map'));
const Status = lazy(() => import('./pages/Status'));

// Forum Lazy
const Forum = lazy(() => import('./pages/Forum'));
const ForumCategory = lazy(() => import('./pages/ForumCategory'));
const ForumThread = lazy(() => import('./pages/ForumThread'));
const CreateThread = lazy(() => import('./pages/CreateThread'));

// Support Lazy
const Support = lazy(() => import('./pages/Support'));
const TicketDetail = lazy(() => import('./pages/TicketDetail'));
const PolicyPage = lazy(() => import('./pages/PolicyPage'));
const Wiki = lazy(() => import('./pages/Wiki'));
const LauncherPage = lazy(() => import('./pages/LauncherPage'));
const NewsArticle = lazy(() => import('./pages/NewsArticle'));
const Vote = lazy(() => import('./pages/Vote'));
const Rankings = lazy(() => import('./pages/Rankings'));

const router = createBrowserRouter([
  {
    path: '/',
    element: <RootLayout />,
    errorElement: (
      <LazyWrapper fallback={<NoticeSkeleton />}>
        <NotFound />
      </LazyWrapper>
    ),
    children: [
      {
        // The landing stays mounted while the path moves between its sections
        element: <Home />,
        children: [
          { index: true, element: null },
          ...LANDING_SECTIONS.map((path) => ({ path, element: null })),
        ],
      },

      {
        path: 'u/:username',
        element: (
          <LazyWrapper fallback={<ProfileSkeleton />}>
            <PublicProfile />
          </LazyWrapper>
        ),
      },
      {
        path: 'account',
        element: (
          <LazyWrapper minHeight="80vh" fallback={<AccountSkeleton />}>
            <Account />
          </LazyWrapper>
        ),
      },
      {
        path: 'login',
        element: (
          <LazyWrapper fallback={<AuthSkeleton />}>
            <Login />
          </LazyWrapper>
        ),
      },
      {
        path: 'forgot-password',
        element: (
          <LazyWrapper fallback={<AuthSkeleton fields={1} />}>
            <ForgotPassword />
          </LazyWrapper>
        ),
      },
      {
        path: 'reset-password',
        element: (
          <LazyWrapper fallback={<AuthSkeleton />}>
            <ResetPassword />
          </LazyWrapper>
        ),
      },
      {
        path: 'register',
        element: (
          <LazyWrapper fallback={<AuthSkeleton fields={4} />}>
            <Register />
          </LazyWrapper>
        ),
      },
      {
        path: 'register/success',
        element: (
          <LazyWrapper fallback={<AuthSkeleton fields={0} />}>
            <RegisterSuccess />
          </LazyWrapper>
        ),
      },
      {
        path: 'gacha',
        element: (
          <LazyWrapper fallback={<GachaSkeleton />}>
            {FEATURES.gacha ? <Gacha /> : <ComingSoonPage titleKey="coming_soon.gacha" />}
          </LazyWrapper>
        ),
      },
      {
        path: 'admin',
        element: (
          <LazyWrapper minHeight="80vh" fallback={<AdminSkeleton />}>
            <AdminPanel />
          </LazyWrapper>
        ),
      },

      {
        path: 'forum',
        element: (
          <LazyWrapper fallback={<ForumSkeleton />}>
            <Forum />
          </LazyWrapper>
        ),
      },
      {
        path: 'forum/create',
        element: (
          <LazyWrapper fallback={<CreateThreadSkeleton />}>
            <CreateThread />
          </LazyWrapper>
        ),
      },
      {
        path: 'forum/:id',
        element: (
          <LazyWrapper fallback={<ForumCategorySkeleton />}>
            <ForumCategory />
          </LazyWrapper>
        ),
      },
      {
        path: 'forum/thread/:id',
        element: (
          <LazyWrapper fallback={<ForumThreadSkeleton />}>
            <ForumThread />
          </LazyWrapper>
        ),
      },
      {
        path: 'forum/thread/:type/:id',
        element: (
          <LazyWrapper fallback={<ForumThreadSkeleton />}>
            <ForumThread />
          </LazyWrapper>
        ),
      },
      {
        path: 'map',
        element: (
          <LazyWrapper fallback={<MapSkeleton />}>
            {FEATURES.map ? <MapPage /> : <ComingSoonPage titleKey="coming_soon.map" />}
          </LazyWrapper>
        ),
      },
      {
        path: 'status',
        element: (
          <LazyWrapper fallback={<StatusSkeleton />}>
            <Status />
          </LazyWrapper>
        ),
      },

      {
        path: 'support',
        element: (
          <LazyWrapper fallback={<SupportSkeleton />}>
            <Support />
          </LazyWrapper>
        ),
      },
      {
        path: 'support/:id',
        element: (
          <LazyWrapper fallback={<TicketSkeleton />}>
            <TicketDetail />
          </LazyWrapper>
        ),
      },
      {
        path: 'policies/:slug',
        element: (
          <LazyWrapper fallback={<ArticleSkeleton />}>
            <PolicyPage />
          </LazyWrapper>
        ),
      },
      {
        path: 'wiki',
        element: (
          <LazyWrapper fallback={<WikiSkeleton />}>
            <Wiki />
          </LazyWrapper>
        ),
      },
      {
        path: 'wiki/:slug',
        element: (
          <LazyWrapper fallback={<WikiSkeleton />}>
            <Wiki />
          </LazyWrapper>
        ),
      },
      {
        path: 'about-redesign',
        element: (
          <LazyWrapper fallback={<NoticeSkeleton />}>
            <ComingSoonPage titleKey="coming_soon.launcher_demo" />
          </LazyWrapper>
        ),
      },
      {
        path: 'launcher',
        element: (
          <LazyWrapper fallback={<LauncherSkeleton />}>
            <LauncherPage />
          </LazyWrapper>
        ),
      },

      {
        path: 'verify',
        element: (
          <LazyWrapper fallback={<NoticeSkeleton />}>
            {FEATURES.minecraftLink ? (
              <Verify />
            ) : (
              <ComingSoonPage titleKey="coming_soon.minecraft_link" />
            )}
          </LazyWrapper>
        ),
      },
      {
        path: 'maintenance',
        element: (
          <LazyWrapper fallback={<NoticeSkeleton />}>
            <Maintenance />
          </LazyWrapper>
        ),
      },

      {
        path: 'news/:slug',
        element: (
          <LazyWrapper fallback={<ArticleSkeleton image />}>
            <NewsArticle />
          </LazyWrapper>
        ),
      },
      {
        path: 'vote',
        element: (
          <LazyWrapper fallback={<VoteSkeleton />}>
            <Vote />
          </LazyWrapper>
        ),
      },
      {
        path: 'rankings',
        element: (
          <LazyWrapper fallback={<RankingsSkeleton />}>
            {FEATURES.rankings ? <Rankings /> : <ComingSoonPage titleKey="coming_soon.rankings" />}
          </LazyWrapper>
        ),
      },

      {
        path: '*',
        element: (
          <LazyWrapper fallback={<NotFoundSkeleton />}>
            <NotFound />
          </LazyWrapper>
        ),
      },
    ],
  },
]);

export default function App() {
  return (
    <LazyMotion features={domAnimation}>
      <MotionConfig reducedMotion="user">
        <SidebarProvider>
          <RouterProvider router={router} />
        </SidebarProvider>
      </MotionConfig>
    </LazyMotion>
  );
}
