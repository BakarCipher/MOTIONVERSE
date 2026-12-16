import {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
  type ReactNode,
  Suspense,
  lazy,
} from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { ArrowUpRight, ArrowRight, X, Menu, Orbit, VolumeX, Linkedin } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { api, send, setCsrf, type User } from '../api';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useScene } from '../store';
import type { SceneConfig } from '../shared';
const Scene = lazy(() => import('./Scene'));
export function SceneView(props: {
  config?: SceneConfig;
  interactive?: boolean;
  className?: string;
  onReady?: (canvas: HTMLCanvasElement) => void;
}) {
  return (
    <Suspense fallback={<div className="scene scene-loading">Opening dimension…</div>}>
      <Scene {...props} />
    </Suspense>
  );
}
const AuthContext = createContext<{
  user: User | null;
  loading: boolean;
  refresh: () => Promise<void>;
  logout: () => Promise<void>;
}>({ user: null, loading: true, refresh: async () => {}, logout: async () => {} });
export const useAuth = () => useContext(AuthContext);
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const client = useQueryClient();
  const refresh = useCallback(async () => {
    try {
      const result = await api('/auth/me');
      setUser(result.user);
      setCsrf(result.csrf);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    void refresh();
  }, [refresh]);
  const logout = async () => {
    await send('/auth/logout');
    setUser(null);
    setCsrf(null);
    client.clear();
  };
  return (
    <AuthContext.Provider value={{ user, loading, refresh, logout }}>
      {children}
    </AuthContext.Provider>
  );
}
const ToastContext = createContext<(message: string) => void>(() => {});
export const useToast = () => useContext(ToastContext);
export function ToastProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState('');
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => setMessage(''), 6500);
    return () => clearTimeout(t);
  }, [message]);
  return (
    <ToastContext.Provider value={setMessage}>
      {children}
      <AnimatePresence>
        {message && (
          <motion.div
            role="status"
            className="toast"
            initial={{ y: 30, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            {message}
            <button aria-label="Dismiss notification" onClick={() => setMessage('')}>
              <X size={16} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </ToastContext.Provider>
  );
}
export function Arrow({ diagonal = false }: { diagonal?: boolean }) {
  return diagonal ? <ArrowUpRight size={18} /> : <ArrowRight size={18} />;
}
export function ButtonLink({
  to,
  children,
  secondary = false,
  className = '',
}: {
  to: string;
  children: ReactNode;
  secondary?: boolean;
  className?: string;
}) {
  return (
    <Link to={to} className={`button ${secondary ? 'secondary' : ''} ${className}`}>
      {children}
      <Arrow diagonal />
    </Link>
  );
}
export function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <div className="eyebrow">
      <span />
      {children}
    </div>
  );
}
export function PageIntro({
  number,
  title,
  description,
}: {
  number: string;
  title: string;
  description?: string;
}) {
  return (
    <div className="page-intro">
      <Eyebrow>{number} / MOTIONVERSE</Eyebrow>
      <h1>{title}</h1>
      {description && <p>{description}</p>}
    </div>
  );
}
export function ErrorMessage({ error }: { error: unknown }) {
  return error ? (
    <p className="error" role="alert">
      {error instanceof Error ? error.message : String(error)}
    </p>
  ) : null;
}
export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>;
}
export function useContent() {
  return useQuery({
    queryKey: ['content'],
    queryFn: () => api<any[]>('/content'),
    retry: 1,
    staleTime: 30000,
  });
}
export function useSection(id: string, fallback: { title: string; body: string }) {
  const { data } = useContent();
  return data?.find((c) => c.id === id) ?? fallback;
}
export function Header() {
  const [open, setOpen] = useState(false);
  const { user } = useAuth();
  const location = useLocation();
  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, []);
  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="header">
        <Link className="brand" to="/" aria-label="Motionverse home">
          <Orbit size={26} strokeWidth={1.4} />
          MOTIONVERSE<sup>®</sup>
        </Link>
        <nav aria-label="Main navigation" className="desktop-nav">
          <NavLink to="/worlds">Explore worlds</NavLink>
          <NavLink to="/projects">Selected work</NavLink>
          <NavLink to="/studio">The studio</NavLink>
        </nav>
        <div className="header-right">
          <Link className="header-lab" to="/lab">
            Material lab <ArrowUpRight size={14} />
          </Link>
          <Link
            className="account-link"
            to={user ? '/workspace' : '/login'}
            aria-label={user ? 'Your workspace' : 'Sign in'}
          >
            <span className="status-dot" />
            {user ? 'Workspace' : 'Sign in'}
          </Link>
          <button
            className="menu-toggle"
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
            onClick={() => setOpen(!open)}
          >
            {open ? <X /> : <Menu />}
          </button>
        </div>
      </header>
      <AnimatePresence>
        {open && (
          <motion.nav
            className="full-menu"
            aria-label="Mobile navigation"
            initial={{ clipPath: 'inset(0 0 100% 0)' }}
            animate={{ clipPath: 'inset(0 0 0 0)' }}
            exit={{ clipPath: 'inset(0 0 100% 0)' }}
          >
            {[
              ['/worlds', 'Explore worlds'],
              ['/projects', 'Selected work'],
              ['/lab', 'Material lab'],
              ['/studio', 'The studio'],
              ['/services', 'Services'],
              ['/contact', 'Let’s talk'],
              [user ? '/workspace' : '/login', user ? 'Workspace' : 'Sign in'],
            ].map(([to, label], i) => (
              <Link key={to} to={to}>
                <small>0{i + 1}</small>
                {label}
                <Arrow />
              </Link>
            ))}
          </motion.nav>
        )}
      </AnimatePresence>
    </>
  );
}
export function Footer() {
  const quality = useScene((s) => s.quality),
    setQuality = useScene((s) => s.setQuality);
  const social = useSection('social', { title: 'Find us elsewhere', body: '' });
  const links = social.body
    .split('\n')
    .map((line: string) => line.split('|').map((v) => v.trim()))
    .filter(([label, url]: string[]) => label && /^https:\/\//.test(url ?? ''));
  const section = useSection('footer', {
    title: 'Beyond the ordinary.',
    body: 'An independent exploration of art, technology, and what comes next.',
  });
  return (
    <footer>
      <div className="footer-top">
        <div>
          <Eyebrow>THE NEXT DIMENSION STARTS WITH A CONVERSATION</Eyebrow>
          <Link to="/contact" className="footer-cta">
            Let’s make
            <br />
            <em>something move.</em>
            <ArrowUpRight />
          </Link>
          <p className="footer-description">{section.body}</p>
          {links.length > 0 && (
            <div className="social-links" aria-label={social.title}>
              {links.map(([label, url]: string[]) => (
                <a key={url} href={url} target="_blank" rel="noopener noreferrer">
                  {label} ↗
                </a>
              ))}
            </div>
          )}
        </div>
        <div className="footer-links">
          <Link to="/worlds">Explore worlds</Link>
          <Link to="/lab">Material lab</Link>
          <Link to="/services">Our services</Link>
          <Link to="/studio">About the studio</Link>
          <Link to="/contact">Start a project</Link>
        </div>
      </div>
      <div className="footer-bottom">
        <Link className="brand" to="/">
          MOTIONVERSE<sup>®</sup>
        </Link>
        <span>
          © {new Date().getFullYear()} / {section.title}
          <span className="developer-credit">
            <span>
              Crafted by <strong>BakarCipher</strong>
            </span>
            <span className="developer-credit-divider" aria-hidden="true" />
            <a
              className="developer-profile"
              href="https://www.linkedin.com/in/bakarcipher/"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="BakarCipher on LinkedIn (opens in a new tab)"
            >
              <Linkedin size={13} aria-hidden="true" />
              <span>LinkedIn</span>
              <ArrowUpRight size={11} aria-hidden="true" />
            </a>
          </span>
        </span>
        <label className="quality">
          Graphics{' '}
          <select
            aria-label="Graphics quality"
            value={quality}
            onChange={(e) => setQuality(e.target.value as any)}
          >
            {['Auto', 'Low', 'Medium', 'High'].map((q) => (
              <option key={q}>{q}</option>
            ))}
          </select>
        </label>
        <span className="sound-label">
          <VolumeX size={13} /> Sound off by design
        </span>
      </div>
    </footer>
  );
}
