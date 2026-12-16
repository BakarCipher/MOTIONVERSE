import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { Download, Upload, RotateCcw, Camera, Save, X } from 'lucide-react';
import { useScene } from '../store';
import { api, send, download } from '../api';
import { configSchema, worlds, type SceneConfig } from '../shared';
import { SceneView, Eyebrow, useAuth, useToast, ErrorMessage } from '../components/UI';
export default function Lab() {
  const { config: c, set, reset, load } = useScene();
  const { user } = useAuth();
  const toast = useToast();
  const client = useQueryClient();
  const canvas = useRef<HTMLCanvasElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const [params] = useSearchParams();
  const [name, setName] = useState('Untitled experiment');
  const [selected, setSelected] = useState('');
  const [busy, setBusy] = useState(false);
  const [showPresets, setShowPresets] = useState(false);
  const presets = useQuery({
    queryKey: ['presets', user?.id],
    queryFn: () => api<any[]>('/presets'),
    enabled: !!user,
  });
  useEffect(() => {
    const world = params.get('world');
    if (world && worlds.some((w) => w.id === world) && !params.get('preset')) {
      set({ world: world as any });
      api<any[]>('/worlds')
        .then((list) => {
          const selectedWorld = list.find((w) => w.id === world);
          if (selectedWorld) load(selectedWorld.config);
        })
        .catch((e) => toast(e.message));
    }
    const id = params.get('preset');
    if (id && user)
      api<any[]>('/presets')
        .then((list) => {
          const p = list.find((p) => p.id === id);
          if (p) {
            load(p.config);
            setName(p.name);
            setSelected(p.id);
          }
        })
        .catch((e) => toast(e.message));
  }, [params, user?.id]);
  const save = async (update = false) => {
    setBusy(true);
    try {
      const p = await send(
        update ? `/presets/${selected}` : '/presets',
        { name, config: c },
        update ? 'PATCH' : 'POST',
      );
      if (p.id) setSelected(p.id);
      await client.invalidateQueries({ queryKey: ['presets'] });
      toast(update ? 'Preset updated.' : 'Preset saved to your workspace.');
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const snapshot = async () => {
    try {
      if (!canvas.current) throw new Error('A live WebGL scene is needed for a PNG snapshot.');
      const image = canvas.current.toDataURL('image/png');
      download(image, 'motionverse-scene.png');
      if (user) {
        await send('/snapshots', { config: c, image });
        toast('Snapshot downloaded and added to your history.');
      } else toast('Snapshot downloaded. Sign in to save snapshot history.');
    } catch (e) {
      toast((e as Error).message);
    }
  };
  const importPreset = async (f?: File) => {
    if (!f) return;
    try {
      if (f.size > 20000) throw new Error('Preset files must be smaller than 20 KB.');
      load(configSchema.parse(JSON.parse(await f.text())));
      setSelected('');
      toast('Preset imported.');
    } catch {
      toast('Invalid preset. Import a valid Motionverse settings JSON file.');
    }
    if (file.current) file.current.value = '';
  };
  const range = (key: keyof SceneConfig, label: string, min: number, max: number, step = 0.01) => (
    <label className="range-control" key={key}>
      <span>
        {label}
        <output>{c[key] as number}</output>
      </span>
      <input
        aria-label={label}
        type="range"
        min={min}
        max={max}
        step={step}
        value={c[key] as number}
        onChange={(e) => set({ [key]: Number(e.target.value) })}
      />
    </label>
  );
  return (
    <div className="lab-page">
      <div className="lab-viewport">
        <SceneView
          config={c}
          interactive
          onReady={(el) => {
            canvas.current = el;
          }}
        />
        <div className="lab-scene-heading">
          <Eyebrow>PLAY / EXPERIMENT / DISCOVER</Eyebrow>
          <h1>The material lab.</h1>
          <p>Your imagination, rendered in real time.</p>
        </div>
        <div className="lab-scene-bottom">
          <span className="mono">DRAG TO ORBIT · SCROLL TO ZOOM</span>
          <button className="button secondary small" onClick={snapshot}>
            <Camera size={16} /> Capture PNG
          </button>
        </div>
      </div>
      <aside className="lab-panel">
        <div className="panel-heading">
          <span className="status-dot" />
          <h2>Scene controls</h2>
          <button
            aria-label="Reset settings"
            className="icon-button"
            onClick={() => {
              reset();
              setSelected('');
              toast('Scene reset.');
            }}
          >
            <RotateCcw size={17} />
          </button>
        </div>
        <label>
          Dimension
          <select
            aria-label="Dimension"
            value={c.world}
            onChange={(e) => set({ world: e.target.value as any })}
          >
            {worlds.map((w) => (
              <option value={w.id} key={w.id}>
                {w.title}
              </option>
            ))}
          </select>
        </label>
        <label>
          Geometry
          <select
            aria-label="Geometry"
            value={c.geometry}
            onChange={(e) => set({ geometry: e.target.value as any })}
          >
            {['knot', 'sphere', 'torus', 'icosahedron'].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
        <div className="control-section">
          <span className="mono">01 / SURFACE</span>
          <label className="color-control">
            Base color
            <div>
              <span>{c.color}</span>
              <input
                type="color"
                aria-label="Base color"
                value={c.color}
                onChange={(e) => set({ color: e.target.value })}
              />
            </div>
          </label>
          {range('metalness', 'Metalness', 0, 1)}
          {range('roughness', 'Roughness', 0, 1)}
          {range('transmission', 'Transmission', 0, 1)}
          {range('emissive', 'Emissive intensity', 0, 2)}
          <small className="muted">
            Surface controls affect sculpture worlds. Terrain and particles use color and their own
            shader settings.
          </small>
        </div>
        <div className="control-section">
          <span className="mono">02 / ENVIRONMENT</span>
          <label>
            Lighting studio
            <select
              value={c.environment}
              onChange={(e) => set({ environment: e.target.value as any })}
            >
              {['studio', 'sunset', 'ice'].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
          {range('light', 'Light intensity', 0.1, 8)}
          <label className="color-control">
            Background
            <div>
              <span>{c.background}</span>
              <input
                aria-label="Background color"
                type="color"
                value={c.background}
                onChange={(e) => set({ background: e.target.value })}
              />
            </div>
          </label>
        </div>
        <div className="control-section">
          <span className="mono">03 / MOTION</span>
          {range('speed', 'Rotation speed', 0, 2)}
          {range('amplitude', 'Wave amplitude', 0, 2)}
          {range('density', 'Particle density', 100, 12000, 100)}
          <label>
            Particle formation
            <select value={c.formation} onChange={(e) => set({ formation: e.target.value as any })}>
              {['galaxy', 'sphere', 'wave'].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
          <label className="check-label">
            <input
              type="checkbox"
              checked={c.attraction}
              onChange={(e) => set({ attraction: e.target.checked })}
            />{' '}
            Attract particles to pointer
          </label>
        </div>
        <div className="control-section">
          <span className="mono">04 / KEEP YOUR EXPERIMENT</span>
          <label>
            Preset name
            <input
              aria-label="Preset name"
              maxLength={100}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <div className="inline-actions">
            <button className="button small" disabled={busy || !name.trim()} onClick={() => save()}>
              <Save size={14} />
              Save new
            </button>
            {selected && (
              <button className="button secondary small" disabled={busy} onClick={() => save(true)}>
                Update
              </button>
            )}
            <button className="text-link" onClick={() => setShowPresets(!showPresets)}>
              Load saved
            </button>
          </div>
          {!user && (
            <small className="muted">
              Sign in to save presets to your workspace. JSON and PNG exports work without an
              account.
            </small>
          )}
          {showPresets && (
            <div className="preset-list">
              <ErrorMessage error={presets.error} />
              {presets.data?.map((p) => (
                <button
                  className={selected === p.id ? 'active' : ''}
                  key={p.id}
                  onClick={() => {
                    load(p.config);
                    setSelected(p.userId === user?.id ? p.id : '');
                    setName(p.name);
                  }}
                >
                  {p.name}
                </button>
              ))}
              {!presets.data?.length && <small>No saved presets yet.</small>}
            </div>
          )}
          <div className="export-actions">
            <button onClick={() => download(JSON.stringify(c, null, 2), 'motionverse-preset.json')}>
              <Download size={14} /> Export JSON
            </button>
            <button onClick={() => file.current?.click()}>
              <Upload size={14} /> Import JSON
            </button>
            <input
              hidden
              ref={file}
              type="file"
              accept="application/json,.json"
              onChange={(e) => void importPreset(e.target.files?.[0])}
            />
          </div>
        </div>
      </aside>
    </div>
  );
}
