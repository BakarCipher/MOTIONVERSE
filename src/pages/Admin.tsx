import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Pencil, Trash2, ArrowUpRight, Upload, X, Download } from 'lucide-react';
import { api, send, download } from '../api';
import { categories, defaults, worlds } from '../shared';
import { useAuth, useToast, PageIntro, ErrorMessage, Empty } from '../components/UI';
const tabs = [
  'Overview',
  'Creative Projects',
  '3D Worlds',
  'Material Presets',
  'Media Library',
  'Website Content',
  'Project Inquiries',
  'User Management',
  'Staff Management',
  'Analytics',
  'Reports',
  'Audit Logs',
  'Settings',
];
const resource: Record<string, string> = {
  'Creative Projects': 'projects',
  '3D Worlds': 'worlds',
  'Material Presets': 'presets',
  'Media Library': 'media',
  'Website Content': 'content',
  'Project Inquiries': 'inquiries',
  'User Management': 'users',
  'Staff Management': 'users',
  'Audit Logs': 'audit',
};
const freshProject = {
  slug: '',
  title: '',
  category: categories[0],
  description: '',
  process: '',
  technologies: ['Three.js'],
  color: '#C084FC',
  world: 'chromatic-core',
  featured: false,
  status: 'DRAFT',
};
export default function Admin() {
  const { user, loading } = useAuth();
  const toast = useToast();
  const client = useQueryClient();
  const [tab, setTab] = useState('Overview');
  const [search, setSearch] = useState('');
  const [edit, setEdit] = useState<any>(null);
  const [error, setError] = useState<unknown>();
  const [busy, setBusy] = useState(false);
  const [response, setResponse] = useState<Record<string, string>>({});
  const [activity, setActivity] = useState<any[] | null>(null);
  const r = resource[tab];
  const stats = useQuery({
    queryKey: ['admin', 'stats'],
    queryFn: () => api('/admin/stats'),
    enabled: !!user && user.role !== 'USER',
  });
  const query = useQuery({
    queryKey: ['admin', r],
    queryFn: () => api<any[]>(`/admin/${r}`),
    enabled: !!r && !!user && user.role !== 'USER',
  });
  const media = useQuery({
    queryKey: ['admin', 'media'],
    queryFn: () => api<any[]>('/admin/media'),
    enabled: tab === 'Creative Projects' && !!user && user.role !== 'USER',
  });
  const refresh = async () => {
    await client.invalidateQueries({ queryKey: ['admin'] });
    await client.invalidateQueries({ queryKey: ['projects'] });
    await client.invalidateQueries({ queryKey: ['content'] });
    await client.invalidateQueries({ queryKey: ['worlds'] });
  };
  const action = async (fn: () => Promise<any>, message: string) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
      await refresh();
      toast(message);
      return true;
    } catch (e) {
      setError(e);
      return false;
    } finally {
      setBusy(false);
    }
  };
  if (loading) return <div className="page section">Checking permissions…</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role === 'USER') return <Navigate to="/workspace" replace />;
  const allowed = tabs.filter(
    (t) =>
      user.role === 'SUPER_ADMIN' ||
      (!['User Management', 'Staff Management', 'Audit Logs', 'Settings'].includes(t) &&
        !(
          user.role === 'CREATIVE_DESIGNER' &&
          ['Website Content', 'Project Inquiries', 'Reports'].includes(t)
        )),
  );
  const list = (query.data ?? [])
    .filter((x) => JSON.stringify(x).toLowerCase().includes(search.toLowerCase()))
    .filter((x) => tab !== 'Staff Management' || x.role !== 'USER');
  const open = (item: any) => {
    setError(null);
    setEdit({
      ...item,
      config: item.config ? JSON.stringify(item.config, null, 2) : undefined,
      technologies: Array.isArray(item.technologies)
        ? item.technologies.join(', ')
        : item.technologies,
    });
  };
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const item = { ...edit };
    try {
      if (item.config) item.config = JSON.parse(item.config);
      if (typeof item.technologies === 'string')
        item.technologies = item.technologies
          .split(',')
          .map((s: string) => s.trim())
          .filter(Boolean);
      const id = item.id;
      const data: any = {};
      const keys =
        r === 'projects'
          ? Object.keys(freshProject)
          : r === 'worlds'
            ? ['title', 'description', 'config', 'status']
            : r === 'content'
              ? ['title', 'body', 'status']
              : r === 'presets'
                ? ['name', 'config']
                : id
                  ? ['name', 'role', 'active']
                  : ['name', 'email', 'password', 'role'];
      for (const k of keys) data[k] = item[k];
      const url = r === 'content' ? `/admin/content/${id}` : `/admin/${r}${id ? `/${id}` : ''}`;
      if (
        await action(
          () => send(url, data, r === 'content' ? 'PUT' : id ? 'PATCH' : 'POST'),
          'Changes saved.',
        )
      )
        setEdit(null);
    } catch (e) {
      setError(e);
    }
  };
  const exportReport = async (format: string) => {
    try {
      const me = await api('/auth/me');
      const response = await fetch(`/api/admin/reports?format=${format}`, {
        credentials: 'same-origin',
        headers: me.csrf ? { 'x-csrf-token': me.csrf } : {},
      });
      if (!response.ok) throw new Error((await response.json()).error);
      download(await response.blob(), `motionverse-report.${format}`);
      toast('Report exported from recorded application data.');
    } catch (e) {
      setError(e);
    }
  };
  const upload = async (file?: File) => {
    if (!file) return;
    const body = new FormData();
    body.set('file', file);
    await action(() => api('/admin/media', { method: 'POST', body }), 'Asset uploaded.');
  };
  return (
    <div className="workspace-layout admin-layout">
      <aside className="workspace-nav">
        <span className="mono">STUDIO CONTROL</span>
        <h2>Administration</h2>
        <span className="role-tag">{user.role.replaceAll('_', ' ')}</span>
        {allowed.map((t, i) => (
          <button
            className={tab === t ? 'active' : ''}
            key={t}
            onClick={() => {
              setTab(t);
              setSearch('');
              setError(null);
              setEdit(null);
            }}
          >
            <small>{String(i + 1).padStart(2, '0')}</small>
            {t}
          </button>
        ))}
      </aside>
      <div className="workspace-main">
        <PageIntro
          number="ADMINISTRATION"
          title={tab}
          description="Live application records. Every change has a real destination."
        />
        <ErrorMessage error={error ?? query.error} />
        {['Overview', 'Analytics'].includes(tab) && (
          <>
            <ErrorMessage error={stats.error} />
            <div className="stat-grid">
              {[
                ['Registered users', 'users'],
                ['Published projects', 'projects'],
                ['Experience views', 'views'],
                ['Saved presets', 'presets'],
                ['Project inquiries', 'inquiries'],
                ['Recorded events', 'events'],
              ].map(([name, key]) => (
                <div className="stat-card" key={key}>
                  <span>{name}</span>
                  <strong>{stats.data?.[key] ?? '—'}</strong>
                </div>
              ))}
            </div>
            <div className="analytics-chart">
              <h3>Recorded event distribution</h3>
              {stats.data?.groups.map((g: any) => (
                <div key={g.type} className="chart-row">
                  <span>{g.type.replaceAll('_', ' ')}</span>
                  <div>
                    <i
                      style={{
                        width: `${(g._count / Math.max(1, ...stats.data.groups.map((a: any) => a._count))) * 100}%`,
                      }}
                    />
                  </div>
                  <strong>{g._count}</strong>
                </div>
              ))}
              {stats.data?.groups.length === 0 && <Empty>No events have been recorded yet.</Empty>}
            </div>
            <p className="muted">
              Views count submitted application events, including repeated visits. These are not
              unique visitor or conversion statistics.
            </p>
          </>
        )}
        {r && (
          <>
            <div className="admin-toolbar">
              <input
                aria-label={`Search ${tab}`}
                placeholder={`Search ${tab.toLowerCase()}…`}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              {['projects', 'presets'].includes(r) && (
                <button
                  className="button small"
                  onClick={() =>
                    open(
                      r === 'projects'
                        ? freshProject
                        : { name: 'New default preset', config: defaults },
                    )
                  }
                >
                  <Plus size={15} />
                  Create {r === 'projects' ? 'project' : 'default preset'}
                </button>
              )}
              {r === 'content' && (
                <button
                  className="button secondary small"
                  onClick={() =>
                    open({ id: 'social', title: 'Social links', body: '', status: 'DRAFT' })
                  }
                >
                  Add social content
                </button>
              )}
              {r === 'users' && (
                <button
                  className="button small"
                  onClick={() =>
                    open({
                      name: '',
                      email: '',
                      password: '',
                      role: 'CONTENT_MANAGER',
                      active: true,
                    })
                  }
                >
                  <Plus size={15} />
                  Add account
                </button>
              )}
              {r === 'media' && (
                <label className="button small upload-button">
                  <Upload size={15} />
                  Upload asset
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,video/mp4,.glb"
                    hidden
                    onChange={(e) => {
                      void upload(e.target.files?.[0]);
                      e.target.value = '';
                    }}
                  />
                </label>
              )}
            </div>
            {query.isLoading && <p>Loading records…</p>}
            {!query.isLoading && !list.length && !query.error && (
              <Empty>No matching records yet.</Empty>
            )}
            {['projects', 'worlds', 'content', 'presets'].includes(r) && (
              <div className="admin-records">
                {list.map((item) => (
                  <article className="admin-record" key={item.id}>
                    <div>
                      <span className="mono">
                        {item.category ?? item.status ?? 'DEFAULT PRESET'}
                      </span>
                      <h3>{item.title ?? item.name}</h3>
                      <p>{item.description ?? item.body ?? item.config?.world}</p>
                    </div>
                    <div className="inline-actions">
                      <button
                        className="icon-button"
                        aria-label={`Edit ${item.title ?? item.name}`}
                        onClick={() => open(item)}
                      >
                        <Pencil size={17} />
                      </button>
                      {['projects', 'presets'].includes(r) && (
                        <button
                          className="icon-button danger"
                          aria-label={`Delete ${item.title ?? item.name}`}
                          onClick={() =>
                            void action(
                              () => send(`/admin/${r}/${item.id}`, {}, 'DELETE'),
                              'Record deleted.',
                            )
                          }
                        >
                          <Trash2 size={17} />
                        </button>
                      )}
                    </div>
                    {r === 'projects' && (
                      <details>
                        <summary>Project media ({item.media.length})</summary>
                        <div className="asset-references">
                          {item.media.map((m: any) => (
                            <div key={m.id}>
                              <span>{m.asset.name}</span>
                              <button
                                className="text-link"
                                onClick={() =>
                                  void action(
                                    () => send(`/admin/project-media/${m.id}`, {}, 'DELETE'),
                                    'Asset unlinked.',
                                  )
                                }
                              >
                                Unlink
                              </button>
                            </div>
                          ))}
                          <select
                            aria-label={`Attach media to ${item.title}`}
                            value=""
                            onChange={(e) => {
                              if (e.target.value)
                                void action(
                                  () =>
                                    send(`/admin/projects/${item.id}/media`, {
                                      assetId: e.target.value,
                                    }),
                                  'Asset linked.',
                                );
                            }}
                          >
                            <option value="">Attach uploaded asset…</option>
                            {media.data
                              ?.filter((a) => !item.media.some((m: any) => m.assetId === a.id))
                              .map((a) => (
                                <option value={a.id} key={a.id}>
                                  {a.name}
                                </option>
                              ))}
                          </select>
                        </div>
                      </details>
                    )}
                  </article>
                ))}
              </div>
            )}
            {r === 'media' && (
              <>
                <p className="muted">
                  Up to 25 MB. PNG, JPEG, WebP, MP4, or self-contained GLB. Link assets to a
                  published project to make them public. Standalone GLTF, HDR, and executable files
                  are rejected.
                </p>
                <div className="media-grid">
                  {list.map((a) => (
                    <article className="media-item" key={a.id}>
                      {a.mime.startsWith('image/') ? (
                        <img src={`/uploads/${a.filename}`} alt={a.name} />
                      ) : a.mime.startsWith('video/') ? (
                        <video src={`/uploads/${a.filename}`} controls preload="metadata" />
                      ) : (
                        <div className="asset-placeholder">GLB / 3D MODEL</div>
                      )}
                      <h3>{a.name}</h3>
                      <small>
                        {a.mime} / {(a.size / 1024).toFixed(1)} KB
                      </small>
                      <div className="inline-actions">
                        <a className="text-link" download href={`/uploads/${a.filename}`}>
                          Download
                        </a>
                        <button
                          className="icon-button danger"
                          aria-label={`Delete ${a.name}`}
                          onClick={() =>
                            void action(
                              () => send(`/admin/media/${a.id}`, {}, 'DELETE'),
                              'Asset deleted.',
                            )
                          }
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              </>
            )}
            {r === 'inquiries' &&
              list.map((i) => (
                <article className="inquiry-card" key={i.id}>
                  <div className="card-meta">
                    <span className="tag">{i.status}</span>
                    <time>{new Date(i.createdAt).toLocaleString()}</time>
                  </div>
                  <h3>
                    {i.name} / {i.projectType}
                  </h3>
                  <a className="text-link" href={`mailto:${i.email}`}>
                    {i.email}
                  </a>
                  <p>{i.description}</p>
                  <small>
                    {i.budget} / {i.timeline}
                  </small>
                  {i.responses.map((a: any) => (
                    <div className="response" key={a.id}>
                      <p>{a.body}</p>
                      <small>{new Date(a.createdAt).toLocaleString()}</small>
                    </div>
                  ))}
                  {i.userId ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        void action(
                          () => send(`/admin/inquiries/${i.id}/respond`, { body: response[i.id] }),
                          'Response sent to the user’s workspace.',
                        ).then((ok) => {
                          if (ok) setResponse({ ...response, [i.id]: '' });
                        });
                      }}
                    >
                      <label>
                        Respond in app
                        <textarea
                          required
                          maxLength={10000}
                          value={response[i.id] ?? ''}
                          onChange={(e) => setResponse({ ...response, [i.id]: e.target.value })}
                        />
                      </label>
                      <button className="button small" disabled={busy}>
                        Send response
                        <ArrowUpRight size={15} />
                      </button>
                    </form>
                  ) : (
                    <p className="muted">
                      Guest inquiry. Follow up using the email address above; in-app responses
                      require an account.
                    </p>
                  )}
                </article>
              ))}
            {r === 'users' && (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Account</th>
                      <th>Role</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {list.map((u) => (
                      <tr key={u.id}>
                        <td>
                          {u.name}
                          <small>{u.email}</small>
                        </td>
                        <td>{u.role}</td>
                        <td>{u.active ? 'Active' : 'Inactive'}</td>
                        <td>
                          <div className="inline-actions">
                            <button className="text-link" onClick={() => open(u)}>
                              Edit
                            </button>
                            <button
                              className="text-link"
                              onClick={() =>
                                void action(
                                  () => send(`/admin/users/${u.id}/sessions`, {}, 'DELETE'),
                                  'Sessions revoked.',
                                )
                              }
                            >
                              Revoke sessions
                            </button>
                            <button
                              className="text-link"
                              onClick={() =>
                                void action(
                                  async () => setActivity(await api(`/admin/activity/${u.id}`)),
                                  'Activity loaded.',
                                )
                              }
                            >
                              Activity
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {r === 'audit' && (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Timestamp</th>
                      <th>Actor</th>
                      <th>Action</th>
                      <th>Target</th>
                    </tr>
                  </thead>
                  <tbody>
                    {list.map((a) => (
                      <tr key={a.id}>
                        <td>{new Date(a.createdAt).toLocaleString()}</td>
                        <td>{a.user?.email ?? 'System'}</td>
                        <td>{a.action}</td>
                        <td>{a.target ?? '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
        {tab === 'Reports' && (
          <div className="report-cards">
            {['csv', 'pdf'].map((f) => (
              <article className="glass" key={f}>
                <Download />
                <h2>{f.toUpperCase()} report</h2>
                <p>
                  {f === 'csv'
                    ? 'Machine-readable metric counts.'
                    : 'A branded three-page report with contents, chart, and page numbers.'}
                </p>
                <button className="button small" onClick={() => void exportReport(f)}>
                  Generate {f.toUpperCase()}
                  <ArrowUpRight size={16} />
                </button>
              </article>
            ))}
          </div>
        )}
        {tab === 'Settings' && (
          <div className="settings-forms">
            <article>
              <h2>System settings</h2>
              <p>Session lifetime: 7 days. Upload limit: 25 MB. Reset links expire in one hour.</p>
              <p>
                Origin, database credentials, and reset mail delivery are configured through
                environment variables. Restart the API after changing deployment configuration.
              </p>
              <p className="muted">
                Fixed development credentials are never seeded with NODE_ENV=production. Configure
                production accounts through staff management before going live.
              </p>
            </article>
            <article>
              <h2>Database connection</h2>
              <button
                className="button secondary small"
                onClick={() =>
                  void action(() => api('/health'), 'PostgreSQL connection is healthy.')
                }
              >
                Check connection
              </button>
            </article>
          </div>
        )}
        {edit && (
          <div
            className="modal-backdrop"
            onClick={(e) => {
              if (e.target === e.currentTarget) setEdit(null);
            }}
          >
            <form className="modal admin-editor" onSubmit={save}>
              <div className="panel-heading">
                <h2>
                  {edit.id ? 'Edit' : 'Create'}{' '}
                  {r === 'users'
                    ? 'account'
                    : r === 'presets'
                      ? 'default preset'
                      : r?.replace(/s$/, '')}
                </h2>
                <button
                  type="button"
                  className="icon-button"
                  aria-label="Close editor"
                  onClick={() => setEdit(null)}
                >
                  <X />
                </button>
              </div>
              <ErrorMessage error={error} />
              {Object.keys(edit)
                .filter((k) =>
                  (
                    ({
                      projects: [
                        'slug',
                        'title',
                        'category',
                        'description',
                        'process',
                        'technologies',
                        'color',
                        'world',
                        'featured',
                        'status',
                      ],
                      worlds: ['title', 'description', 'config', 'status'],
                      content: ['id', 'title', 'body', 'status'],
                      presets: ['name', 'config'],
                      users: edit.id
                        ? ['name', 'role', 'active']
                        : ['name', 'email', 'password', 'role'],
                    })[r] ?? []
                  ).includes(k),
                )
                .map((k) => (
                  <label key={k}>
                    {k === 'config'
                      ? 'Validated scene configuration (JSON)'
                      : k.replace(/([A-Z])/g, ' $1')}
                    {typeof edit[k] === 'boolean' ? (
                      <input
                        type="checkbox"
                        checked={edit[k]}
                        onChange={(e) => setEdit({ ...edit, [k]: e.target.checked })}
                      />
                    ) : ['category', 'world', 'status', 'role'].includes(k) ? (
                      <select
                        value={edit[k]}
                        onChange={(e) => setEdit({ ...edit, [k]: e.target.value })}
                      >
                        {(k === 'category'
                          ? categories
                          : k === 'world'
                            ? worlds.map((w) => w.id)
                            : k === 'role'
                              ? ['USER', 'CONTENT_MANAGER', 'CREATIVE_DESIGNER', 'SUPER_ADMIN']
                              : ['DRAFT', 'PUBLISHED', 'ARCHIVED']
                        ).map((v) => (
                          <option key={v}>{v}</option>
                        ))}
                      </select>
                    ) : k === 'id' ? (
                      <select
                        value={edit.id}
                        onChange={(e) => setEdit({ ...edit, id: e.target.value })}
                      >
                        {['hero', 'studio', 'services', 'contact', 'footer', 'social'].map((v) => (
                          <option key={v}>{v}</option>
                        ))}
                      </select>
                    ) : ['description', 'body', 'process', 'config'].includes(k) ? (
                      <textarea
                        required={k !== 'process'}
                        rows={k === 'config' ? 14 : 4}
                        value={edit[k]}
                        onChange={(e) => setEdit({ ...edit, [k]: e.target.value })}
                      />
                    ) : (
                      <input
                        type={
                          k === 'password'
                            ? 'password'
                            : k === 'email'
                              ? 'email'
                              : k === 'color'
                                ? 'color'
                                : 'text'
                        }
                        minLength={k === 'password' ? 12 : undefined}
                        required
                        maxLength={k === 'description' ? 10000 : 1000}
                        value={edit[k] ?? ''}
                        onChange={(e) => setEdit({ ...edit, [k]: e.target.value })}
                      />
                    )}
                  </label>
                ))}
              <button className="button" disabled={busy}>
                {busy ? 'Saving…' : 'Save changes'}
                <ArrowUpRight size={16} />
              </button>
            </form>
          </div>
        )}
        {activity && (
          <div className="modal-backdrop">
            <div className="modal">
              <div className="panel-heading">
                <h2>Account activity</h2>
                <button
                  className="icon-button"
                  aria-label="Close activity"
                  onClick={() => setActivity(null)}
                >
                  <X />
                </button>
              </div>
              {activity.length ? (
                activity.map((a) => (
                  <div className="activity-row" key={a.id}>
                    <span>{a.action}</span>
                    <time>{new Date(a.createdAt).toLocaleString()}</time>
                  </div>
                ))
              ) : (
                <Empty>No audit history recorded.</Empty>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
