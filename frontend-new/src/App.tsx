import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter as Router,
  Routes, Route, Navigate, useLocation } from 'react-router-dom';
import CssBaseline from '@mui/material/CssBaseline';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from './features/auth/context/AuthContext';
import ProtectedRoute from './features/auth/components/ProtectedRoute';
import GuestRoute from './features/auth/components/GuestRoute';
import { I18nProvider } from './contexts/I18nProvider';
import CircularProgress from '@mui/material/CircularProgress';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import RTLProvider from './contexts/RTLContext';
import ToastProvider from './components/common/Toast';
import LanguageSuggestionDialog from './components/common/LanguageSuggestionDialog';
import ThemeModeProvider from './contexts/ThemeModeContext';
import { I18nextProvider } from 'react-i18next';
import i18n from './i18n';
import { useTranslation } from 'react-i18next';
import IndexRouter from './features/home/components/IndexRouter';

// Admin Pages
const AdminUsers = lazy(() => import('./features/admin/pages/AdminUsers'));
const AdminSmsPage = lazy(() => import('./features/admin/pages/AdminSmsPage'));
const AdminEmailPage = lazy(() => import('./features/admin/pages/AdminEmailPage'));
const AdminLoginLogs = lazy(() => import('./features/admin/pages/AdminLoginLogs'));
const AdminGuestSessions = lazy(() => import('./features/admin/pages/AdminGuestSessions'));
const AdminAuditLogs = lazy(() => import('./features/admin/pages/AdminAuditLogs'));

// Lazy-loaded feature components
const Settings = lazy(() => import('./features/users/components/Settings')); 
const UserProfilePage = lazy(() => import('./features/users/pages/UserProfilePage'));
const PlansPage = lazy(() => import('./features/users/pages/PlansPage'));
const NetworkPage = lazy(() => import('./features/network/pages/NetworkPage'));
const InboxPage = lazy(() => import('./features/inbox/pages/InboxPage'));
const PostFeed = lazy(() => import('./features/posts/components/PostFeed'));
const CreatePost = lazy(() => import('./features/posts/components/CreatePost'));
const PostDetails = lazy(() => import('./features/posts/components/PostDetails'));
const EditPost = lazy(() => import('./features/posts/components/EditPost'));
const BookmarksPage = lazy(() => import('./features/posts/pages/BookmarksPage'));
const ContentList = lazy(() => import('./features/pages/ContentList'));
const CreateProject = lazy(() => import('./features/projects/components/CreateProject'));
const ProjectDetail = lazy(() => import('./features/projects/components/ProjectDetail'));
const EditProject = lazy(() => import('./features/projects/components/EditProject'));

const CreateActivity = lazy(() => import('./features/activities/pages/CreateActivity'));
const ActivityDetails = lazy(() => import('./features/activities/components/ActivityDetails'));
const EditActivity = lazy(() => import('./features/activities/components/EditActivity'));

const CreateResource = lazy(() => import('./features/resources/pages/CreateResource'));
const _ResourceList = lazy(() => import('./features/resources/components/ResourceList'));
const ResourceDetails = lazy(() => import('./features/resources/components/ResourceDetails'));
const EditResource = lazy(() => import('./features/resources/components/EditResource'));
const ResourcesUpload = lazy(() => import('./features/resources/pages/ResourcesUpload'));
const Marketplace = lazy(() => import('./features/resources/pages/Marketplace'));
const Home = lazy(() => import('./features/home/components/Home')); 
import ErrorBoundary from './features/home/components/ErrorBoundary';
const MessagingPage = lazy(() => import('./features/messaging/pages/MessagingPage'));
const SearchPage = lazy(() => import('./features/search/pages/SearchPage'));
const Documentation = lazy(() => import('./features/pages/Documentation'));
const HelpCenter = lazy(() => import('./features/pages/HelpCenter'));
const GettingStartedPage = lazy(() => import('./features/pages/documentation/GettingStartedPage'));
const ApiDocPage = lazy(() => import('./features/pages/documentation/ApiDocPage'));
const ProjectsDocPage = lazy(() => import('./features/pages/documentation/ProjectsDocPage'));
const ActivitiesDocPage = lazy(() => import('./features/pages/documentation/ActivitiesDocPage'));
const ResourcesDocPage = lazy(() => import('./features/pages/documentation/ResourcesDocPage'));
const UsersDocPage = lazy(() => import('./features/pages/documentation/UsersDocPage'));
const PrivacyPolicy = lazy(() => import('./features/pages/PrivacyPolicy'));
const TermsOfResource = lazy(() => import('./features/pages/TermsOfResource'));
const CookiePolicy = lazy(() => import('./features/pages/CookiePolicy'));
const APIReference = lazy(() => import('./features/pages/APIReference'));
const Unauthorized = lazy(() => import('./features/pages/Unauthorized'));
const AIPage = lazy(() => import('./features/ai/pages/AIPage'));
const LandingPage = lazy(() => import('./components/LandingPage'));
const Login = lazy(() => import('./features/auth/components/Login'));
const Register = lazy(() => import('./features/auth/components/Register'));
const ForgotPassword = lazy(() => import('./features/auth/components/ForgotPassword'));
const ChangePassword = lazy(() => import('./features/auth/components/ChangePassword'));
const OtpVerifyPage = lazy(() => import('./features/auth/components/OtpVerifyPage'));
const MFASetup = lazy(() => import('./features/auth/components/MFASetup'));
const ExplorePage = lazy(() => import('./features/posts/pages/ExplorePage'));
const EntityAutocomplete = lazy(() => import('./components/common/EntityAutocomplete'));
const MainLayout = lazy(() => import('./components/layout/MainLayout'));

const SuspenseLoader = () => (
  <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
    <CircularProgress />
  </Box>
);

const ScrollRestoration = () => {
  const { pathname } = useLocation();

  useEffect(() => {
    const saveScroll = () => {
      try {
        sessionStorage.setItem(`scroll-${pathname}`, String(window.scrollY));
      } catch (e) {
        // sessionStorage not available
      }
    };

    const restoreScroll = () => {
      try {
        const savedScroll = sessionStorage.getItem(`scroll-${pathname}`);
        if (savedScroll !== null) {
          window.scrollTo(0, Number(savedScroll));
        } else {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      } catch (e) {
        // sessionStorage not available
      }
    };

    const handleScroll = () => {
      saveScroll();
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('beforeunload', saveScroll);
    window.addEventListener('pagehide', saveScroll);

    if (document.readyState === 'complete') {
      restoreScroll();
    } else {
      window.addEventListener('load', restoreScroll, { once: true });
    }

    return () => {
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('beforeunload', saveScroll);
      window.removeEventListener('pagehide', saveScroll);
      saveScroll();
    };
  }, [pathname]);

  return null;
};

const EntityAutocompleteTestPage = () => {
  const { t } = useTranslation();
  return (
    <Box sx={{ p: 4, maxWidth: 600, mx: 'auto' }}>
      <Typography variant="h4" sx={{ mb: 3 }}>{t('entity_autocomplete_demo')}</Typography>
      <Suspense fallback={<SuspenseLoader />}>
        <EntityAutocomplete entityType="user" onSelect={() => {}} allowCreate showAllOnFocus />
      </Suspense>
    </Box>
  );
};

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
      staleTime: 1000 * 60 * 5,
      gcTime: 1000 * 60 * 10,
    },
  },
});


function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeModeProvider>
        <CssBaseline />
        <I18nextProvider i18n={i18n}>
          <I18nProvider>
            <RTLProvider>
              <ToastProvider>
                <Router future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
                  <ScrollRestoration />
                    <AuthProvider>
                    <LanguageSuggestionDialog />
                    <Routes>
              {/* Public Routes */}
              <Route path="/" element={
                <Suspense fallback={<SuspenseLoader />}>
                  <IndexRouter>
                    <LandingPage />
                  </IndexRouter>
                </Suspense>
              } />
              <Route path="/login" element={
                <Suspense fallback={<SuspenseLoader />}>
                  <Login />
                </Suspense>
              } />
              <Route path="/register" element={
                <Suspense fallback={<SuspenseLoader />}>
                  <Register />
                </Suspense>
              } />
              <Route path="/verify-otp" element={
                <Suspense fallback={<SuspenseLoader />}>
                  <OtpVerifyPage />
                </Suspense>
              } />
              <Route path="/forgot-password" element={
                <Suspense fallback={<SuspenseLoader />}>
                  <ForgotPassword />
                </Suspense>
              } />
              <Route path="/change-password" element={
                <Suspense fallback={<SuspenseLoader />}>
                  <ChangePassword />
                </Suspense>
              } />
              <Route path="/terms" element={
                <Suspense fallback={<SuspenseLoader />}>
                  <TermsOfResource />
                </Suspense>
              } />
              <Route path="/explore" element={
                <GuestRoute>
                  <Suspense fallback={<SuspenseLoader />}>
                    <ExplorePage />
                  </Suspense>
                </GuestRoute>
              } />


              <Route
                element={
                  <GuestRoute>
                    <Suspense fallback={<SuspenseLoader />}>
                      <MainLayout />
                    </Suspense>
                  </GuestRoute>
                }
              >
                <Route path="/home" element={
                  <Suspense fallback={<SuspenseLoader />}>
                    <Home />
                  </Suspense>
                } />

                {/* Admin Routes */}
                <Route path="/admin/users" element={
                  <ProtectedRoute requiredRoles={['admin']}>
                    <Suspense fallback={<SuspenseLoader />}>
                      <AdminUsers />
                    </Suspense>
                  </ProtectedRoute>
                } />
                <Route path="/admin/login-logs" element={
                  <ProtectedRoute requiredRoles={['admin']}>
                    <Suspense fallback={<SuspenseLoader />}>
                      <AdminLoginLogs />
                    </Suspense>
                  </ProtectedRoute>
                } />
                <Route path="/admin/audit-logs" element={
                  <ProtectedRoute requiredRoles={['admin']}>
                    <Suspense fallback={<SuspenseLoader />}>
                      <AdminAuditLogs />
                    </Suspense>
                  </ProtectedRoute>
                } />
                <Route path="/admin/guest-sessions" element={
                  <ProtectedRoute requiredRoles={['admin']}>
                    <Suspense fallback={<SuspenseLoader />}>
                      <AdminGuestSessions />
                    </Suspense>
                  </ProtectedRoute>
                } />
                <Route path="/admin/sms" element={
                  <ProtectedRoute requiredRoles={['admin']}>
                    <Suspense fallback={<SuspenseLoader />}>
                      <AdminSmsPage />
                    </Suspense>
                  </ProtectedRoute>
                } />
                <Route path="/admin/email" element={
                  <ProtectedRoute requiredRoles={['admin']}>
                    <Suspense fallback={<SuspenseLoader />}>
                      <AdminEmailPage />
                    </Suspense>
                  </ProtectedRoute>
                } />

                {/* User Routes */}
                <Route path="/profile" element={
                  <Suspense fallback={<SuspenseLoader />}>
                    <ProtectedRoute>
                      <UserProfilePage />
                    </ProtectedRoute>
                  </Suspense>
                } />
                <Route path="/plans" element={
                  <Suspense fallback={<SuspenseLoader />}>
                    <ProtectedRoute>
                      <PlansPage />
                    </ProtectedRoute>
                  </Suspense>
                } />
                <Route path="/settings" element={
                  <Suspense fallback={<SuspenseLoader />}>
                    <ProtectedRoute>
                      <Settings />
                    </ProtectedRoute>
                  </Suspense>
                } />
                <Route path="/users/:id" element={
                  <Suspense fallback={<SuspenseLoader />}>
                    <ProtectedRoute>
                      <UserProfilePage />
                    </ProtectedRoute>
                  </Suspense>
                } />
                <Route path="/network" element={
                  <Suspense fallback={<SuspenseLoader />}>
                    <ProtectedRoute>
                      <NetworkPage />
                    </ProtectedRoute>
                  </Suspense>
                } />
                <Route path="/inbox" element={
                  <Suspense fallback={<SuspenseLoader />}>
                    <ProtectedRoute>
                      <InboxPage />
                    </ProtectedRoute>
                  </Suspense>
                } />
                <Route path="/userinput" element={
                  <Suspense fallback={<SuspenseLoader />}>
                    <EntityAutocompleteTestPage />
                  </Suspense>
                } />

                {/* Posts Routes */}
                <Route path="/feed" element={
                  <ErrorBoundary>
                    <Suspense fallback={<SuspenseLoader />}>
                      <PostFeed />
                    </Suspense>
                  </ErrorBoundary>
                } />
                <Route path="/posts" element={
                  <ErrorBoundary>
                    <Suspense fallback={<SuspenseLoader />}>
                      <PostFeed />
                    </Suspense>
                  </ErrorBoundary>
                } />
                <Route path="/posts/create" element={
                  <Suspense fallback={<SuspenseLoader />}>
                    <ProtectedRoute>
                      <CreatePost />
                    </ProtectedRoute>
                  </Suspense>
                } />
                <Route path="/posts/:id" element={
                  <Suspense fallback={<SuspenseLoader />}>
                    <PostDetails />
                  </Suspense>
                } />
                <Route path="/posts/:id/edit" element={
                  <Suspense fallback={<SuspenseLoader />}>
                    <ProtectedRoute>
                      <EditPost />
                    </ProtectedRoute>
                  </Suspense>
                } />
                <Route path="/bookmarks" element={
                  <Suspense fallback={<SuspenseLoader />}>
                    <ProtectedRoute>
                      <BookmarksPage />
                    </ProtectedRoute>
                  </Suspense>
                } />

                {/* Projects Routes */}
                <Route path="/projects" element={
                  <Suspense fallback={<SuspenseLoader />}>
                    <ContentList />
                  </Suspense>
                } />
                <Route path="/projects/create" element={
                  <Suspense fallback={<SuspenseLoader />}>
                    <ProtectedRoute>
                      <CreateProject />
                    </ProtectedRoute>
                  </Suspense>
                } />
                <Route path="/projects/:id" element={
                  <Suspense fallback={<SuspenseLoader />}>
                    <ProjectDetail />
                  </Suspense>
                } />
                <Route path="/projects/:id/edit" element={
                  <Suspense fallback={<SuspenseLoader />}>
                    <ProtectedRoute>
                      <EditProject />
                    </ProtectedRoute>
                  </Suspense>
                } />

                {/* Activities Routes */}
                <Route path="/activities" element={
                  <Suspense fallback={<SuspenseLoader />}>
                    <ContentList />
                  </Suspense>
                } />
                <Route path="/activities/:id" element={
                  <Suspense fallback={<SuspenseLoader />}>
                    <ActivityDetails />
                  </Suspense>
                } />
                <Route path="/activities/:id/edit" element={
                  <Suspense fallback={<SuspenseLoader />}>
                    <ProtectedRoute>
                      <EditActivity />
                    </ProtectedRoute>
                  </Suspense>
                } />
                <Route path="/activities/create" element={
                  <Suspense fallback={<SuspenseLoader />}>
                    <ProtectedRoute>
                      <CreateActivity />
                    </ProtectedRoute>
                  </Suspense>
                } />

                {/* Resources Routes */}
                <Route path="/resources" element={
                  <Suspense fallback={<SuspenseLoader />}>
                    <ContentList />
                  </Suspense>
                } />
                <Route path="/resources/create" element={
                  <Suspense fallback={<SuspenseLoader />}>
                    <ProtectedRoute>
                      <CreateResource />
                    </ProtectedRoute>
                  </Suspense>
                } />
                <Route path="/resources/:id" element={
                  <Suspense fallback={<SuspenseLoader />}>
                    <ResourceDetails />
                  </Suspense>
                } />
                <Route path="/resources/:id/edit" element={
                  <Suspense fallback={<SuspenseLoader />}>
                    <ProtectedRoute>
                      <EditResource />
                    </ProtectedRoute>
                  </Suspense>
                } />
                <Route path="/resources/upload" element={
                  <Suspense fallback={<SuspenseLoader />}>
                    <ProtectedRoute>
                      <ResourcesUpload />
                    </ProtectedRoute>
                  </Suspense>
                } />
                <Route path="/marketplace" element={
                  <Suspense fallback={<SuspenseLoader />}>
                    <Marketplace />
                  </Suspense>
                } />

                {/* Messaging Routes */}
                <Route path="/messages" element={
                  <Suspense fallback={<SuspenseLoader />}>
                    <ProtectedRoute>
                      <MessagingPage />
                    </ProtectedRoute>
                  </Suspense>
                } />
                <Route path="/messages/conversations/:conversationId" element={
                  <Suspense fallback={<SuspenseLoader />}>
                    <ProtectedRoute>
                      <MessagingPage />
                    </ProtectedRoute>
                  </Suspense>
                } />

                {/* ManageSearchRounded Routes */}
                <Route path="/search" element={
                  <Suspense fallback={<SuspenseLoader />}>
                    <SearchPage />
                  </Suspense>
                } />

                 {/* Pages Routes */}
                 <Route path="/help" element={
                  <Suspense fallback={<SuspenseLoader />}>
                    <HelpCenter />
                  </Suspense>
                } />
                 <Route path="/privacy" element={
                  <Suspense fallback={<SuspenseLoader />}>
                    <PrivacyPolicy />
                  </Suspense>
                } />
                 <Route path="/cookies" element={
                  <Suspense fallback={<SuspenseLoader />}>
                    <CookiePolicy />
                  </Suspense>
                } />
                 <Route path="/documentation" element={
                  <Suspense fallback={<SuspenseLoader />}>
                    <Documentation />
                  </Suspense>
                } />
                 <Route path="/documentation/getting-started" element={
                  <Suspense fallback={<SuspenseLoader />}>
                    <GettingStartedPage />
                  </Suspense>
                } />
                 <Route path="/documentation/api" element={
                  <Suspense fallback={<SuspenseLoader />}>
                    <ApiDocPage />
                  </Suspense>
                } />
                 <Route path="/documentation/projects" element={
                  <Suspense fallback={<SuspenseLoader />}>
                    <ProjectsDocPage />
                  </Suspense>
                } />
                 <Route path="/documentation/activities" element={
                  <Suspense fallback={<SuspenseLoader />}>
                    <ActivitiesDocPage />
                  </Suspense>
                } />
                 <Route path="/documentation/resources" element={
                  <Suspense fallback={<SuspenseLoader />}>
                    <ResourcesDocPage />
                  </Suspense>
                } />
                 <Route path="/documentation/users" element={
                  <Suspense fallback={<SuspenseLoader />}>
                    <UsersDocPage />
                  </Suspense>
                } />
                 <Route path="/api" element={
                  <Suspense fallback={<SuspenseLoader />}>
                    <APIReference />
                  </Suspense>
                } />
                 <Route path="/ai" element={
                  <Suspense fallback={<SuspenseLoader />}>
                    <AIPage />
                  </Suspense>
                } />
               </Route>

               <Route path="/unauthorized" element={
                 <GuestRoute>
                   <Suspense fallback={<SuspenseLoader />}>
                     <Unauthorized />
                   </Suspense>
                 </GuestRoute>
               } />

                {/* MFA Setup (Protected) */}
               <Route path="/mfa-setup" element={
                 <ProtectedRoute>
                   <Suspense fallback={<SuspenseLoader />}>
                     <MFASetup />
                   </Suspense>
                 </ProtectedRoute>
               } />

               {/* Catch all */}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </AuthProvider>
        </Router>
      </ToastProvider>
    </RTLProvider>
  </I18nProvider>
</I18nextProvider>
    </ThemeModeProvider>
  </QueryClientProvider>
  );
}

export default App;

