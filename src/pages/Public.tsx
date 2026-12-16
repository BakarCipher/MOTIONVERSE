import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowDown, ArrowUpRight, MoveUpRight, Plus, Search, Heart } from 'lucide-react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { api, send, ApiError } from '../api';
import { defaults, worlds, demoProjects, categories } from '../shared';
import {
  ButtonLink,
  Eyebrow,
  PageIntro,
  SceneView,
  ErrorMessage,
  Empty,
  useAuth,
  useToast,
  useSection,
} from '../components/UI';
gsap.registerPlugin(ScrollTrigger);

function WorldArt({ world, index = 0 }: { world: string; index?: number }) {
  return (
    <div className={`world-art art-${world}`} aria-hidden="true">
      <div className="art-grid" />
      {world === 'chromatic-core' ? (
        <div className="art-knot">
          <i />
          <i />
          <i />
        </div>
      ) : world === 'cosmic-drift' ? (
        <>
          <div className="art-planet" />
          <div className="art-orbit" />
        </>
      ) : world === 'digital-terrain' ? (
        <div className="art-terrain" />
      ) : world === 'liquid-dimension' ? (
        <div className="art-liquid" />
      ) : (
        <div className="art-particles" />
      )}
      <span className="art-cross">+</span>
      <span className="art-id">MV—0{index + 1}</span>
    </div>
  );
}
export function Home() {
  const liveWorlds = useQuery({
    queryKey: ['worlds'],
    queryFn: () => api<any[]>('/worlds'),
    retry: 1,
  });
  const root = useRef<HTMLDivElement>(null);
  const hero = useSection('hero', {
    title: 'Beyond the Dimensions.',
    body: 'We create at the intersection of imagination and technology. Step into a new dimension of digital experiences.',
  });
  const projects = useQuery({
    queryKey: ['projects'],
    queryFn: () => api<any[]>('/projects'),
    retry: 1,
  });
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const ctx = gsap.context(() => {
      gsap.from('.hero-line > span', {
        yPercent: 110,
        duration: 1.4,
        stagger: 0.15,
        ease: 'power4.out',
      });
      gsap.utils.toArray<HTMLElement>('[data-reveal]').forEach((el) =>
        gsap.from(el, {
          y: 45,
          opacity: 0,
          duration: 0.9,
          scrollTrigger: { trigger: el, start: 'top 90%', once: true },
        }),
      );
      gsap.to('.hero-scene', {
        yPercent: 15,
        ease: 'none',
        scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: 1 },
      });
    }, root);
    return () => ctx.revert();
  }, []);
  const title =
    hero.title === 'Beyond the Dimensions.' ? (
      <>
        <span className="hero-line">
          <span>Beyond the</span>
        </span>
        <span className="hero-line">
          <span className="gradient-text">Dimensions.</span>
        </span>
      </>
    ) : (
      <span className="hero-line">
        <span>{hero.title}</span>
      </span>
    );
  return (
    <div ref={root}>
      <section className="hero">
        <div className="hero-scene">
          <SceneView />
        </div>
        <div className="hero-coordinate">
          INDEPENDENT CREATIVE STUDIO
          <br />
          ART × TECHNOLOGY × POSSIBILITY
        </div>
        <div className="hero-copy">
          <Eyebrow>A NEW PERSPECTIVE ON DIGITAL</Eyebrow>
          <h1>{title}</h1>
          <p>{hero.body}</p>
          <ButtonLink to="/worlds">Enter the experience</ButtonLink>
        </div>
        <div className="hero-object-label">
          <span className="status-dot" /> LIVE RENDER / CHROMATIC CORE
          <small>Move your cursor. Shift your perspective.</small>
        </div>
        <div className="hero-bottom">
          <a href="#dimensions" className="scroll-link">
            <span className="scroll-capsule">
              <ArrowDown size={13} />
            </span>
            SCROLL TO DISCOVER
          </a>
          <span>
            DESIGNED TO BE EXPLORED.
            <br />
            BUILT TO BE EXPERIENCED.
          </span>
          <span className="hero-index">
            01 <i>/</i> 05
          </span>
        </div>
        <div className="hero-side">REAL-TIME POSSIBILITIES — EST. 2026</div>
      </section>
      <div className="manifesto-strip">
        <span>REAL-TIME 3D</span>
        <Plus />
        <span>CREATIVE DEVELOPMENT</span>
        <Plus />
        <span>IMMERSIVE EXPERIENCES</span>
        <Plus />
        <span>DIGITAL EXPLORATION</span>
        <Plus />
      </div>
      <section className="section worlds-section" id="dimensions">
        <div className="section-heading" data-reveal>
          <div>
            <Eyebrow>01 / EXPLORE THE UNKNOWN</Eyebrow>
            <h2>
              Different worlds.
              <br />
              <em>Infinite possibilities.</em>
            </h2>
          </div>
          <div>
            <p>
              Five original dimensions. Each with its own language of light, form, and motion.
              Choose where your curiosity takes you.
            </p>
            <Link to="/worlds" className="text-link">
              Explore all worlds <ArrowUpRight size={16} />
            </Link>
          </div>
        </div>
        <div className="world-strip">
          {(liveWorlds.data ?? worlds).map((w, i) => (
            <Link className="world-card" key={w.id} to={`/worlds/${w.id}`} data-reveal>
              <WorldArt world={w.id} index={i} />
              <div className="card-meta">
                <span className="mono">
                  0{i + 1} / {w.label ?? worlds.find((x) => x.id === w.id)?.label}
                </span>
                <ArrowUpRight size={17} />
              </div>
              <h3>{w.title}</h3>
              <p>{w.description}</p>
            </Link>
          ))}
        </div>
      </section>
      <section className="section selected-section">
        <div className="section-heading" data-reveal>
          <div>
            <Eyebrow>02 / SELECTED EXPLORATIONS</Eyebrow>
            <h2>
              Ideas made
              <br />
              <em>extraordinary.</em>
            </h2>
          </div>
          <ButtonLink to="/projects" secondary>
            View all projects
          </ButtonLink>
        </div>
        <div className="project-grid">
          {(projects.data ?? demoProjects)
            .filter((p: any) => p.featured)
            .slice(0, 2)
            .map((p: any, i: number) => (
              <Link key={p.slug} className="project-card" to={`/projects/${p.slug}`} data-reveal>
                <WorldArt world={p.world} index={i} />
                <div className="project-caption">
                  <div>
                    <small>ORIGINAL DEMONSTRATION / {p.category.toUpperCase()}</small>
                    <h3>{p.title}</h3>
                  </div>
                  <span className="circle-arrow">
                    <ArrowUpRight />
                  </span>
                </div>
              </Link>
            ))}
        </div>
      </section>
      <section className="lab-teaser section" data-reveal>
        <div className="lab-teaser-visual">
          <div className="material-sphere" />
          <div className="swatches">
            <i />
            <i />
            <i />
            <i />
          </div>
          <span className="mono">YOUR IMAGINATION. YOUR MATERIAL.</span>
        </div>
        <div>
          <Eyebrow>03 / THE MATERIAL LAB</Eyebrow>
          <h2>
            Make it
            <br />
            <em>your own.</em>
          </h2>
          <p>
            A playground for the possibilities. Shape, light, and transform a live 3D scene. Save
            your experiments. Take your vision with you.
          </p>
          <ButtonLink to="/lab">Open the material lab</ButtonLink>
          <div className="feature-chips">
            <span>REAL-TIME EDITING</span>
            <span>JSON EXPORT</span>
            <span>SCENE CAPTURE</span>
          </div>
        </div>
      </section>
      <section className="section studio-teaser" data-reveal>
        <Eyebrow>04 / BEHIND THE EXPERIENCE</Eyebrow>
        <h2>
          Artists at heart.
          <br />
          Technologists by nature.
          <br />
          <em>Curious, always.</em>
        </h2>
        <div className="studio-teaser-bottom">
          <span className="studio-mark">
            m<span>v</span>
            <sup>®</sup>
          </span>
          <p>
            We believe the most memorable digital experiences live where disciplines meet. We bring
            design, code, and motion together to make the unexpected feel inevitable.
          </p>
          <Link to="/studio" className="text-link">
            Meet the studio <ArrowUpRight size={16} />
          </Link>
        </div>
      </section>
    </div>
  );
}
export function Worlds() {
  const query = useQuery({ queryKey: ['worlds'], queryFn: () => api<any[]>('/worlds'), retry: 1 });
  return (
    <div className="page section">
      <PageIntro
        number="01"
        title="Choose your dimension."
        description="Five original real-time worlds. No downloads. Just curiosity."
      />
      <ErrorMessage error={query.error} />
      <div className="worlds-grid">
        {(query.data ?? worlds).map((w: any, i: number) => (
          <Link className="world-card" key={w.id} to={`/worlds/${w.id}`}>
            <WorldArt world={w.id} index={i} />
            <div className="card-meta">
              <span className="mono">0{i + 1} / INTERACTIVE WORLD</span>
              <ArrowUpRight size={18} />
            </div>
            <h2>{w.title}</h2>
            <p>{w.description}</p>
          </Link>
        ))}
      </div>
      {query.data?.length === 0 && <Empty>No worlds are published yet.</Empty>}
    </div>
  );
}
export function World() {
  const { id } = useParams();
  const world = worlds.find((w) => w.id === id);
  const { user } = useAuth();
  const toast = useToast();
  const [favorite, setFavorite] = useState(false);
  const [amplitude, setAmplitude] = useState<number>();
  const [formation, setFormation] = useState<'sphere' | 'galaxy' | 'wave'>();
  useEffect(() => {
    setAmplitude(undefined);
    setFormation(undefined);
  }, [id]);
  const query = useQuery({ queryKey: ['worlds'], queryFn: () => api<any[]>('/worlds'), retry: 1 });
  useEffect(() => {
    if (world) void send('/events', { type: 'WORLD_VIEW', target: id }).catch(() => {});
  }, [id, world]);
  useEffect(() => {
    if (user)
      api<any[]>('/favorites')
        .then((f) => setFavorite(f.some((x) => x.worldId === id)))
        .catch(() => {});
  }, [id, user]);
  if (!world) return <NotFound />;
  const published = query.data?.find((w) => w.id === id);
  if (query.data && !published) return <NotFound />;
  const config = {
    ...defaults,
    ...published?.config,
    world: world.id,
    color: published?.config.color ?? world.color,
    amplitude: amplitude ?? published?.config.amplitude ?? defaults.amplitude,
    formation: formation ?? published?.config.formation ?? defaults.formation,
  };
  const toggle = async () => {
    try {
      await send(`/favorites/${id}`, {}, favorite ? 'DELETE' : 'POST');
      setFavorite(!favorite);
      toast(favorite ? 'Removed from favorites.' : 'World saved to your favorites.');
    } catch (e) {
      toast((e as Error).message);
    }
  };
  return (
    <div className="world-page">
      <SceneView key={id} config={config} interactive />
      <div className="world-overlay">
        <Eyebrow>WORLD 0{worlds.indexOf(world) + 1} / LIVE EXPERIENCE</Eyebrow>
        <h1>{published?.title ?? world.title}</h1>
        <p>{published?.description ?? world.description}</p>
        <div className="inline-actions">
          <ButtonLink to={`/lab?world=${id}`}>Customize this world</ButtonLink>
          <button
            className={`icon-button ${favorite ? 'is-favorite' : ''}`}
            aria-label={favorite ? 'Remove favorite' : 'Favorite world'}
            onClick={toggle}
          >
            <Heart fill={favorite ? 'currentColor' : 'none'} />
          </button>
        </div>
      </div>
      <div className="world-controls glass">
        <span className="mono">DRAG TO ORBIT · SCROLL TO ZOOM · CLICK TO ROTATE</span>
        {['digital-terrain', 'liquid-dimension'].includes(id!) && (
          <label>
            Amplitude{' '}
            <input
              aria-label="World amplitude"
              type="range"
              min="0"
              max="2"
              step=".01"
              value={config.amplitude}
              onChange={(e) => setAmplitude(+e.target.value)}
            />
          </label>
        )}
        {id === 'particle-universe' && (
          <label>
            Formation{' '}
            <select value={config.formation} onChange={(e) => setFormation(e.target.value as any)}>
              <option value="galaxy">Galaxy</option>
              <option value="sphere">Sphere</option>
              <option value="wave">Wave</option>
            </select>
          </label>
        )}
        <Link className="text-link" to="/worlds">
          All worlds <ArrowUpRight size={15} />
        </Link>
      </div>
    </div>
  );
}
export function Projects() {
  const query = useQuery({
    queryKey: ['projects'],
    queryFn: () => api<any[]>('/projects'),
    retry: 1,
  });
  const [category, setCategory] = useState('All');
  const [search, setSearch] = useState('');
  const list = (query.data ?? demoProjects).filter(
    (p: any) =>
      (category === 'All' || p.category === category) &&
      `${p.title} ${p.description}`.toLowerCase().includes(search.toLowerCase()),
  );
  return (
    <div className="page section">
      <PageIntro
        number="02"
        title="An ongoing exploration."
        description="Original demonstration projects from the intersection of art and technology. No fictional clients. Just experiments in possibility."
      />
      <div className="filter-bar">
        <div className="filters">
          {['All', ...categories].map((c) => (
            <button
              key={c}
              className={c === category ? 'active' : ''}
              onClick={() => setCategory(c)}
            >
              {c}
            </button>
          ))}
        </div>
        <label className="search">
          <Search size={16} />
          <input
            placeholder="Search projects"
            aria-label="Search projects"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
      </div>
      <ErrorMessage error={query.error} />
      <div className="project-grid">
        {list.map((p: any, i: number) => (
          <Link key={p.slug} to={`/projects/${p.slug}`} className="project-card">
            <WorldArt world={p.world} index={i} />
            <div className="project-caption">
              <div>
                <small>{p.category} / ORIGINAL DEMONSTRATION</small>
                <h2>{p.title}</h2>
              </div>
              <ArrowUpRight />
            </div>
          </Link>
        ))}
      </div>
      {!list.length && <Empty>No projects match your search.</Empty>}
    </div>
  );
}
export function Project() {
  const { slug } = useParams();
  const q = useQuery({
    queryKey: ['project', slug],
    queryFn: () => api(`/projects/${slug}`),
    retry: 1,
  });
  const list = useQuery({
    queryKey: ['projects'],
    queryFn: () => api<any[]>('/projects'),
    retry: 1,
  });
  const project =
    q.data ??
    (q.error instanceof ApiError && q.error.status === 404
      ? undefined
      : demoProjects.find((p) => p.slug === slug));
  useEffect(() => {
    if (project) void send('/events', { type: 'PROJECT_VIEW', target: slug }).catch(() => {});
  }, [slug, !!project]);
  if (!project)
    return q.isLoading ? <div className="page section">Loading project…</div> : <NotFound />;
  return (
    <div className="page">
      <div className="section">
        <PageIntro
          number="PROJECT / ORIGINAL DEMONSTRATION"
          title={project.title}
          description={project.description}
        />
        <div className="project-detail-scene">
          <SceneView
            config={{ ...defaults, world: project.world, color: project.color }}
            interactive
          />
        </div>
        <div className="project-story">
          <div>
            <Eyebrow>CREATIVE PROCESS</Eyebrow>
            <h2>Behind the form.</h2>
          </div>
          <div>
            <p>{project.process}</p>
            <div className="feature-chips">
              {project.technologies.map((t: string) => (
                <span key={t}>{t}</span>
              ))}
            </div>
            <ButtonLink to={`/worlds/${project.world}`}>Enter the experience</ButtonLink>
          </div>
        </div>
        {project.media?.length > 0 && (
          <div className="media-gallery">
            {project.media.map((m: any) => (
              <div key={m.id}>
                {m.asset.mime.startsWith('image/') ? (
                  <img src={`/uploads/${m.asset.filename}`} alt={m.asset.name} />
                ) : m.asset.mime.startsWith('video/') ? (
                  <video src={`/uploads/${m.asset.filename}`} controls preload="metadata" />
                ) : (
                  <a className="button secondary" href={`/uploads/${m.asset.filename}`} download>
                    Download {m.asset.name}
                  </a>
                )}
              </div>
            ))}
          </div>
        )}
        <h2>Keep exploring.</h2>
        <div className="related-projects">
          {(list.data ?? demoProjects)
            .filter((p) => p.slug !== slug)
            .slice(0, 3)
            .map((p) => (
              <Link className="related-card" to={`/projects/${p.slug}`} key={p.slug}>
                <WorldArt world={p.world} />
                <h3>
                  {p.title}
                  <ArrowUpRight size={18} />
                </h3>
              </Link>
            ))}
        </div>
      </div>
    </div>
  );
}
export function Studio() {
  const content = useSection('studio', {
    title: 'Curiosity is our creative engine.',
    body: 'Motionverse is an independent creative technology studio exploring new possibilities in real-time 3D, motion, and digital experiences.',
  });
  return (
    <div className="page section">
      <PageIntro number="04" title={content.title} description={content.body} />
      <div className="studio-banner">
        <SceneView config={{ ...defaults, geometry: 'icosahedron', color: '#F472B6' }} />
        <span>DESIGN / CODE / MOTION</span>
      </div>
      <div className="project-story">
        <h2>
          Small studio.
          <br />
          <em>Expansive thinking.</em>
        </h2>
        <div>
          <p>
            We work where design becomes an experience. Every world in Motionverse is an original,
            procedural experiment built with code, without external model dependencies.
          </p>
          <p>
            Our approach is collaborative, considered, and relentlessly curious. We care about how
            things feel, how they work, and the details that connect the two.
          </p>
          <ButtonLink to="/services">What we do</ButtonLink>
        </div>
      </div>
    </div>
  );
}
export function Services() {
  const section = useSection('services', {
    title: 'From an idea to another dimension.',
    body: 'Creative development · WebGL & 3D experiences · Motion design · Interactive websites · Digital experience design',
  });
  return (
    <div className="page section">
      <PageIntro number="05" title={section.title} description={section.body} />
      <div className="services-list">
        {[
          [
            'Creative development',
            'From exploratory prototypes to complete digital products. Thoughtful engineering with a creative point of view.',
          ],
          [
            'WebGL & 3D experiences',
            'Original worlds, product configurators, and interactive real-time installations.',
          ],
          [
            'Motion design',
            'Expressive animation systems that give digital experiences a distinct personality.',
          ],
          [
            'Interactive websites',
            'Responsive, accessible websites that reward exploration and make complex ideas feel effortless.',
          ],
          [
            'Digital experience design',
            'Strategy, interfaces, and visual systems built around the people who use them.',
          ],
        ].map(([title, body], i) => (
          <Link
            to={`/contact?type=${encodeURIComponent(title)}`}
            className="service-row"
            key={title}
          >
            <small>0{i + 1}</small>
            <h2>{title}</h2>
            <p>{body}</p>
            <MoveUpRight />
          </Link>
        ))}
      </div>
    </div>
  );
}
export function Contact() {
  const { user } = useAuth();
  const [error, setError] = useState<unknown>();
  const [busy, setBusy] = useState(false);
  const [confirmation, setConfirmation] = useState('');
  const content = useSection('contact', {
    title: 'Have something in mind?',
    body: 'Tell us about your next dimension.',
  });
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const data = Object.fromEntries(new FormData(e.currentTarget));
      const result = await send('/inquiries', data);
      setConfirmation(result.id);
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="page section contact-page">
      <div>
        <PageIntro number="06" title={content.title} description={content.body} />
        <p className="muted">
          Start a conversation about your project.
          <br />
          Share the idea, the ambition, or the question.
        </p>
        <div className="contact-note">
          <span className="status-dot" /> OPEN TO NEW POSSIBILITIES
        </div>
        {!user && (
          <p className="muted">
            <Link to="/login" className="text-link">
              Sign in
            </Link>{' '}
            before submitting to receive responses and track your inquiry in your workspace. Guest
            inquiries provide your email for follow-up.
          </p>
        )}
      </div>
      {confirmation ? (
        <div className="confirmation glass">
          <Eyebrow>TRANSMISSION RECEIVED</Eyebrow>
          <h2>
            Let’s see where
            <br />
            this takes us.
          </h2>
          <p>Your inquiry has been saved.</p>
          <span className="mono">REFERENCE / {confirmation}</span>
          <ButtonLink to={user ? '/workspace' : '/worlds'}>
            {user ? 'View inquiry history' : 'Keep exploring'}
          </ButtonLink>
          <button className="text-link" onClick={() => setConfirmation('')}>
            Submit another inquiry
          </button>
        </div>
      ) : (
        <form className="contact-form" onSubmit={submit}>
          <div className="form-grid">
            <label>
              Your name
              <input
                name="name"
                required
                minLength={2}
                maxLength={100}
                placeholder="How should we call you?"
                defaultValue={user?.name}
              />
            </label>
            <label>
              Email address
              <input
                name="email"
                type="email"
                required
                placeholder="you@example.com"
                defaultValue={user?.email}
              />
            </label>
          </div>
          <label>
            What are you thinking?
            <select
              name="projectType"
              defaultValue={
                new URLSearchParams(location.search).get('type') ?? 'WebGL & 3D experiences'
              }
            >
              {[
                'WebGL & 3D experiences',
                'Creative development',
                'Motion design',
                'Interactive websites',
                'Digital experience design',
                'Something else',
              ].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
          <div className="form-grid">
            <label>
              Estimated budget
              <select name="budget">
                <option>Let’s discuss</option>
                <option>$2,000–$5,000</option>
                <option>$5,000–$15,000</option>
                <option>$15,000+</option>
              </select>
            </label>
            <label>
              Expected timeline
              <select name="timeline">
                <option>Flexible</option>
                <option>1–2 months</option>
                <option>3–6 months</option>
                <option>6+ months</option>
              </select>
            </label>
          </div>
          <label>
            Tell us about your project
            <textarea
              name="description"
              required
              minLength={20}
              maxLength={10000}
              rows={5}
              placeholder="The idea. The challenge. The possibilities. (At least 20 characters)"
            />
          </label>
          <ErrorMessage error={error} />
          <button className="button" disabled={busy}>
            {busy ? 'Sending…' : 'Send project inquiry'}
            <ArrowUpRight size={18} />
          </button>
          <small className="muted">Your information is used only to discuss your inquiry.</small>
        </form>
      )}
    </div>
  );
}
export function NotFound() {
  return (
    <section className="not-found">
      <span className="not-found-number">404</span>
      <Eyebrow>COORDINATES UNKNOWN</Eyebrow>
      <h1>
        A dimension
        <br />
        yet to be discovered.
      </h1>
      <p>You’ve drifted beyond the map. Let’s find your way back.</p>
      <ButtonLink to="/">Return to Motionverse</ButtonLink>
    </section>
  );
}
