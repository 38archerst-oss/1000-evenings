/**
 * The glucose unit a person reads in: mmol/L (Australia's usual) or mg/dL. Saved on their profile, so the app, the weekly
 * report and the coach all use it. Everything is stored in mmol/L; this only changes what is shown.
 */
import {createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode} from 'react';
import {supabase} from './supabase';
import {MGDL_PER_MMOL, type Unit} from './meter';

type Units = {
  unit: Unit;
  setUnit: (u: Unit) => void;
  /** A glucose level, e.g. "6.4" or "115". */
  g: (mmol: number) => string;
  /** A change, with its sign, e.g. "+2.4" or "+43". */
  d: (mmol: number) => string;
  /** The in-range band, e.g. "3.9–10" or "70–180". */
  band: string;
};
const Ctx = createContext<Units | null>(null);

export const toUnit = (mmol: number, unit: Unit) => (unit === 'mg/dL' ? mmol * MGDL_PER_MMOL : mmol);
export const fmtLevel = (mmol: number, unit: Unit) => (unit === 'mg/dL' ? String(Math.round(mmol * MGDL_PER_MMOL)) : (Math.round(mmol * 10) / 10).toFixed(1));
export const fmtChange = (mmol: number, unit: Unit) => {
  const v = unit === 'mg/dL' ? Math.round(mmol * MGDL_PER_MMOL) : Math.round(mmol * 10) / 10;
  const s = unit === 'mg/dL' ? String(Math.abs(v)) : Math.abs(v).toFixed(1);
  return `${v < 0 ? '−' : '+'}${s}`;
};

export function UnitProvider({uid, children}: {uid: string; children: ReactNode}) {
  const [unit, setU] = useState<Unit>('mmol/L');
  useEffect(() => {
    supabase.from('profiles').select('glucose_unit').eq('id', uid).maybeSingle()
      .then(({data}) => { if (data?.glucose_unit === 'mg/dL' || data?.glucose_unit === 'mmol/L') setU(data.glucose_unit); }, () => {});
  }, [uid]);
  const setUnit = useCallback((u: Unit) => {
    setU(u);
    supabase.from('profiles').update({glucose_unit: u}).eq('id', uid).then(() => {}, () => {});
  }, [uid]);
  const value = useMemo<Units>(() => ({
    unit, setUnit, g: m => fmtLevel(m, unit), d: m => fmtChange(m, unit),
    band: unit === 'mg/dL' ? '70–180' : '3.9–10',
  }), [unit, setUnit]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** Outside a UnitProvider (sign-in screen, previews) everything shows in mmol/L. */
export function useUnits(): Units {
  return useContext(Ctx) ?? {unit: 'mmol/L', setUnit: () => {}, g: m => fmtLevel(m, 'mmol/L'), d: m => fmtChange(m, 'mmol/L'), band: '3.9–10'};
}
