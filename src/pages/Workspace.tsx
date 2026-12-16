import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowUpRight, Copy, Trash2, Pencil, LogOut, Bell, Check } from 'lucide-react';
import { api, send } from '../api';
import { useAuth, useToast, PageIntro, ErrorMessage, Empty, ButtonLink } from '../components/UI';
export default function Workspace() {
  const { user, loading, logout, refresh } = useAuth();
  const client = useQueryClient();
  const toast = useToast();
  const [tab, setTab] = useState('Overview');
  const [edit, setEdit] = useState<any>(null);
  const [rename, setRename] = useState('');
  const query = useQuery({
    queryKey: ['workspace', user?.id],
    queryFn: () => api('/workspace'),
    enabled: !!user,
  });
  const run = async (fn: () => Promise<unknown>, message: string) => {
    try {
      await fn();
      await client.invalidateQueries({ queryKey: ['workspace'] });
      await client.invalidateQueries({ queryKey: ['presets'] });
      toast(message);
    } catch (e) {
      toast((e as Error).message);
    }
  };
  if (loading) return <div className="page section">Opening your workspace…</div>;
  if (!user) return <Navigate to="/login" replace />;
  const data = query.data;
  const tabs = [
    'Overview',
    'Presets',
    'Favorites',
    'Snapshots',
    'Inquiries',
    'Notifications',
    'Settings',
  ];
  const remove = (p: any) => run(() => send(`/presets/${p.id}`, {}, 'DELETE'), 'Preset deleted.');
  const renamePreset = (p: any) => {
    setEdit(p);
    setRename(p.name);
  };
  return (
    <div className="workspace-layout">
      <aside className="workspace-nav">
        <span className="mono">YOUR CREATIVE SPACE</span>
        <h2>{user.name}</h2>
        {tabs.map((t) => (
          <button className={tab === t ? 'active' : ''} key={t} onClick={() => setTab(t)}>
            {t}
            {t === 'Notifications' && data?.notifications.some((n: any) => !n.read) && (
              <span className="status-dot" />
            )}
          </button>
        ))}
        {user.role !== 'USER' && (
          <Link to="/admin">
            Administration
            <ArrowUpRight size={16} />
          </Link>
        )}
        <button onClick={() => run(logout, 'Signed out.')}>
          <LogOut size={15} /> Sign out
        </button>
      </aside>
      <div className="workspace-main">
        <PageIntro
          number="WORKSPACE"
          title={tab === 'Overview' ? `Welcome, ${user.name.split(' ')[0]}.` : tab}
          description={
            tab === 'Overview' ? 'Your ideas, experiments, and next possibilities.' : undefined
          }
        />
        <ErrorMessage error={query.error} />
        {query.isLoading && <p>Loading your workspace…</p>}
        {data && (
          <>
            {tab === 'Overview' && (
              <>
                <div className="stat-grid">
                  {[
                    ['Saved presets', data.presets.length],
                    ['Favorite worlds', data.favorites.length],
                    ['Scene captures', data.snapshots.length],
                    ['Your inquiries', data.inquiries.length],
                  ].map(([name, value]) => (
                    <div className="stat-card" key={name}>
                      <span>{name}</span>
                      <strong>{value}</strong>
                    </div>
                  ))}
                </div>
                <div className="workspace-welcome">
                  <h2>
                    A little curiosity
                    <br />
                    goes a long way.
                  </h2>
                  <ButtonLink to="/lab">Start a new experiment</ButtonLink>
                </div>
                <h3>Recent activity</h3>
                {data.activity.length ? (
                  data.activity.map((a: any) => (
                    <div key={a.id} className="activity-row">
                      <span>{a.type.replaceAll('_', ' ').toLowerCase()}</span>
                      <time>{new Date(a.createdAt).toLocaleString()}</time>
                    </div>
                  ))
                ) : (
                  <Empty>Your next exploration starts here.</Empty>
                )}
              </>
            )}
            {tab === 'Presets' && (
              <>
                <ButtonLink to="/lab">Create a preset</ButtonLink>
                <div className="preset-grid">
                  {data.presets.map((p: any) => (
                    <article className="saved-preset" key={p.id}>
                      <div
                        className="preset-preview"
                        style={{ '--preset-color': p.config.color } as any}
                      >
                        <span />
                      </div>
                      <small>{p.config.world.replaceAll('-', ' ')}</small>
                      <h3>{p.name}</h3>
                      <div className="inline-actions">
                        <Link className="text-link" to={`/lab?preset=${p.id}`}>
                          Open
                          <ArrowUpRight size={14} />
                        </Link>
                        <button
                          className="icon-button"
                          aria-label={`Rename ${p.name}`}
                          onClick={() => renamePreset(p)}
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          className="icon-button"
                          aria-label={`Duplicate ${p.name}`}
                          onClick={() =>
                            run(
                              () => send('/presets', { name: `${p.name} copy`, config: p.config }),
                              'Preset duplicated.',
                            )
                          }
                        >
                          <Copy size={15} />
                        </button>
                        <button
                          className="icon-button danger"
                          aria-label={`Delete ${p.name}`}
                          onClick={() => void remove(p)}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
                {!data.presets.length && <Empty>Your first saved experiment belongs here.</Empty>}
              </>
            )}
            {tab === 'Favorites' && (
              <div className="list-cards">
                {data.favorites.map((f: any) => (
                  <article className="list-card" key={f.id}>
                    <div>
                      <h3>{f.world.title}</h3>
                      <p>{f.world.description}</p>
                    </div>
                    <Link to={`/worlds/${f.worldId}`} className="text-link">
                      Enter world
                      <ArrowUpRight size={16} />
                    </Link>
                    <button
                      className="icon-button"
                      aria-label={`Remove ${f.world.title} favorite`}
                      onClick={() =>
                        run(
                          () => send(`/favorites/${f.worldId}`, {}, 'DELETE'),
                          'Favorite removed.',
                        )
                      }
                    >
                      <Trash2 size={16} />
                    </button>
                  </article>
                ))}
                {!data.favorites.length && (
                  <Empty>Favorite a world while exploring to find it here.</Empty>
                )}
              </div>
            )}
            {tab === 'Snapshots' && (
              <div className="snapshot-grid">
                {data.snapshots.map((s: any) => (
                  <article key={s.id}>
                    <img
                      src={s.image}
                      alt={`Scene capture from ${new Date(s.createdAt).toLocaleDateString()}`}
                    />
                    <div className="inline-actions">
                      <a className="text-link" download="motionverse-scene.png" href={s.image}>
                        Download PNG
                      </a>
                      <button
                        className="icon-button"
                        aria-label="Delete snapshot"
                        onClick={() =>
                          run(() => send(`/snapshots/${s.id}`, {}, 'DELETE'), 'Snapshot deleted.')
                        }
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </article>
                ))}
                {!data.snapshots.length && (
                  <Empty>Capture a scene in the material lab to keep it here.</Empty>
                )}
              </div>
            )}
            {tab === 'Inquiries' && (
              <>
                <ButtonLink to="/contact">Start a conversation</ButtonLink>
                {data.inquiries.map((i: any) => (
                  <article className="inquiry-card" key={i.id}>
                    <div className="card-meta">
                      <span className="tag">{i.status}</span>
                      <time>{new Date(i.createdAt).toLocaleDateString()}</time>
                    </div>
                    <h3>{i.projectType}</h3>
                    <p>{i.description}</p>
                    <small>
                      {i.budget} / {i.timeline}
                    </small>
                    {i.responses.map((r: any) => (
                      <div className="response" key={r.id}>
                        <strong>Motionverse studio</strong>
                        <p>{r.body}</p>
                        <small>{new Date(r.createdAt).toLocaleString()}</small>
                      </div>
                    ))}
                  </article>
                ))}
                {!data.inquiries.length && (
                  <Empty>Your project conversations will appear here.</Empty>
                )}
              </>
            )}
            {tab === 'Notifications' && (
              <div className="list-cards">
                {data.notifications.map((n: any) => (
                  <article className={`list-card ${n.read ? 'read' : ''}`} key={n.id}>
                    <Bell size={18} />
                    <div>
                      <p>{n.message}</p>
                      <small>{new Date(n.createdAt).toLocaleString()}</small>
                    </div>
                    {!n.read && (
                      <button
                        className="icon-button"
                        aria-label="Mark notification read"
                        onClick={() =>
                          run(() => send(`/notifications/${n.id}`, {}, 'PATCH'), 'Marked as read.')
                        }
                      >
                        <Check size={18} />
                      </button>
                    )}
                  </article>
                ))}
                {!data.notifications.length && <Empty>You’re all caught up.</Empty>}
              </div>
            )}
            {tab === 'Settings' && (
              <div className="settings-forms">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const name = String(new FormData(e.currentTarget).get('name'));
                    void run(async () => {
                      await send('/profile', { name }, 'PATCH');
                      await refresh();
                    }, 'Profile updated.');
                  }}
                >
                  <h2>Profile</h2>
                  <label>
                    Your name
                    <input
                      name="name"
                      defaultValue={user.name}
                      required
                      minLength={2}
                      maxLength={100}
                    />
                  </label>
                  <label>
                    Email
                    <input value={user.email} disabled />
                  </label>
                  <button className="button small">Save profile</button>
                </form>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const values = Object.fromEntries(new FormData(e.currentTarget));
                    void run(async () => {
                      await send('/profile/password', values);
                      await refresh();
                    }, 'Password updated. Sign in again with your new password.');
                  }}
                >
                  <h2>Security</h2>
                  <label>
                    Current password
                    <input
                      name="current"
                      type="password"
                      required
                      autoComplete="current-password"
                    />
                  </label>
                  <label>
                    New password
                    <input
                      name="password"
                      type="password"
                      minLength={12}
                      maxLength={128}
                      required
                      autoComplete="new-password"
                    />
                  </label>
                  <button className="button secondary small">
                    Update password & revoke sessions
                  </button>
                </form>
              </div>
            )}
          </>
        )}
        {edit && (
          <div className="modal-backdrop">
            <form
              className="modal"
              onSubmit={(e) => {
                e.preventDefault();
                void run(
                  () => send(`/presets/${edit.id}`, { name: rename, config: edit.config }, 'PATCH'),
                  'Preset renamed.',
                );
                setEdit(null);
              }}
            >
              <h2>Rename experiment</h2>
              <label>
                Preset name
                <input
                  autoFocus
                  value={rename}
                  onChange={(e) => setRename(e.target.value)}
                  required
                  maxLength={100}
                />
              </label>
              <div className="inline-actions">
                <button className="button small">Save name</button>
                <button
                  type="button"
                  className="button secondary small"
                  onClick={() => setEdit(null)}
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
