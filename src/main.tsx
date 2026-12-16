import { StrictMode, Suspense, lazy, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { AuthProvider, ToastProvider, Header, Footer } from './components/UI';
import './styles.css';
import Pointer from './components/Pointer';
const Home = lazy(() => import('./pages/Public').then((m) => ({ default: m.Home })));
const Worlds = lazy(() => import('./pages/Public').then((m) => ({ default: m.Worlds })));
const World = lazy(() => import('./pages/Public').then((m) => ({ default: m.World })));
const Projects = lazy(() => import('./pages/Public').then((m) => ({ default: m.Projects })));
const Project = lazy(() => import('./pages/Public').then((m) => ({ default: m.Project })));
const Studio = lazy(() => import('./pages/Public').then((m) => ({ default: m.Studio })));
const Services = lazy(() => import('./pages/Public').then((m) => ({ default: m.Services })));
const Contact = lazy(() => import('./pages/Public').then((m) => ({ default: m.Contact })));
const NotFound = lazy(() => import('./pages/Public').then((m) => ({ default: m.NotFound })));
const Lab = lazy(() => import('./pages/Lab'));
const Auth = lazy(() => import('./pages/Auth'));
const Workspace = lazy(() => import('./pages/Workspace'));
const Admin = lazy(() => import('./pages/Admin'));
const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } },
});
function Shell() {
  const location = useLocation();
  const fullscreen = location.pathname === '/lab' || location.pathname.startsWith('/worlds/');
  const privatePage = /^\/(workspace|admin|login|register|forgot-password|reset-password)/.test(
    location.pathname,
  );
  useEffect(() => {
    window.scrollTo(0, 0);
    document.title = `MOTIONVERSE® — ${location.pathname === '/' ? 'Beyond the Dimensions' : location.pathname.split('/').filter(Boolean).join(' / ').replaceAll('-', ' ')}`;
  }, [location.pathname]);
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    gsap.registerPlugin(ScrollTrigger);
    const lenis = new Lenis({ duration: 1.1, anchors: true });
    lenis.on('scroll', ScrollTrigger.update);
    const tick = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(tick);
    return () => {
      gsap.ticker.remove(tick);
      lenis.destroy();
    };
  }, []);
  return (
    <>
      <Pointer />
      <Header />
      <main id="main" tabIndex={-1}>
        <Suspense
          fallback={
            <div className="route-loading">
              <span className="status-dot" /> Opening your next dimension…
            </div>
          }
        >
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/worlds" element={<Worlds />} />
            <Route path="/worlds/:id" element={<World />} />
            <Route path="/lab" element={<Lab />} />
            <Route path="/projects" element={<Projects />} />
            <Route path="/projects/:slug" element={<Project />} />
            <Route path="/studio" element={<Studio />} />
            <Route path="/services" element={<Services />} />
            <Route path="/contact" element={<Contact />} />
            {['login', 'register', 'forgot-password', 'reset-password'].map((p) => (
              <Route key={p} path={`/${p}`} element={<Auth key={p} />} />
            ))}
            <Route path="/workspace" element={<Workspace />} />
            <Route path="/admin" element={<Admin />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </main>
      {!fullscreen && !privatePage && <Footer />}
    </>
  );
}
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <ToastProvider>
          <BrowserRouter>
            <Shell />
          </BrowserRouter>
        </ToastProvider>
      </AuthProvider>
    </QueryClientProvider>
  </StrictMode>,
);
