import { All22KinematicEngine, SimAgent, SimFieldContext } from './engine';
import { ADAPTIVE_COUNTER_DEF_FRONTS } from './vanguard_2027_playbook';

export const BENCH_13_FRONTS: ReadonlyArray<{ id: string; label: string; isAdaptiveCounter: boolean }> = [
  { id: 'NICKEL_OVER_C3', label: 'Nickel Over · Cover 3 Sky', isAdaptiveCounter: false },
  { id: 'NICKEL_UNDER_C1', label: 'Nickel Under · Cover 1 Robber', isAdaptiveCounter: false },
  { id: 'NICKEL_SIM_C2', label: 'Nickel Creeper · Tampa 2 Sim', isAdaptiveCounter: false },
  { id: 'BASE_34_BEAR_C4', label: '3-4 Bear Tite · Quarters Match', isAdaptiveCounter: false },
  { id: 'BASE_43_OVER_C1', label: '4-3 Over Heavy · Cover 1', isAdaptiveCounter: false },
  { id: 'DIME_MUG_C0', label: '3-2-6 Double A-Gap · Cover 0', isAdaptiveCounter: false },
  { id: 'DIME_QUARTERS_MATCH', label: '4-1-6 Dime Palms · Match', isAdaptiveCounter: false },
  { id: 'VIKINGS_MUG_CROSSDOG_C0', label: '3-2-6 Mug · Cross-Dog C0', isAdaptiveCounter: false },
  { id: 'VIKINGS_SAFETY_BLITZ_C1', label: 'Nickel · Safety Edge Crash C1', isAdaptiveCounter: false },
  { id: 'NICKEL_QB_SPY_CONTAIN_C1', label: 'COUNTER · QB Spy Contain C1', isAdaptiveCounter: true },
  { id: 'NICKEL_CALVIN_BRACKET_WR1', label: 'COUNTER · Calvin WR1 Bracket', isAdaptiveCounter: true },
  { id: 'NICKEL_SYMMETRIC_WIDE9_C4', label: 'COUNTER · Symmetric Wide-9 C4', isAdaptiveCounter: true },
  { id: 'BASE_34_DOUBLE_EDGE_SPY_C3', label: 'COUNTER · 3-4 Double Edge Spy C3', isAdaptiveCounter: true },
];

export interface ImpliedCapReport {
  offCapM: number;
  offCapPct: number;
  defCapM: number;
  defCapPct: number;
  offBreakdown: { qbM: number; olM: number; wrM: number; teM: number; rbM: number };
  defBreakdown: { edgeM: number; idlM: number; lbM: number; dbM: number };
  archetypeTag: string;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

export function computeImpliedRosterCap(agents: SimAgent[]): ImpliedCapReport {
  const off = agents.filter((a) => a.side === 'OFF');
  const def = agents.filter((a) => a.side === 'DEF');

  // Offense positional implied cap (anchored to $275M NFL cap market curves)
  const qbs = off.filter((a) => a.pos === 'QB' || a.id === 'QB');
  let qbM = 5.0; // baseline backup room
  for (const q of qbs) {
    const passSkill = q.ratings.finesse * 0.52 + q.ratings.awareness * 0.48;
    const mobBonus = Math.max(0, (q.ratings.speed - 82) * 0.7);
    const score = passSkill + mobBonus * 0.35;
    // 78 -> $6M, 84 -> $16M, 90 -> $35M, 95+ -> $56M
    const t = clamp01((score - 76) / (96 - 76));
    qbM += 5.5 + Math.pow(t, 1.85) * 51.0;
  }

  const ols = off.filter((a) => ['LT', 'LG', 'C', 'RG', 'RT'].includes(a.pos));
  const olMean =
    ols.length > 0
      ? ols.reduce((s, a) => s + (a.blockRating ?? a.ratings.power) * 0.5 + a.ratings.finesse * 0.3 + a.ratings.awareness * 0.2, 0) /
        ols.length
      : 84;
  const olM = 30.0 + Math.pow(clamp01((olMean - 77) / (93 - 77)), 1.08) * 46.0;

  const wrs = off.filter((a) => a.pos === 'WR' || (a.id === 'SL' && a.pos !== 'TE' && a.pos !== 'FB'));
  const wrTop =
    wrs.length > 0
      ? wrs.reduce((s, a) => s + a.ratings.speed * 0.4 + a.ratings.finesse * 0.4 + a.ratings.awareness * 0.2, 0) / wrs.length
      : 87;
  const wrM = 24.0 + Math.pow(clamp01((wrTop - 83) / (94 - 83)), 1.25) * 36.0;

  const tes = off.filter((a) => a.pos === 'TE' || a.id === 'TE');
  const teMean =
    tes.length > 0
      ? tes.reduce((s, a) => s + (a.blockRating ?? a.ratings.power) * 0.45 + a.ratings.finesse * 0.35 + a.ratings.speed * 0.2, 0) /
        tes.length
      : 82;
  const teM = 8.0 + Math.pow(clamp01((teMean - 77) / (89 - 77)), 1.1) * 19.0;

  const rbs = off.filter((a) => a.pos === 'RB' || a.pos === 'FB');
  const rbMean =
    rbs.length > 0
      ? rbs.reduce((s, a) => s + a.ratings.speed * 0.35 + a.ratings.power * 0.3 + a.ratings.finesse * 0.35, 0) / rbs.length
      : 85;
  const rbM = 5.0 + clamp01((rbMean - 83) / (91 - 83)) * 10.0;

  // Defense implied cap across EDGE / IDL / LB / DB
  const meanDef = (arr: SimAgent[], fallback: number) =>
    arr.length > 0
      ? arr.reduce((s, a) => s + a.ratings.speed * 0.25 + a.ratings.power * 0.25 + a.ratings.finesse * 0.25 + a.ratings.awareness * 0.25, 0) /
        arr.length
      : fallback;

  const edges = def.filter((a) => ['DE', 'EDGE', 'LDE', 'RDE', 'LOLB', 'ROLB'].includes(a.pos.toUpperCase()) || ['LDE', 'RDE'].includes(a.id));
  const idls = def.filter((a) => ['DT', 'NT', 'IDL'].includes(a.pos.toUpperCase()) || ['NT', '3T', 'DT', '3T_L', '3T_R'].includes(a.id));
  const lbs = def.filter((a) => ['LB', 'MLB', 'ILB', 'OLB', 'MIKE', 'WILL', 'SAM'].includes(a.pos.toUpperCase()) || ['MIKE', 'WILL', 'SAM'].includes(a.id));
  const dbs = def.filter((a) => !edges.includes(a) && !idls.includes(a) && !lbs.includes(a));

  const edgeM = 12.0 + clamp01((meanDef(edges, 85) - 81) / (92 - 81)) * 34.0;
  const idlM = 9.0 + clamp01((meanDef(idls, 84) - 79) / (90 - 79)) * 27.0;
  const lbM = 7.0 + clamp01((meanDef(lbs, 85) - 82) / (91 - 82)) * 20.0;
  const dbM = 24.0 + clamp01((meanDef(dbs, 86) - 82) / (91 - 82)) * 38.0;

  const offCapM = +(qbM + olM + wrM + teM + rbM).toFixed(1);
  const defCapM = +(edgeM + idlM + lbM + dbM).toFixed(1);

  let archetypeTag = 'BALANCED';
  if (qbs.length >= 2) archetypeTag = 'CHIRAL 2-QB';
  else if (olM >= 64 && teM >= 18) archetypeTag = 'TRENCH BULLY';
  else if (qbM >= 48 && olM <= 48) archetypeTag = 'STAR-QB SQUEEZE';
  else if (wrM >= 48 && olM <= 44) archetypeTag = 'AIR-RAID WR';
  else if (offCapM > 175) archetypeTag = 'CAP HEAVY';

  return {
    offCapM,
    offCapPct: +((offCapM / 275) * 100).toFixed(1),
    defCapM,
    defCapPct: +((defCapM / 275) * 100).toFixed(1),
    offBreakdown: {
      qbM: +qbM.toFixed(1),
      olM: +olM.toFixed(1),
      wrM: +wrM.toFixed(1),
      teM: +teM.toFixed(1),
      rbM: +rbM.toFixed(1),
    },
    defBreakdown: {
      edgeM: +edgeM.toFixed(1),
      idlM: +idlM.toFixed(1),
      lbM: +lbM.toFixed(1),
      dbM: +dbM.toFixed(1),
    },
    archetypeTag,
  };
}

export interface FrontBenchmarkRow {
  frontId: string;
  label: string;
  isAdaptiveCounter: boolean;
  meanEpa: number;
  meanYds: number;
  successPct: number;
  sackPct: number;
  compPct: number | null;
  explosive15Pct: number;
}

export interface ThirteenFrontBenchmarkResult {
  playName: string;
  repsPerFront: number;
  totalSnaps: number;
  elapsedMs: number;
  meanEpa: number;
  worstCounterEpa: number;
  bestFront: FrontBenchmarkRow;
  worstFront: FrontBenchmarkRow;
  meanYds: number;
  successPct: number;
  sackPct: number;
  grade: 'S' | 'A' | 'B' | 'C' | 'D';
  capReport: ImpliedCapReport;
  rows: FrontBenchmarkRow[];
}

export function runThirteenFrontPlayBenchmark(
  engine: All22KinematicEngine,
  playName: string,
  offAgents: SimAgent[],
  buildDefFront: (frontId: string) => SimAgent[],
  fieldCtx?: SimFieldContext,
  repsPerFront = 8
): ThirteenFrontBenchmarkResult {
  const t0 = performance.now();
  const rows: FrontBenchmarkRow[] = [];
  let epaSum = 0;
  let ydsSum = 0;
  let succCnt = 0;
  let sackCnt = 0;
  let passCnt = 0;
  let totalSnaps = 0;

  const baseCtx: SimFieldContext = {
    down: 1,
    distance: 10,
    yardLineToGoal: 65,
    ...fieldCtx,
  };

  for (const f of BENCH_13_FRONTS) {
    let fEpa = 0;
    let fYds = 0;
    let fSucc = 0;
    let fSack = 0;
    let fPass = 0;
    let fAtt = 0;
    let fComp = 0;
    let fExpl = 0;

    for (let r = 0; r < repsPerFront; r++) {
      const def = buildDefFront(f.id);
      const offClone: SimAgent[] = JSON.parse(JSON.stringify(offAgents));
      const fast = engine.simulatePlayFast([...offClone, ...def], 0.70, baseCtx);
      fEpa += fast.epa;
      fYds += fast.yards;
      if (fast.isSuccessfulPlay) fSucc++;
      if (fast.yards >= 15) fExpl++;
      const isPass = fast.completed || fast.intercepted || fast.sack || fast.terminationReason === 'INCOMPLETE';
      if (isPass) {
        fPass++;
        if (fast.sack) fSack++;
        else {
          fAtt++;
          if (fast.completed) fComp++;
        }
      }
      epaSum += fast.epa;
      ydsSum += fast.yards;
      if (fast.isSuccessfulPlay) succCnt++;
      if (isPass) {
        passCnt++;
        if (fast.sack) sackCnt++;
      }
      totalSnaps++;
    }

    rows.push({
      frontId: f.id,
      label: f.label,
      isAdaptiveCounter: f.isAdaptiveCounter || (ADAPTIVE_COUNTER_DEF_FRONTS as readonly string[]).includes(f.id),
      meanEpa: +(fEpa / repsPerFront).toFixed(3),
      meanYds: +(fYds / repsPerFront).toFixed(1),
      successPct: +((fSucc / repsPerFront) * 100).toFixed(0),
      sackPct: fPass > 0 ? +((fSack / fPass) * 100).toFixed(0) : 0,
      compPct: fAtt > 0 ? +((fComp / fAtt) * 100).toFixed(0) : null,
      explosive15Pct: +((fExpl / repsPerFront) * 100).toFixed(0),
    });
  }

  const sorted = [...rows].sort((a, b) => b.meanEpa - a.meanEpa);
  const bestFront = sorted[0];
  const worstFront = sorted[sorted.length - 1];
  const meanEpa = +(epaSum / Math.max(1, totalSnaps)).toFixed(3);
  const grade: 'S' | 'A' | 'B' | 'C' | 'D' =
    meanEpa >= 0.35 && worstFront.meanEpa >= -0.15
      ? 'S'
      : meanEpa >= 0.18
      ? 'A'
      : meanEpa >= 0.02
      ? 'B'
      : meanEpa >= -0.12
      ? 'C'
      : 'D';

  // Compute cap report using current offense + baseline nickel defense
  const sampleDef = buildDefFront('NICKEL_OVER_C3');
  const capReport = computeImpliedRosterCap([...offAgents, ...sampleDef]);

  return {
    playName,
    repsPerFront,
    totalSnaps,
    elapsedMs: Math.round(performance.now() - t0),
    meanEpa,
    worstCounterEpa: worstFront.meanEpa,
    bestFront,
    worstFront,
    meanYds: +(ydsSum / Math.max(1, totalSnaps)).toFixed(1),
    successPct: +((succCnt / Math.max(1, totalSnaps)) * 100).toFixed(0),
    sackPct: passCnt > 0 ? +((sackCnt / passCnt) * 100).toFixed(0) : 0,
    grade,
    capReport,
    rows: sorted,
  };
}
