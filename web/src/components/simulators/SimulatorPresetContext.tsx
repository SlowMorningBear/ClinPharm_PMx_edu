import React, { createContext, useContext } from 'react';

export type SimulatorPresetParams = Record<string, number | string | boolean>;

export interface SimulatorPresetConfig {
  labelZh: string;
  targetHintZh?: string;
  params: SimulatorPresetParams;
}

const SimulatorPresetContext = createContext<SimulatorPresetParams | undefined>(undefined);

export const SimulatorPresetProvider: React.FC<{
  params?: SimulatorPresetParams;
  children: React.ReactNode;
}> = ({ params, children }) => (
  <SimulatorPresetContext.Provider value={params}>
    {children}
  </SimulatorPresetContext.Provider>
);

export function useSimulatorPreset() {
  const params = useContext(SimulatorPresetContext);
  return {
    raw: params,
    num: (key: string, fallback: number): number => {
      const v = params?.[key];
      return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
    },
    str: <T extends string>(key: string, fallback: T): T => {
      const v = params?.[key];
      return typeof v === 'string' ? (v as T) : fallback;
    },
    bool: (key: string, fallback: boolean): boolean => {
      const v = params?.[key];
      return typeof v === 'boolean' ? v : fallback;
    },
    merge: <T extends object>(defaults: T): T => {
      if (!params) return defaults;
      const merged: Record<string, unknown> = { ...(defaults as Record<string, unknown>) };
      for (const [k, defVal] of Object.entries(defaults as Record<string, unknown>)) {
        const pv = params[k];
        if (pv !== undefined && typeof pv === typeof defVal) {
          merged[k] = pv;
        }
      }
      return merged as T;
    },
  };
}
