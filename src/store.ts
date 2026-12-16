import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { defaults, configSchema, type SceneConfig } from './shared';
export type Quality = 'Auto' | 'Low' | 'Medium' | 'High';
type Store = {
  config: SceneConfig;
  quality: Quality;
  set: (p: Partial<SceneConfig>) => void;
  load: (p: unknown) => void;
  reset: () => void;
  setQuality: (q: Quality) => void;
};
export const useScene = create<Store>()(
  persist(
    (set) => ({
      config: defaults,
      quality: 'Auto',
      set: (p) => set((s) => ({ config: configSchema.parse({ ...s.config, ...p }) })),
      load: (p) => set({ config: configSchema.parse(p) }),
      reset: () => set({ config: defaults }),
      setQuality: (quality) => set({ quality }),
    }),
    {
      name: 'motionverse-lab',
      version: 1,
      partialize: ({ config, quality }) => ({ config, quality }),
      merge: (saved: any, current) => {
        const result = configSchema.safeParse(saved?.config);
        return {
          ...current,
          config: result.success ? result.data : defaults,
          quality: ['Auto', 'Low', 'Medium', 'High'].includes(saved?.quality)
            ? saved.quality
            : 'Auto',
        };
      },
    },
  ),
);
