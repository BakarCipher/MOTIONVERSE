import { Component, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, Float, Lightformer, OrbitControls, useProgress } from '@react-three/drei';
import { Bloom, EffectComposer } from '@react-three/postprocessing';
import * as THREE from 'three';
import { defaults, type SceneConfig } from '../shared';
import { useScene } from '../store';

class Boundary extends Component<{ children: ReactNode; fallback: ReactNode }, { error: boolean }> {
  state = { error: false };
  static getDerivedStateFromError() {
    return { error: true };
  }
  render() {
    return this.state.error ? this.props.fallback : this.props.children;
  }
}
function Fallback() {
  return (
    <div className="scene-fallback">
      <span className="fallback-orb" />
      <p>3D rendering is unavailable on this device.</p>
      <small>You can still explore projects, edit settings, and export presets.</small>
    </div>
  );
}
function Loader() {
  const { progress, active } = useProgress();
  return active ? (
    <div className="scene-loading">
      Preparing your dimension <span>{Math.round(progress)}%</span>
    </div>
  ) : null;
}
function Rig({
  interactive,
  paused,
  onReady,
}: {
  interactive: boolean;
  paused: boolean;
  onReady?: (canvas: HTMLCanvasElement) => void;
}) {
  const { gl, camera, invalidate } = useThree();
  const base = useRef(new THREE.Vector3());
  useEffect(() => {
    onReady?.(gl.domElement);
    const lost = (e: Event) => {
      e.preventDefault();
    };
    const restored = () => invalidate();
    gl.domElement.addEventListener('webglcontextlost', lost);
    gl.domElement.addEventListener('webglcontextrestored', restored);
    return () => {
      gl.domElement.removeEventListener('webglcontextlost', lost);
      gl.domElement.removeEventListener('webglcontextrestored', restored);
    };
  }, [gl, onReady, invalidate]);
  useFrame(({ pointer }) => {
    if (!interactive && !paused) {
      base.current.set(
        pointer.x * 0.4,
        pointer.y * 0.25,
        6.8 + Math.min(window.scrollY / window.innerHeight, 1) * 0.5,
      );
      camera.position.lerp(base.current, 0.025);
      camera.lookAt(0, 0, 0);
    }
  });
  return null;
}
function Sculpture({
  config: c,
  liquid = false,
  reduced = false,
}: {
  config: SceneConfig;
  liquid?: boolean;
  reduced?: boolean;
}) {
  const mesh = useRef<THREE.Mesh>(null);
  const shader = useRef<any>(null);
  const [hover, setHover] = useState(false);
  const material = useMemo(() => {
    const m = new THREE.MeshPhysicalMaterial({
      color: c.color,
      metalness: c.metalness,
      roughness: c.roughness,
      transmission: c.transmission,
      thickness: 0.8,
      ior: 1.45,
      clearcoat: 1,
      clearcoatRoughness: 0.12,
      iridescence: 1,
      iridescenceIOR: 1.5,
      iridescenceThicknessRange: [100, 500],
      emissive: c.color,
      emissiveIntensity: c.emissive,
    });
    if (liquid) {
      m.onBeforeCompile = (s) => {
        s.uniforms.uTime = { value: 0 };
        s.uniforms.uPointer = { value: new THREE.Vector2() };
        s.uniforms.uAmp = { value: c.amplitude };
        s.vertexShader =
          'uniform float uTime; uniform vec2 uPointer; uniform float uAmp;\n' + s.vertexShader;
        s.vertexShader = s.vertexShader.replace(
          '#include <begin_vertex>',
          'vec3 transformed = vec3(position); float wave = sin(position.x * 4.0 + uTime) * cos(position.y * 3.0 + uTime * 0.8) * sin(position.z * 4.0 + uTime * 0.6); transformed += normal * wave * uAmp * (0.3 + length(uPointer) * 0.2);',
        );
        shader.current = s;
      };
    }
    return m;
  }, [c.color, c.metalness, c.roughness, c.transmission, c.emissive, c.amplitude, liquid]);
  useEffect(() => () => material.dispose(), [material]);
  useFrame(({ clock, pointer }, delta) => {
    if (mesh.current && !reduced) {
      mesh.current.rotation.y += delta * c.speed * (hover ? 1.8 : 1);
      mesh.current.rotation.x = Math.sin(clock.elapsedTime * 0.15) * 0.17;
      mesh.current.rotation.z = 0.32 + window.scrollY * 0.00015;
    }
    if (shader.current) {
      shader.current.uniforms.uTime.value = reduced ? 0 : clock.elapsedTime;
      shader.current.uniforms.uPointer.value.copy(pointer);
    }
  });
  return (
    <Float
      speed={reduced ? 0 : 1.5}
      rotationIntensity={reduced ? 0 : 0.12}
      floatIntensity={reduced ? 0 : 0.35}
    >
      <mesh
        ref={mesh}
        rotation={[0.2, 0.4, 0.32]}
        material={material}
        onPointerOver={() => setHover(true)}
        onPointerOut={() => setHover(false)}
        onClick={() => {
          if (mesh.current) mesh.current.rotation.y += Math.PI / 4;
        }}
        castShadow
      >
        {liquid || c.geometry === 'sphere' ? (
          <sphereGeometry args={[1.45, 96, 64]} />
        ) : c.geometry === 'torus' ? (
          <torusGeometry args={[1.4, 0.48, 48, 140]} />
        ) : c.geometry === 'icosahedron' ? (
          <icosahedronGeometry args={[1.7, 2]} />
        ) : (
          <torusKnotGeometry args={[1.13, 0.4, 240, 40, 2, 3]} />
        )}
      </mesh>
    </Float>
  );
}
function Particles({
  config: c,
  reduced = false,
  ambient = false,
}: {
  config: SceneConfig;
  reduced?: boolean;
  ambient?: boolean;
}) {
  const ref = useRef<THREE.Points>(null);
  const sprite = useMemo(() => {
    const data = new Uint8Array(32 * 32 * 4);
    for (let y = 0; y < 32; y++)
      for (let x = 0; x < 32; x++) {
        const index = (y * 32 + x) * 4;
        data[index] = data[index + 1] = data[index + 2] = 255;
        data[index + 3] = Math.round(
          Math.pow(Math.max(0, 1 - Math.hypot((x - 15.5) / 16, (y - 15.5) / 16)), 1.6) * 255,
        );
      }
    const texture = new THREE.DataTexture(data, 32, 32);
    texture.needsUpdate = true;
    return texture;
  }, []);
  useEffect(() => () => sprite.dispose(), [sprite]);
  const count = ambient ? 180 : c.density;
  const { positions, seeds } = useMemo(() => {
    const p = new Float32Array(count * 3),
      s = new Float32Array(count * 3);
    let seed = 47;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    for (let i = 0; i < count; i++) {
      s[i * 3] = rand();
      s[i * 3 + 1] = rand();
      s[i * 3 + 2] = rand();
    }
    return { positions: p, seeds: s };
  }, [count]);
  useFrame(({ clock, pointer }) => {
    if (!ref.current) return;
    const time = reduced ? 0 : clock.elapsedTime * c.speed;
    for (let i = 0; i < count; i++) {
      const a = seeds[i * 3] * Math.PI * 2 + time * 0.15,
        r = ambient ? 3 + seeds[i * 3 + 1] * 5 : Math.sqrt(seeds[i * 3 + 1]) * 2.4;
      let x = 0,
        y = 0,
        z = 0;
      if (c.formation === 'sphere') {
        const phi = Math.acos(2 * seeds[i * 3 + 2] - 1);
        x = r * Math.sin(phi) * Math.cos(a);
        y = r * Math.cos(phi);
        z = r * Math.sin(phi) * Math.sin(a);
      } else if (c.formation === 'wave') {
        x = (seeds[i * 3] - 0.5) * 7;
        z = (seeds[i * 3 + 2] - 0.5) * 5;
        y = Math.sin(x * 2 + time + z) * c.amplitude;
      } else {
        x = Math.cos(a + r) * r;
        y = (seeds[i * 3 + 2] - 0.5) * (0.3 + r * 0.2);
        z = Math.sin(a + r) * r;
      }
      if (!ambient) {
        const dx = pointer.x * 3 - x,
          dy = pointer.y * 2 - y;
        const strength = Math.exp(-(dx * dx + dy * dy)) * 0.15 * (c.attraction ? 1 : -1);
        x += dx * strength;
        y += dy * strength;
      }
      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;
    }
    ref.current.geometry.attributes.position.needsUpdate = true;
  });
  return (
    <points ref={ref} rotation={!ambient && c.formation === 'galaxy' ? [0.35, 0, 0] : [0, 0, 0]}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial
        color={c.color}
        map={sprite}
        size={ambient ? 0.025 : 0.065}
        transparent
        opacity={ambient ? 0.45 : 0.9}
        sizeAttenuation
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
}
function Terrain({ config: c, reduced }: { config: SceneConfig; reduced: boolean }) {
  const shader = useRef<any>(null);
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uAmp: { value: c.amplitude },
          uColor: { value: new THREE.Color(c.color) },
        },
        vertexShader: `uniform float uTime; uniform float uAmp; varying float vHeight; varying vec2 vUv; void main(){vec3 p=position; p.z=sin(p.x*1.8+uTime)*cos(p.y*1.5+uTime*.7)*uAmp+sin(p.x*.6+p.y*.8+uTime*.5)*uAmp;vHeight=p.z;vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
        fragmentShader: `uniform vec3 uColor;varying float vHeight;varying vec2 vUv;void main(){vec2 grid=abs(fract(vUv*64.-.5)-.5)/fwidth(vUv*64.);float line=1.-min(min(grid.x,grid.y),1.);vec3 col=mix(vec3(.025,.02,.065),uColor,clamp((vHeight+1.)*.3,0.,1.));col+=line*uColor*.7;gl_FragColor=vec4(col,1.);}`,
        side: THREE.DoubleSide,
      }),
    [c.amplitude, c.color],
  );
  shader.current = mat;
  useEffect(() => () => mat.dispose(), [mat]);
  useFrame(({ clock }) => {
    mat.uniforms.uTime.value = reduced ? 0 : clock.elapsedTime * c.speed;
  });
  return (
    <mesh rotation={[-Math.PI / 2, 0, -0.12]} position={[0, -1.1, 0]} material={mat}>
      <planeGeometry args={[18, 18, 128, 128]} />
    </mesh>
  );
}
function Satellites({ color }: { color: string }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    if (!ref.current) return;
    const object = new THREE.Object3D();
    for (let i = 0; i < 12; i++) {
      object.position.set(
        Math.cos(i * 2.4) * (2 + i * 0.12),
        Math.sin(i) * 0.8,
        Math.sin(i * 2.4) * (2 + i * 0.12),
      );
      object.scale.setScalar(0.06 + (i % 3) * 0.04);
      object.updateMatrix();
      ref.current.setMatrixAt(i, object.matrix);
      ref.current.setColorAt(i, new THREE.Color(i % 2 ? color : '#22D3EE'));
    }
    ref.current.instanceMatrix.needsUpdate = true;
    if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true;
  }, [color]);
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, 12]}>
      <sphereGeometry args={[1, 20, 16]} />
      <meshStandardMaterial metalness={0.7} roughness={0.25} />
    </instancedMesh>
  );
}
function Cosmos({ config: c, reduced }: { config: SceneConfig; reduced: boolean }) {
  const group = useRef<THREE.Group>(null);
  useFrame((_s, dt) => {
    if (group.current && !reduced) group.current.rotation.y += dt * c.speed * 0.2;
  });
  return (
    <group ref={group}>
      <Sculpture config={{ ...c, geometry: 'sphere' }} reduced={reduced} />
      <mesh rotation={[1.1, 0.3, 0]}>
        <torusGeometry args={[2.3, 0.018, 12, 160]} />
        <meshBasicMaterial color="#22D3EE" />
      </mesh>
      <Satellites color={c.color} />
      <Particles config={{ ...c, formation: 'sphere', density: 2500 }} ambient reduced={reduced} />
      <mesh scale={14}>
        <sphereGeometry args={[1, 32, 32]} />
        <shaderMaterial
          side={THREE.BackSide}
          transparent
          uniforms={{ uColor: { value: new THREE.Color(c.color) } }}
          vertexShader="varying vec3 vPos;void main(){vPos=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}"
          fragmentShader="varying vec3 vPos;uniform vec3 uColor;void main(){float n=pow(max(0.,sin(vPos.x*6.+vPos.y*4.)*cos(vPos.z*5.)),5.);gl_FragColor=vec4(uColor*n*.15,.35);}"
        />
      </mesh>
    </group>
  );
}
export default function Scene({
  config = defaults,
  interactive = false,
  className = '',
  onReady,
}: {
  config?: SceneConfig;
  interactive?: boolean;
  className?: string;
  onReady?: (canvas: HTMLCanvasElement) => void;
}) {
  const quality = useScene((s) => s.quality);
  const container = useRef<HTMLDivElement>(null);
  const intersecting = useRef(true);
  const [visible, setVisible] = useState(true);
  const [reduced, setReduced] = useState(
    () => matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  const [lost, setLost] = useState(false);
  const supported = useMemo(() => {
    try {
      const c = document.createElement('canvas');
      const gl = c.getContext('webgl2');
      if (!gl) return false;
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return true;
    } catch {
      return false;
    }
  }, []);
  useEffect(() => {
    const q = matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(q.matches);
    q.addEventListener('change', update);
    const ob = new IntersectionObserver(([entry]) => {
      intersecting.current = entry.isIntersecting;
      setVisible(entry.isIntersecting && !document.hidden);
    });
    if (container.current) ob.observe(container.current);
    const visibility = () => setVisible(intersecting.current && !document.hidden);
    document.addEventListener('visibilitychange', visibility);
    return () => {
      q.removeEventListener('change', update);
      ob.disconnect();
      document.removeEventListener('visibilitychange', visibility);
    };
  }, []);
  const low =
    quality === 'Low' ||
    (quality === 'Auto' && (innerWidth < 768 || navigator.hardwareConcurrency <= 4));
  const high = quality === 'High';
  return (
    <div
      ref={container}
      className={`scene ${className}`}
      aria-label={`Interactive ${config.world.replaceAll('-', ' ')} 3D scene`}
    >
      {!supported || lost ? (
        <>
          <Fallback />
          {lost && (
            <button className="button small" onClick={() => setLost(false)}>
              Restart 3D
            </button>
          )}
        </>
      ) : (
        <Boundary fallback={<Fallback />}>
          <Canvas
            camera={{ position: [0, 0, 6.8], fov: 40 }}
            dpr={low ? 1 : high ? [1, 2] : [1, 1.5]}
            frameloop={visible ? 'always' : 'never'}
            gl={{
              antialias: !low,
              alpha: false,
              preserveDrawingBuffer: true,
              powerPreference: 'high-performance',
            }}
            onCreated={({ gl }) => {
              gl.domElement.addEventListener('webglcontextlost', () => setLost(true), {
                once: true,
              });
            }}
          >
            <color attach="background" args={[config.background]} />
            <ambientLight intensity={0.55} />
            <spotLight
              position={[3, 5, 4]}
              intensity={config.light * 8}
              color={config.environment === 'sunset' ? '#F472B6' : '#F5F3FF'}
              angle={0.5}
              penumbra={1}
            />
            <pointLight
              position={[-4, -1, 2]}
              intensity={config.light * 7}
              color={config.environment === 'ice' ? '#22D3EE' : '#8B5CF6'}
            />
            <Suspense fallback={null}>
              <Environment resolution={low ? 64 : 128}>
                <Lightformer
                  intensity={4}
                  position={[0, 4, 2]}
                  scale={[10, 2, 1]}
                  color="#ffffff"
                />
                <Lightformer
                  intensity={3}
                  position={[-4, 0, 2]}
                  rotation={[0, Math.PI / 2, 0]}
                  scale={[3, 8, 1]}
                  color={config.environment === 'sunset' ? '#F472B6' : '#22D3EE'}
                />
                <Lightformer
                  intensity={5}
                  position={[4, 1, 1]}
                  rotation={[0, -Math.PI / 2, 0]}
                  scale={[2, 7, 1]}
                  color="#C084FC"
                />
              </Environment>
              {config.world === 'digital-terrain' ? (
                <Terrain config={config} reduced={reduced} />
              ) : config.world === 'particle-universe' ? (
                <Particles
                  config={{ ...config, density: Math.min(config.density, low ? 2000 : 12000) }}
                  reduced={reduced}
                />
              ) : config.world === 'cosmic-drift' ? (
                <Cosmos config={config} reduced={reduced} />
              ) : (
                <Sculpture
                  config={config}
                  liquid={config.world === 'liquid-dimension'}
                  reduced={reduced}
                />
              )}
              {config.world !== 'particle-universe' && config.world !== 'cosmic-drift' && (
                <Particles config={config} ambient reduced={reduced} />
              )}
              {!low && !reduced && (
                <EffectComposer multisampling={0}>
                  <Bloom luminanceThreshold={1.5} intensity={0.25} mipmapBlur />
                </EffectComposer>
              )}
            </Suspense>
            <Rig interactive={interactive} paused={reduced} onReady={onReady} />
            {interactive && (
              <OrbitControls enablePan={false} minDistance={3} maxDistance={12} enableDamping />
            )}
          </Canvas>
        </Boundary>
      )}
      <Loader />
    </div>
  );
}
