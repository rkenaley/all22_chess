import fs from 'node:fs';
import path from 'node:path';
import { All22KinematicEngine, SimAgent } from './engine.js';
import {
  ADAPTIVE_COUNTER_DEF_FRONTS,
  AdaptiveCounterDefFrontId,
  buildAdaptiveCounterDefense,
  buildModern2027Defense,
  ModernDefFrontId,
} from './vanguard_2027_playbook.js';
import {
  BASELINE_PHILOSOPHIES,
  BaselineRosterProfile,
  buildBaselinePlay,
  CanonicalPlayId,
} from './canonical_baselines.js';

type AnyDefFrontId = ModernDefFrontId | AdaptiveCounterDefFrontId;
type DefGroupKey = 'EDGE' | 'IDL' | 'LB' | 'DB';

interface RatingsBlock {
  speed: number;
  accel: number;
  power: number;
  finesse: number;
  awareness: number;
}

const EVAL_FRONTS: AnyDefFrontId[] = [
  'NICKEL_OVER_C3',
  'NICKEL_UNDER_C1',
  'NICKEL_SIM_C2',
  'BASE_34_BEAR_C4',
  'DIME_QUARTERS_MATCH',
  'VIKINGS_MUG_CROSSDOG_C0',
  'NICKEL_QB_SPY_CONTAIN_C1',
];

function buildAnyDefense(frontId: AnyDefFrontId): SimAgent[] {
  if ((ADAPTIVE_COUNTER_DEF_FRONTS as readonly string[]).includes(frontId)) {
    return buildAdaptiveCounterDefense(frontId as AdaptiveCounterDefFrontId);
  }
  return buildModern2027Defense(frontId as ModernDefFrontId);
}

function clampR(v: number): number {
  return Math.round(Math.max(60, Math.min(97, v)));
}

function lerpBlock(lo: RatingsBlock, hi: RatingsBlock, tRaw: number): RatingsBlock {
  const t = Math.max(0, Math.min(1, tRaw));
  const c = Math.pow(t, 0.90);
  return {
    speed: clampR(lo.speed + (hi.speed - lo.speed) * c),
    accel: clampR(lo.accel + (hi.accel - lo.accel) * c),
    power: clampR(lo.power + (hi.power - lo.power) * c),
    finesse: clampR(lo.finesse + (hi.finesse - lo.finesse) * c),
    awareness: clampR(lo.awareness + (hi.awareness - lo.awareness) * c),
  };
}

const DEF_TIERS: Record<DefGroupKey, { lowCapM: number; highCapM: number; lo: RatingsBlock; hi: RatingsBlock }> = {
  EDGE: {
    lowCapM: 14,
    highCapM: 44,
    lo: { speed: 82, accel: 83, power: 82, finesse: 81, awareness: 81 },
    hi: { speed: 89, accel: 90, power: 93, finesse: 94, awareness: 91 },
  },
  IDL: {
    lowCapM: 10,
    highCapM: 34,
    lo: { speed: 71, accel: 75, power: 83, finesse: 80, awareness: 81 },
    hi: { speed: 78, accel: 82, power: 94, finesse: 92, awareness: 91 },
  },
  LB: {
    lowCapM: 8,
    highCapM: 26,
    lo: { speed: 84, accel: 85, power: 82, finesse: 80, awareness: 82 },
    hi: { speed: 89, accel: 90, power: 88, finesse: 89, awareness: 94 },
  },
  DB: {
    lowCapM: 24,
    highCapM: 62,
    lo: { speed: 86, accel: 87, power: 69, finesse: 81, awareness: 81 },
    hi: { speed: 93, accel: 94, power: 78, finesse: 93, awareness: 93 },
  },
};

function defRatingsFromBudget(budget: Record<DefGroupKey, number>): Record<DefGroupKey, RatingsBlock> {
  const out = {} as Record<DefGroupKey, RatingsBlock>;
  (['EDGE', 'IDL', 'LB', 'DB'] as DefGroupKey[]).forEach((g) => {
    const t = (budget[g] - DEF_TIERS[g].lowCapM) / (DEF_TIERS[g].highCapM - DEF_TIERS[g].lowCapM);
    out[g] = lerpBlock(DEF_TIERS[g].lo, DEF_TIERS[g].hi, t);
  });
  return out;
}

function classifyDefUnit(a: SimAgent): DefGroupKey {
  const id = a.id.toUpperCase();
  const pos = a.pos.toUpperCase();
  if (['DE', 'EDGE', 'LDE', 'RDE', 'LOLB', 'ROLB'].includes(pos) || ['LDE', 'RDE', 'EDGE1', 'EDGE2', 'LEO'].includes(id)) {
    return 'EDGE';
  }
  if (['DT', 'NT', 'IDL'].includes(pos) || ['NT', '3T', 'DT', 'DT1', 'DT2', '3T_L', '3T_R'].includes(id)) {
    return 'IDL';
  }
  if (['LB', 'MLB', 'ILB', 'OLB', 'MIKE', 'WILL', 'SAM'].includes(pos) || ['MIKE', 'WILL', 'SAM', 'MLB', 'ILB'].includes(id)) {
    return 'LB';
  }
  return 'DB';
}

function applyDefBudget(agents: SimAgent[], ratings: Record<DefGroupKey, RatingsBlock>): SimAgent[] {
  return agents.map((a) => {
    const c: SimAgent = JSON.parse(JSON.stringify(a));
    if (c.side === 'DEF') {
      c.ratings = { ...ratings[classifyDefUnit(c)] };
    }
    return c;
  });
}

interface DefArchetypeSpec {
  id: string;
  label: string;
  strict110M: boolean;
  budget: Record<DefGroupKey, number>;
  totalCapM: number;
  shellSubset?: AnyDefFrontId[];
}

const DEF_ARCHETYPES: DefArchetypeSpec[] = [
  {
    id: 'DEF_BALANCED_110M',
    label: 'Balanced $110M ($28E/$22I/$16L/$44DB)',
    strict110M: true,
    budget: { EDGE: 28, IDL: 22, LB: 16, DB: 44 },
    totalCapM: 110,
  },
  {
    id: 'DEF_TRENCH_MONSTER_110M',
    label: 'Moneyball Super-DL $110M ($44E/$34I/$8L/$24DB)',
    strict110M: true,
    budget: { EDGE: 44, IDL: 34, LB: 8, DB: 24 },
    totalCapM: 110,
  },
  {
    id: 'DEF_TRENCH_TWO_HIGH_110M',
    label: 'Super-DL Two-High Shell $110M (C4/Sim2/Quarters)',
    strict110M: true,
    budget: { EDGE: 44, IDL: 34, LB: 8, DB: 24 },
    totalCapM: 110,
    shellSubset: ['NICKEL_SIM_C2', 'BASE_34_BEAR_C4', 'DIME_QUARTERS_MATCH', 'NICKEL_OVER_C3'],
  },
  {
    id: 'DEF_NO_FLY_ZONE_110M',
    label: 'No-Fly-Zone Super-DB $110M ($14E/$12I/$22L/$62DB)',
    strict110M: true,
    budget: { EDGE: 14, IDL: 12, LB: 22, DB: 62 },
    totalCapM: 110,
  },
  {
    id: 'DEF_EDGE_DB_PASS_110M',
    label: 'Edge + DB Pass-Only $110M ($40E/$12I/$8L/$50DB)',
    strict110M: true,
    budget: { EDGE: 40, IDL: 12, LB: 8, DB: 50 },
    totalCapM: 110,
  },
  {
    id: 'DEF_IDL_BLITZ_LB_110M',
    label: 'IDL Wall + Blitz LB $110M ($22E/$34I/$26L/$28DB)',
    strict110M: true,
    budget: { EDGE: 22, IDL: 34, LB: 26, DB: 28 },
    totalCapM: 110,
  },
  {
    id: 'DEF_PLAYOFF_ELITE_128M',
    label: 'Playoff Gauntlet Control* ($128M: $44E/$34I/$14L/$36DB)',
    strict110M: false,
    budget: { EDGE: 44, IDL: 34, LB: 14, DB: 36 },
    totalCapM: 128,
  },
];

interface OffArchetypeSpec {
  id: string;
  shortLabel: string;
  scheme: 'SHANAHAN_12' | 'CONV_11';
  qbCapM: number;
  olCapM: number;
  wrCapM: number;
  qb: RatingsBlock;
  ol: RatingsBlock;
  olBlock: number;
  wr1: RatingsBlock;
  wr2: RatingsBlock;
  sl: RatingsBlock;
  te: RatingsBlock;
  teBlock: number;
  rb: RatingsBlock;
  rbBlock: number;
  plays: CanonicalPlayId[];
  useRead3: boolean;
}

const OFF_ARCHETYPES: OffArchetypeSpec[] = [
  {
    id: 'SHAN12_TRENCH_BULLY',
    shortLabel: 'Trench Bully R3 ($22Q/$74OL)',
    scheme: 'SHANAHAN_12',
    qbCapM: 22,
    olCapM: 74,
    wrCapM: 33,
    qb: { speed: 89, accel: 90, power: 85, finesse: 84, awareness: 83 },
    ol: { speed: 81, accel: 87, power: 93, finesse: 92, awareness: 92 },
    olBlock: 93,
    wr1: { speed: 89, accel: 89, power: 71, finesse: 88, awareness: 87 },
    wr2: { speed: 87, accel: 87, power: 69, finesse: 85, awareness: 84 },
    sl: { speed: 87, accel: 88, power: 68, finesse: 85, awareness: 85 },
    te: { speed: 88, accel: 89, power: 88, finesse: 89, awareness: 89 },
    teBlock: 89,
    rb: { speed: 91, accel: 92, power: 83, finesse: 87, awareness: 86 },
    rbBlock: 73,
    plays: ['PA_UC_BOOT', 'PA_FLOOD', 'QUICK_SLANT', 'DAGGER', 'MESH', 'OUTSIDE_ZONE', 'DUO', 'PIN_PULL'],
    useRead3: true,
  },
  {
    id: 'SHAN12_SUPERMAX_60M',
    shortLabel: 'Shan12 $60M QB ($60Q/$44OL)',
    scheme: 'SHANAHAN_12',
    qbCapM: 60,
    olCapM: 44,
    wrCapM: 39,
    qb: { speed: 74, accel: 78, power: 75, finesse: 95, awareness: 95 },
    ol: { speed: 74, accel: 79, power: 83, finesse: 82, awareness: 83 },
    olBlock: 83,
    wr1: { speed: 91, accel: 91, power: 71, finesse: 90, awareness: 88 },
    wr2: { speed: 89, accel: 89, power: 69, finesse: 87, awareness: 86 },
    sl: { speed: 88, accel: 89, power: 68, finesse: 86, awareness: 86 },
    te: { speed: 84, accel: 85, power: 80, finesse: 83, awareness: 83 },
    teBlock: 80,
    rb: { speed: 90, accel: 91, power: 82, finesse: 86, awareness: 84 },
    rbBlock: 70,
    plays: ['PA_UC_BOOT', 'PA_FLOOD', 'QUICK_SLANT', 'DAGGER', 'MESH', 'OUTSIDE_ZONE', 'DUO', 'PIN_PULL'],
    useRead3: false,
  },
  {
    id: 'SHAN12_SUPERMAX_DUAL',
    shortLabel: 'Shan12 $60M Dual ($60Q/$44OL)',
    scheme: 'SHANAHAN_12',
    qbCapM: 60,
    olCapM: 44,
    wrCapM: 39,
    qb: { speed: 90, accel: 91, power: 86, finesse: 93, awareness: 92 },
    ol: { speed: 74, accel: 79, power: 83, finesse: 82, awareness: 83 },
    olBlock: 83,
    wr1: { speed: 91, accel: 91, power: 71, finesse: 90, awareness: 88 },
    wr2: { speed: 89, accel: 89, power: 69, finesse: 87, awareness: 86 },
    sl: { speed: 88, accel: 89, power: 68, finesse: 86, awareness: 86 },
    te: { speed: 84, accel: 85, power: 80, finesse: 83, awareness: 83 },
    teBlock: 80,
    rb: { speed: 90, accel: 91, power: 82, finesse: 86, awareness: 84 },
    rbBlock: 70,
    plays: ['PA_UC_BOOT', 'PA_FLOOD', 'QUICK_SLANT', 'DAGGER', 'MESH', 'OUTSIDE_ZONE', 'DUO', 'PIN_PULL'],
    useRead3: true,
  },
  {
    id: 'CONV11_SUPERMAX_60M',
    shortLabel: 'Conv-11 $60M QB ($60Q/$44OL)',
    scheme: 'CONV_11',
    qbCapM: 60,
    olCapM: 44,
    wrCapM: 39,
    qb: { speed: 74, accel: 78, power: 75, finesse: 95, awareness: 95 },
    ol: { speed: 74, accel: 79, power: 83, finesse: 82, awareness: 83 },
    olBlock: 83,
    wr1: { speed: 91, accel: 91, power: 71, finesse: 90, awareness: 88 },
    wr2: { speed: 89, accel: 89, power: 69, finesse: 87, awareness: 86 },
    sl: { speed: 88, accel: 89, power: 68, finesse: 86, awareness: 86 },
    te: { speed: 84, accel: 85, power: 80, finesse: 83, awareness: 83 },
    teBlock: 80,
    rb: { speed: 90, accel: 91, power: 82, finesse: 86, awareness: 84 },
    rbBlock: 70,
    plays: ['DAGGER', 'MESH', 'FOUR_VERTS', 'PA_FLOOD', 'QUICK_SLANT', 'INSIDE_ZONE', 'OUTSIDE_ZONE', 'DUO'],
    useRead3: false,
  },
  {
    id: 'CONV11_STAR_WR_AIRRAID',
    shortLabel: 'Air-Raid Star WR ($58Q/$32OL/$58WR)',
    scheme: 'CONV_11',
    qbCapM: 58,
    olCapM: 32,
    wrCapM: 58,
    qb: { speed: 76, accel: 80, power: 76, finesse: 94, awareness: 94 },
    ol: { speed: 71, accel: 76, power: 79, finesse: 78, awareness: 79 },
    olBlock: 78,
    wr1: { speed: 95, accel: 95, power: 74, finesse: 95, awareness: 93 },
    wr2: { speed: 93, accel: 93, power: 72, finesse: 92, awareness: 90 },
    sl: { speed: 91, accel: 92, power: 71, finesse: 90, awareness: 89 },
    te: { speed: 82, accel: 84, power: 77, finesse: 80, awareness: 81 },
    teBlock: 76,
    rb: { speed: 89, accel: 90, power: 81, finesse: 85, awareness: 83 },
    rbBlock: 69,
    plays: ['DAGGER', 'MESH', 'FOUR_VERTS', 'PA_FLOOD', 'QUICK_SLANT', 'INSIDE_ZONE', 'OUTSIDE_ZONE', 'DUO'],
    useRead3: false,
  },
];

function buildOffAgents(spec: OffArchetypeSpec, playId: CanonicalPlayId): SimAgent[] {
  const baseId = spec.scheme === 'CONV_11' ? 'CONV_11_SPREAD' : 'SHANAHAN_12_PA';
  const base = BASELINE_PHILOSOPHIES.find((p) => p.id === baseId)!;
  const profile: BaselineRosterProfile = {
    ...base,
    qb: spec.qb,
    ol: spec.ol,
    wr1: spec.wr1,
    wr2: spec.wr2,
    sl: spec.sl,
    te: spec.te,
    rb: spec.rb,
  };
  const agents = buildBaselinePlay(profile, playId).map((a) => {
    const c: SimAgent = JSON.parse(JSON.stringify(a));
    if (['LT', 'LG', 'C', 'RG', 'RT'].includes(c.pos) || ['LT', 'LG', 'C', 'RG', 'RT'].includes(c.id)) {
      c.blockRating = spec.olBlock;
    } else if (c.pos === 'TE') {
      c.blockRating = spec.teBlock;
    } else if (c.pos === 'RB') {
      c.blockRating = spec.rbBlock;
    }
    return c;
  });

  if (spec.useRead3 && playId === 'MESH') {
    const qb = agents.find((a) => a.pos === 'QB');
    if (qb) {
      qb.designedScrambleRead = {
        enabled: true,
        afterReadOrder: 2,
        minDecisionTimeSec: 1.85,
        voidCorridorCenterX: 0.0,
        voidCorridorHalfWidthX: 3.0,
        voidCorridorMaxY: 8.0,
        maxDefendersInVoid: 0,
        fallbackReceiverId: agents.find((a) => a.pos === 'RB' && a.assignment.role === 'ROUTE')?.id ?? 'RB',
        scrambleWaypoints: [
          { x: 0.0, y: -1.5 },
          { x: 0.4, y: 4.5 },
          { x: 0.6, y: 14.0 },
        ],
      };
    }
  }
  return agents;
}

// Fast Regret-Matching / Multiplicative-Weights Zero-Sum Nash Solver
function solveNashZeroSum(matrix: number[][], iters = 1200): { value: number; rowMix: number[]; colMix: number[] } {
  const m = matrix.length;
  const n = matrix[0].length;
  const rowSum = new Array(m).fill(0);
  const colSum = new Array(n).fill(0);
  const rowReg = new Array(m).fill(0);
  const colReg = new Array(n).fill(0);
  let p = new Array(m).fill(1 / m);
  let q = new Array(n).fill(1 / n);

  for (let t = 0; t < iters; t++) {
    const rowPay = new Array(m).fill(0);
    const colPay = new Array(n).fill(0);
    let val = 0;
    for (let i = 0; i < m; i++) {
      for (let j = 0; j < n; j++) {
        rowPay[i] += matrix[i][j] * q[j];
        colPay[j] += matrix[i][j] * p[i];
      }
      val += p[i] * rowPay[i];
    }
    for (let i = 0; i < m; i++) {
      rowReg[i] = Math.max(0, rowReg[i] + (rowPay[i] - val));
      rowSum[i] += p[i];
    }
    for (let j = 0; j < n; j++) {
      colReg[j] = Math.max(0, colReg[j] + (val - colPay[j]));
      colSum[j] += q[j];
    }
    const rTot = rowReg.reduce((a, b) => a + b, 0);
    const cTot = colReg.reduce((a, b) => a + b, 0);
    p = rTot > 1e-9 ? rowReg.map((v) => v / rTot) : new Array(m).fill(1 / m);
    q = cTot > 1e-9 ? colReg.map((v) => v / cTot) : new Array(n).fill(1 / n);
  }
  const rAvg = rowSum.map((v) => v / iters);
  const cAvg = colSum.map((v) => v / iters);
  let nashVal = 0;
  for (let i = 0; i < m; i++) {
    for (let j = 0; j < n; j++) {
      nashVal += rAvg[i] * matrix[i][j] * cAvg[j];
    }
  }
  return { value: nashVal, rowMix: rAvg, colMix: cAvg };
}

interface MatchupResult {
  offId: string;
  defId: string;
  nashEpa: number;
  meanRawEpa: number;
  impliedPpg: number;
  quickGameEpa: number;
  rushEpa: number;
  sackPct: number;
  pressPct: number;
  compPct: number;
  rushYpc: number;
  topOffPlay: string;
  topDefFront: string;
}

function runAnalysis(): void {
  const engine = new All22KinematicEngine();
  const REPS = 10;
  const matchups: MatchupResult[] = [];

  console.log('================================================================================');
  console.log('HYPOTHESIS #1 (PLAYOFF CLIFF) + #4 (FIXED $110M DEFENSIVE MONEYBALL) MATRIX');
  console.log('================================================================================');

  for (const off of OFF_ARCHETYPES) {
    for (const defSpec of DEF_ARCHETYPES) {
      const defRatings = defRatingsFromBudget(defSpec.budget);
      const fronts = defSpec.shellSubset ?? EVAL_FRONTS;
      const matrix: number[][] = [];

      let sumEpa = 0;
      let totalSnaps = 0;
      let qgEpaSum = 0;
      let qgSnaps = 0;
      let rushEpaSum = 0;
      let rushSnaps = 0;
      let rushYds = 0;
      let dropbacks = 0;
      let sacks = 0;
      let pressures = 0;
      let passAtts = 0;
      let comps = 0;

      for (let pi = 0; pi < off.plays.length; pi++) {
        const playId = off.plays[pi];
        const row: number[] = [];
        const isQuick = playId === 'QUICK_SLANT' || playId === 'MESH';
        const isRun = playId === 'INSIDE_ZONE' || playId === 'OUTSIDE_ZONE' || playId === 'DUO' || playId === 'PIN_PULL';

        for (let fi = 0; fi < fronts.length; fi++) {
          const frontId = fronts[fi];
          let cellEpa = 0;
          for (let r = 0; r < REPS; r++) {
            const offAgents = buildOffAgents(off, playId);
            const defAgents = applyDefBudget(buildAnyDefense(frontId), defRatings);
            const res = engine.simulatePlayFast([...offAgents, ...defAgents], 0.70, {
              down: 1,
              distance: 10,
              yardLineToGoal: 75,
            });
            cellEpa += res.epa;
            sumEpa += res.epa;
            totalSnaps++;

            if (isQuick) {
              qgEpaSum += res.epa;
              qgSnaps++;
            }
            if (isRun) {
              rushEpaSum += res.epa;
              rushYds += res.yards;
              rushSnaps++;
            } else {
              dropbacks++;
              if (res.sack) sacks++;
              if (res.pressured) pressures++;
              if (!res.sack && !res.scrambled) {
                passAtts++;
                if (res.completed) comps++;
              }
            }
          }
          row.push(cellEpa / REPS);
        }
        matrix.push(row);
      }

      const nash = solveNashZeroSum(matrix);
      const bestOffIdx = nash.rowMix.indexOf(Math.max(...nash.rowMix));
      const bestDefIdx = nash.colMix.indexOf(Math.max(...nash.colMix));
      const impliedPpg = +(22.0 + nash.value * 64.0).toFixed(2);

      const m: MatchupResult = {
        offId: off.id,
        defId: defSpec.id,
        nashEpa: +nash.value.toFixed(4),
        meanRawEpa: +(sumEpa / Math.max(1, totalSnaps)).toFixed(4),
        impliedPpg,
        quickGameEpa: +(qgEpaSum / Math.max(1, qgSnaps)).toFixed(4),
        rushEpa: +(rushEpaSum / Math.max(1, rushSnaps)).toFixed(4),
        sackPct: +((sacks / Math.max(1, dropbacks)) * 100).toFixed(2),
        pressPct: +((pressures / Math.max(1, dropbacks)) * 100).toFixed(2),
        compPct: +((comps / Math.max(1, passAtts)) * 100).toFixed(2),
        rushYpc: +(rushYds / Math.max(1, rushSnaps)).toFixed(2),
        topOffPlay: `${off.plays[bestOffIdx]} (${(nash.rowMix[bestOffIdx] * 100).toFixed(0)}%)`,
        topDefFront: `${fronts[bestDefIdx]} (${(nash.colMix[bestDefIdx] * 100).toFixed(0)}%)`,
      };
      matchups.push(m);
      console.log(
        `${off.id.padEnd(22)} vs ${defSpec.id.padEnd(25)} | Nash=${(m.nashEpa >= 0 ? '+' : '') + m.nashEpa.toFixed(3)} (${m.impliedPpg.toFixed(1)} PPG) | Press=${m.pressPct.toFixed(1)}% Sack=${m.sackPct.toFixed(1)}% YPC=${m.rushYpc.toFixed(2)} | QG=${(m.quickGameEpa >= 0 ? '+' : '') + m.quickGameEpa.toFixed(3)}`
      );
    }
  }

  // H1: Playoff-Gauntlet Cliff Comparison (Balanced $110M -> Moneyball Super-DL $110M & Playoff Elite $128M)
  const cliffSummary = OFF_ARCHETYPES.map((off) => {
    const vsBal = matchups.find((m) => m.offId === off.id && m.defId === 'DEF_BALANCED_110M')!;
    const vsMon = matchups.find((m) => m.offId === off.id && m.defId === 'DEF_TRENCH_MONSTER_110M')!;
    const vsPlayoff = matchups.find((m) => m.offId === off.id && m.defId === 'DEF_PLAYOFF_ELITE_128M')!;
    return {
      offId: off.id,
      shortLabel: off.shortLabel,
      olCapM: off.olCapM,
      nashVsBalanced: vsBal.nashEpa,
      nashVsSuperDL110: vsMon.nashEpa,
      nashVsPlayoff128: vsPlayoff.nashEpa,
      deltaNashVsSuperDL: +(vsMon.nashEpa - vsBal.nashEpa).toFixed(4),
      deltaNashVsPlayoff128: +(vsPlayoff.nashEpa - vsBal.nashEpa).toFixed(4),
      pressBalancedPct: vsBal.pressPct,
      pressSuperDLPct: vsMon.pressPct,
      deltaPressSuperDL: +(vsMon.pressPct - vsBal.pressPct).toFixed(2),
      sackBalancedPct: vsBal.sackPct,
      sackSuperDLPct: vsMon.sackPct,
      deltaSackSuperDL: +(vsMon.sackPct - vsBal.sackPct).toFixed(2),
      rushYpcBalanced: vsBal.rushYpc,
      rushYpcSuperDL: vsMon.rushYpc,
    };
  });

  // H4: Defensive $110M Moneyball Leaderboard across all 5 $165M offenses
  const defLeaderboard = DEF_ARCHETYPES.map((d) => {
    const rows = matchups.filter((m) => m.defId === d.id);
    const meanNashAllowed = rows.reduce((s, r) => s + r.nashEpa, 0) / rows.length;
    const meanRawAllowed = rows.reduce((s, r) => s + r.meanRawEpa, 0) / rows.length;
    const worstNashAllowed = Math.max(...rows.map((r) => r.nashEpa));
    const worstOff = rows.find((r) => r.nashEpa === worstNashAllowed)!;
    const meanQuickGameAllowed = rows.reduce((s, r) => s + r.quickGameEpa, 0) / rows.length;
    const meanPress = rows.reduce((s, r) => s + r.pressPct, 0) / rows.length;
    const meanSack = rows.reduce((s, r) => s + r.sackPct, 0) / rows.length;
    const meanYpc = rows.reduce((s, r) => s + r.rushYpc, 0) / rows.length;
    return {
      defId: d.id,
      label: d.label,
      strict110M: d.strict110M,
      totalCapM: d.totalCapM,
      budget: d.budget,
      meanNashAllowed: +meanNashAllowed.toFixed(4),
      meanRawAllowed: +meanRawAllowed.toFixed(4),
      meanPpgAllowed: +(22.0 + meanNashAllowed * 64.0).toFixed(2),
      worstNashAllowed: +worstNashAllowed.toFixed(4),
      worstOffenseAgainst: worstOff.offId,
      meanQuickGameAllowed: +meanQuickGameAllowed.toFixed(4),
      meanPressPct: +meanPress.toFixed(2),
      meanSackPct: +meanSack.toFixed(2),
      meanRushYpcAllowed: +meanYpc.toFixed(2),
    };
  }).sort((a, b) => a.meanNashAllowed - b.meanNashAllowed);

  console.log('\n--- H1: PLAYOFF-GAUNTLET OL CLIFF SUMMARY (Balanced $110M -> Super-DL $110M) ---');
  for (const c of cliffSummary) {
    console.log(
      `${c.shortLabel.padEnd(36)} | Bal=${c.nashVsBalanced >= 0 ? '+' : ''}${c.nashVsBalanced.toFixed(3)} -> SuperDL=${c.nashVsSuperDL110 >= 0 ? '+' : ''}${c.nashVsSuperDL110.toFixed(3)} (Δ=${c.deltaNashVsSuperDL >= 0 ? '+' : ''}${c.deltaNashVsSuperDL.toFixed(3)}) | Press ${c.pressBalancedPct.toFixed(1)}%->${c.pressSuperDLPct.toFixed(1)}% (Δ+${c.deltaPressSuperDL.toFixed(1)}%) | Sack ${c.sackBalancedPct.toFixed(1)}%->${c.sackSuperDLPct.toFixed(1)}%`
    );
  }

  console.log('\n--- H4: FIXED $110M DEFENSIVE MONEYBALL LEADERBOARD (LOWER = BETTER DEFENSE) ---');
  for (const d of defLeaderboard) {
    console.log(
      `${d.defId.padEnd(25)} ($${d.totalCapM}M) | MeanNash=${d.meanNashAllowed >= 0 ? '+' : ''}${d.meanNashAllowed.toFixed(3)} (${d.meanPpgAllowed.toFixed(1)} PA/G) | Worst=${d.worstNashAllowed >= 0 ? '+' : ''}${d.worstNashAllowed.toFixed(3)} | QG=${d.meanQuickGameAllowed >= 0 ? '+' : ''}${d.meanQuickGameAllowed.toFixed(3)} | Press=${d.meanPressPct}% YPC=${d.meanRushYpcAllowed}y`
    );
  }

  const outPath = path.resolve(process.cwd(), 'src/data/h1_h4_playoff_cliff_def_moneyball_report.json');
  fs.writeFileSync(
    outPath,
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        repsPerCell: REPS,
        frontsEvaluated: EVAL_FRONTS,
        cliffSummary,
        defLeaderboard,
        matchups,
      },
      null,
      2
    )
  );
  console.log(`\nWrote ${outPath}`);
}

runAnalysis();
