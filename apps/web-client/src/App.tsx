import { lazy } from 'react';
import { createBrowserRouter, RouterProvider } from 'react-router';
import { MotionConfig, LazyMotion, domAnimation } from 'framer-motion';
import LazyWrapper from './components/Utils/LazyWrapper';
import { SidebarProvider } from './context/SidebarContext';
import RootLayout from './components/Layout/RootLayout';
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
const Rules = lazy(() => import('./pages/Rules'));
const Donors = lazy(() => import('./pages/Donors'));
const Blog = lazy(() => import('./pages/Blog'));
const NewsArticle = lazy(() => import('./pages/NewsArticle'));
const Vote = lazy(() => import('./pages/Vote'));
const Rankings = lazy(() => import('./pages/Rankings'));
const Suggestions = lazy(() => import('./pages/Suggestions'));
const Contests = lazy(() => import('./pages/Contests'));
const Stories = lazy(() => import('./pages/Stories'));

const router = createBrowserRouter([
  {
    path: '/',
    element: <RootLayout />,
    errorElement: (
      <LazyWrapper>
        <NotFound />
      </LazyWrapper>
    ),
    children: [
      { index: true, element: <Home /> },

      {
        path: 'u/:username',
        element: (
          <LazyWrapper>
            <PublicProfile />
          </LazyWrapper>
        ),
      },
      {
        path: 'account',
        element: (
          <LazyWrapper minHeight="80vh">
            <Account />
          </LazyWrapper>
        ),
      },
      {
        path: 'login',
        element: (
          <LazyWrapper>
            <Login />
          </LazyWrapper>
        ),
      },
      {
        path: 'forgot-password',
        element: (
          <LazyWrapper>
            <ForgotPassword />
          </LazyWrapper>
        ),
      },
      {
        path: 'reset-password',
        element: (
          <LazyWrapper>
            <ResetPassword />
          </LazyWrapper>
        ),
      },
      {
        path: 'register',
        element: (
          <LazyWrapper>
            <Register />
          </LazyWrapper>
        ),
      },
      {
        path: 'register/success',
        element: (
          <LazyWrapper>
            <RegisterSuccess />
          </LazyWrapper>
        ),
      },
      {
        path: 'gacha',
        element: (
          <LazyWrapper>
            {FEATURES.gacha ? <Gacha /> : <ComingSoonPage titleKey="coming_soon.gacha" />}
          </LazyWrapper>
        ),
      },
      {
        path: 'admin',
        element: (
          <LazyWrapper minHeight="80vh">
            <AdminPanel />
          </LazyWrapper>
        ),
      },

      {
        path: 'forum',
        element: (
          <LazyWrapper>
            <Forum />
          </LazyWrapper>
        ),
      },
      {
        path: 'forum/create',
        element: (
          <LazyWrapper>
            <CreateThread />
          </LazyWrapper>
        ),
      },
      {
        path: 'forum/:id',
        element: (
          <LazyWrapper>
            <ForumCategory />
          </LazyWrapper>
        ),
      },
      {
        path: 'forum/thread/:id',
        element: (
          <LazyWrapper>
            <ForumThread />
          </LazyWrapper>
        ),
      },
      {
        path: 'forum/thread/:type/:id',
        element: (
          <LazyWrapper>
            <ForumThread />
          </LazyWrapper>
        ),
      },
      {
        path: 'map',
        element: (
          <LazyWrapper>
            <MapPage />
          </LazyWrapper>
        ),
      },
      {
        path: 'status',
        element: (
          <LazyWrapper>
            <Status />
          </LazyWrapper>
        ),
      },

      {
        path: 'support',
        element: (
          <LazyWrapper>
            <Support />
          </LazyWrapper>
        ),
      },
      {
        path: 'support/:id',
        element: (
          <LazyWrapper>
            <TicketDetail />
          </LazyWrapper>
        ),
      },
      {
        path: 'policies/:slug',
        element: (
          <LazyWrapper>
            <PolicyPage />
          </LazyWrapper>
        ),
      },
      {
        path: 'wiki',
        element: (
          <LazyWrapper>
            <Wiki />
          </LazyWrapper>
        ),
      },
      {
        path: 'wiki/:slug',
        element: (
          <LazyWrapper>
            <Wiki />
          </LazyWrapper>
        ),
      },
      {
        path: 'about-redesign',
        element: (
          <LazyWrapper>
            <ComingSoonPage titleKey="coming_soon.launcher_demo" />
          </LazyWrapper>
        ),
      },
      {
        path: 'launcher',
        element: (
          <LazyWrapper>
            <LauncherPage />
          </LazyWrapper>
        ),
      },

      {
        path: 'verify',
        element: (
          <LazyWrapper>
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
          <LazyWrapper>
            <Maintenance />
          </LazyWrapper>
        ),
      },

      {
        path: 'rules',
        element: (
          <div className="max-w-360 mx-auto w-full pb-16 pt-24">
            <LazyWrapper>
              <Rules />
            </LazyWrapper>
          </div>
        ),
      },
      {
        path: 'donors',
        element: (
          <div className="max-w-360 mx-auto w-full pb-16 pt-24">
            <LazyWrapper>
              <Donors />
            </LazyWrapper>
          </div>
        ),
      },
      {
        path: 'news',
        element: (
          <div className="max-w-360 mx-auto w-full pb-16 pt-24">
            <LazyWrapper>
              <Blog />
            </LazyWrapper>
          </div>
        ),
      },
      {
        path: 'news/:slug',
        element: (
          <LazyWrapper>
            <NewsArticle />
          </LazyWrapper>
        ),
      },
      {
        path: 'vote',
        element: (
          <LazyWrapper>
            <Vote />
          </LazyWrapper>
        ),
      },
      {
        path: 'rankings',
        element: (
          <LazyWrapper>
            {FEATURES.rankings ? <Rankings /> : <ComingSoonPage titleKey="coming_soon.rankings" />}
          </LazyWrapper>
        ),
      },
      {
        path: 'suggestions',
        element: (
          <div className="max-w-360 mx-auto w-full pb-16 pt-24">
            <LazyWrapper>
              <Suggestions />
            </LazyWrapper>
          </div>
        ),
      },
      {
        path: 'contests',
        element: (
          <div className="max-w-360 mx-auto w-full pb-16 pt-24">
            <LazyWrapper>
              <Contests />
            </LazyWrapper>
          </div>
        ),
      },
      {
        path: 'stories',
        element: (
          <div className="max-w-360 mx-auto w-full pb-16 pt-24">
            <LazyWrapper>
              <Stories />
            </LazyWrapper>
          </div>
        ),
      },

      {
        path: '*',
        element: (
          <LazyWrapper>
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
