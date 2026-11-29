import fs from 'node:fs';
import path from 'node:path';
import { All22KinematicEngine, SimAgent } from './engine.js';
import { buildModern2027Defense, ModernDefFrontId } from './vanguard_2027_playbook.js';
import {
  BASELINE_PHILOSOPHIES,
  BaselineRosterProfile,
  buildBaselinePlay,
  CanonicalPlayId,
} from './canonical_baselines.js';

type DefGroupKey = 'EDGE' | 'IDL' | 'LB' | 'DB';

interface RatingsBlock {
  speed: number;
  accel: number;
  power: number;
  finesse: number;
  awareness: number;
}

const FRONTS: ModernDefFrontId[] = [
  'NICKEL_OVER_C3',
  'NICKEL_UNDER_C1',
  'NICKEL_SIM_C2',
  'BASE_34_BEAR_C4',
  'BASE_43_OVER_C1',
  'DIME_QUARTERS_MATCH',
];

const DEEP_SHOT_PLAYS: CanonicalPlayId[] = ['FOUR_VERTS', 'DAGGER', 'PA_FLOOD', 'PA_UC_BOOT', 'QUICK_SLANT'];
const MIXED_SHAN_PLAYS: CanonicalPlayId[] = [
  'PA_UC_BOOT',
  'PA_FLOOD',
  'DAGGER',
  'FOUR_VERTS',
  'QUICK_SLANT',
  'MESH',
  'PIN_PULL',
  'OUTSIDE_ZONE',
];
const MIXED_CONV_PLAYS: CanonicalPlayId[] = [
  'FOUR_VERTS',
  'DAGGER',
  'PA_FLOOD',
  'QUICK_SLANT',
  'MESH',
  'INSIDE_ZONE',
  'OUTSIDE_ZONE',
  'DUO',
];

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
    if (c.side === 'DEF') c.ratings = { ...ratings[classifyDefUnit(c)] };
    return c;
  });
}

function solveNash(matrix: number[][], iters = 1000): number {
  const m = matrix.length;
  const n = matrix[0].length;
  const rSum = new Array(m).fill(0);
  const cSum = new Array(n).fill(0);
  const rReg = new Array(m).fill(0);
  const cReg = new Array(n).fill(0);
  let p = new Array(m).fill(1 / m);
  let q = new Array(n).fill(1 / n);
  for (let t = 0; t < iters; t++) {
    const rPay = new Array(m).fill(0);
    const cPay = new Array(n).fill(0);
    let val = 0;
    for (let i = 0; i < m; i++) {
      for (let j = 0; j < n; j++) {
        rPay[i] += matrix[i][j] * q[j];
        cPay[j] += matrix[i][j] * p[i];
      }
      val += p[i] * rPay[i];
    }
    for (let i = 0; i < m; i++) {
      rReg[i] = Math.max(0, rReg[i] + (rPay[i] - val));
      rSum[i] += p[i];
    }
    for (let j = 0; j < n; j++) {
      cReg[j] = Math.max(0, cReg[j] + (val - cPay[j]));
      cSum[j] += q[j];
    }
    const rt = rReg.reduce((a, b) => a + b, 0);
    const ct = cReg.reduce((a, b) => a + b, 0);
    p = rt > 1e-9 ? rReg.map((v) => v / rt) : new Array(m).fill(1 / m);
    q = ct > 1e-9 ? cReg.map((v) => v / ct) : new Array(n).fill(1 / n);
  }
  const rAvg = rSum.map((v) => v / iters);
  const cAvg = cSum.map((v) => v / iters);
  let v = 0;
  for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) v += rAvg[i] * matrix[i][j] * cAvg[j];
  return v;
}

interface OffRosterConfig {
  id: string;
  label: string;
  scheme: 'SHANAHAN_12_PA' | 'CONV_11_SPREAD';
  plays: CanonicalPlayId[];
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
  useRead3: boolean;
}

function buildOff(cfg: OffRosterConfig, playId: CanonicalPlayId): SimAgent[] {
  const base = BASELINE_PHILOSOPHIES.find((p) => p.id === cfg.scheme)!;
  const prof: BaselineRosterProfile = {
    ...base,
    qb: cfg.qb,
    ol: cfg.ol,
    wr1: cfg.wr1,
    wr2: cfg.wr2,
    sl: cfg.sl,
    te: cfg.te,
    rb: cfg.rb,
  };
  const agents = buildBaselinePlay(prof, playId).map((a) => {
    const c: SimAgent = JSON.parse(JSON.stringify(a));
    if (['LT', 'LG', 'C', 'RG', 'RT'].includes(c.pos)) c.blockRating = cfg.olBlock;
    else if (c.pos === 'TE') c.blockRating = cfg.teBlock;
    else if (c.pos === 'RB') c.blockRating = cfg.rbBlock;
    return c;
  });
  if (cfg.useRead3 && playId === 'MESH') {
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
        fallbackReceiverId: 'RB',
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

interface BatchStats {
  meanEpa: number;
  nashEpa: number;
  impliedPpg: number;
  impliedWins17: number;
  compPct: number;
  deepCompPct: number;
  dpiRatePct: number;
  deepDpiRatePct: number;
  dpiYdsPer100Db: number;
  meanDpiSpotYds: number;
  sackPct: number;
  pressPct: number;
  intPct: number;
}

function evalMatchup(
  engine: All22KinematicEngine,
  offCfg: OffRosterConfig,
  defRatings: Record<DefGroupKey, RatingsBlock>,
  enableDeepWrDpi: boolean,
  reps: number
): BatchStats {
  const mat: number[][] = [];
  let sumEpa = 0;
  let snaps = 0;
  let dbs = 0;
  let sacks = 0;
  let press = 0;
  let passAtt = 0;
  let comps = 0;
  let ints = 0;
  let dpis = 0;
  let dpiYdsTotal = 0;
  let deepAtt = 0;
  let deepComps = 0;
  let deepDpis = 0;

  for (const playId of offCfg.plays) {
    const row: number[] = [];
    for (const frontId of FRONTS) {
      let cellSum = 0;
      for (let r = 0; r < reps; r++) {
        const off = buildOff(offCfg, playId);
        const def = applyDefBudget(buildModern2027Defense(frontId), defRatings);
        const out = engine.simulatePlayFast([...off, ...def], 0.70, {
          down: 1,
          distance: 10,
          yardLineToGoal: 75,
          enableDeepWrDpi,
        });
        cellSum += out.epa;
        sumEpa += out.epa;
        snaps++;

        const isPassSnap =
          out.sack || out.completed || out.intercepted || out.dpi || out.terminationReason === 'INCOMPLETE';
        if (isPassSnap) {
          dbs++;
          if (out.pressured) press++;
          if (out.sack) sacks++;
          else {
            passAtt++;
            const isDeep = (out.airYards ?? 0) >= 13.5 || (out.dpi && out.yards >= 13.5);
            if (isDeep) deepAtt++;
            if (out.completed) {
              comps++;
              if (isDeep) deepComps++;
            } else if (out.dpi) {
              dpis++;
              dpiYdsTotal += out.yards;
              if (isDeep) deepDpis++;
            } else if (out.intercepted) {
              ints++;
            }
          }
        }
      }
      row.push(cellSum / reps);
    }
    mat.push(row);
  }

  const meanEpa = sumEpa / Math.max(1, snaps);
  const nashEpa = solveNash(mat);
  const impliedPpg = 22.0 + meanEpa * 64.0;
  const pf = Math.max(8, impliedPpg);
  const winPct = Math.pow(pf, 2.37) / (Math.pow(pf, 2.37) + Math.pow(22.0, 2.37));
  return {
    meanEpa: +meanEpa.toFixed(4),
    nashEpa: +nashEpa.toFixed(4),
    impliedPpg: +impliedPpg.toFixed(2),
    impliedWins17: +(winPct * 17).toFixed(2),
    compPct: +((comps / Math.max(1, passAtt - dpis)) * 100).toFixed(2),
    deepCompPct: +((deepComps / Math.max(1, deepAtt - deepDpis)) * 100).toFixed(2),
    dpiRatePct: +((dpis / Math.max(1, passAtt)) * 100).toFixed(2),
    deepDpiRatePct: +((deepDpis / Math.max(1, deepAtt)) * 100).toFixed(2),
    dpiYdsPer100Db: +((dpiYdsTotal / Math.max(1, dbs)) * 100).toFixed(1),
    meanDpiSpotYds: dpis > 0 ? +(dpiYdsTotal / dpis).toFixed(1) : 0,
    sackPct: +((sacks / Math.max(1, dbs)) * 100).toFixed(2),
    pressPct: +((press / Math.max(1, dbs)) * 100).toFixed(2),
    intPct: +((ints / Math.max(1, passAtt - dpis)) * 100).toFixed(2),
  };
}

function runStudy(): void {
  const engine = new All22KinematicEngine();
  const REPS = 14;

  const WR_BUDGET = {
    wr1: { speed: 88, accel: 88, power: 70, finesse: 86, awareness: 85 },
    wr2: { speed: 86, accel: 86, power: 68, finesse: 83, awareness: 83 },
    sl: { speed: 86, accel: 87, power: 67, finesse: 84, awareness: 84 },
  };
  const WR_AVG = {
    wr1: { speed: 91, accel: 91, power: 72, finesse: 89, awareness: 88 },
    wr2: { speed: 89, accel: 89, power: 70, finesse: 87, awareness: 86 },
    sl: { speed: 88, accel: 89, power: 69, finesse: 86, awareness: 86 },
  };
  const WR_ELITE = {
    wr1: { speed: 95, accel: 95, power: 75, finesse: 96, awareness: 95 },
    wr2: { speed: 93, accel: 93, power: 73, finesse: 93, awareness: 92 },
    sl: { speed: 91, accel: 92, power: 71, finesse: 91, awareness: 90 },
  };

  const QB_AVG: RatingsBlock = { speed: 81, accel: 83, power: 80, finesse: 88, awareness: 88 };
  const QB_MID_MOB: RatingsBlock = { speed: 89, accel: 90, power: 85, finesse: 84, awareness: 83 };
  const QB_ELITE: RatingsBlock = { speed: 74, accel: 78, power: 75, finesse: 95, awareness: 95 };

  const OL_LOW: RatingsBlock = { speed: 71, accel: 76, power: 79, finesse: 78, awareness: 79 };
  const OL_SQUEEZED: RatingsBlock = { speed: 74, accel: 79, power: 83, finesse: 82, awareness: 83 };
  const OL_GOOD: RatingsBlock = { speed: 78, accel: 84, power: 89, finesse: 88, awareness: 88 };
  const OL_ELITE: RatingsBlock = { speed: 81, accel: 87, power: 93, finesse: 92, awareness: 92 };

  const TE_LOW: RatingsBlock = { speed: 82, accel: 84, power: 77, finesse: 80, awareness: 81 };
  const TE_AVG: RatingsBlock = { speed: 85, accel: 86, power: 83, finesse: 85, awareness: 85 };
  const TE_ELITE: RatingsBlock = { speed: 88, accel: 89, power: 88, finesse: 89, awareness: 89 };

  const RB_AVG: RatingsBlock = { speed: 90, accel: 91, power: 82, finesse: 86, awareness: 85 };

  const DEF_BALANCED = defRatingsFromBudget({ EDGE: 28, IDL: 22, LB: 16, DB: 44 });
  const DEF_TRENCH_MONSTER = defRatingsFromBudget({ EDGE: 44, IDL: 34, LB: 8, DB: 24 });
  const DEF_NO_FLY_ZONE = defRatingsFromBudget({ EDGE: 14, IDL: 12, LB: 22, DB: 62 });
  const DEF_LOW_DB_ONLY = defRatingsFromBudget({ EDGE: 28, IDL: 22, LB: 16, DB: 24 });
  const DEF_HIGH_DB_ONLY = defRatingsFromBudget({ EDGE: 28, IDL: 22, LB: 16, DB: 62 });

  console.log('================================================================================');
  console.log('HYPOTHESIS #6: DEEP-BALL WR TRACKING & NFL SPOT-FOUL DPI ARBITRAGE STUDY');
  console.log('================================================================================');

  // PART A: Empirical Calibration Check (Avg WR vs Balanced Def)
  const calBaseCfg: OffRosterConfig = {
    id: 'CAL_AVG',
    label: 'League-Avg Deep-Shot Pass Mix',
    scheme: 'CONV_11_SPREAD',
    plays: DEEP_SHOT_PLAYS,
    qb: QB_AVG,
    ol: OL_GOOD,
    olBlock: 86,
    ...WR_AVG,
    te: TE_AVG,
    teBlock: 84,
    rb: RB_AVG,
    rbBlock: 72,
    useRead3: false,
  };
  const calOff = evalMatchup(engine, calBaseCfg, DEF_BALANCED, false, REPS);
  const calOn = evalMatchup(engine, calBaseCfg, DEF_BALANCED, true, REPS);
  console.log(
    `\n[PART A CALIBRATION] DPI OFF: Comp=${calOff.compPct}% DeepComp=${calOff.deepCompPct}% EPA=${calOff.meanEpa}`
  );
  console.log(
    `[PART A CALIBRATION] DPI ON : Comp=${calOn.compPct}% DeepComp=${calOn.deepCompPct}% | OverallDPI=${calOn.dpiRatePct}% DeepDPI=${calOn.deepDpiRatePct}% AvgSpot=${calOn.meanDpiSpotYds}y | EPA=${calOn.meanEpa}`
  );

  // PART B: WR (+$28M) & DB (+$36M) Cap ROI — DPI OFF vs DPI ON
  const wrLoCfg: OffRosterConfig = { ...calBaseCfg, id: 'WR_LO', plays: DEEP_SHOT_PLAYS, ...WR_BUDGET };
  const wrHiCfg: OffRosterConfig = { ...calBaseCfg, id: 'WR_HI', plays: DEEP_SHOT_PLAYS, ...WR_ELITE };

  const wrLoOff = evalMatchup(engine, wrLoCfg, DEF_BALANCED, false, REPS);
  const wrHiOff = evalMatchup(engine, wrHiCfg, DEF_BALANCED, false, REPS);
  const wrLoOn = evalMatchup(engine, wrLoCfg, DEF_BALANCED, true, REPS);
  const wrHiOn = evalMatchup(engine, wrHiCfg, DEF_BALANCED, true, REPS);

  // DB (+$36M: $24M DB -> $62M DB) facing Elite Alpha WR Deep-Shot Offense!
  const dbLoOff = evalMatchup(engine, wrHiCfg, DEF_LOW_DB_ONLY, false, REPS);
  const dbHiOff = evalMatchup(engine, wrHiCfg, DEF_HIGH_DB_ONLY, false, REPS);
  const dbLoOn = evalMatchup(engine, wrHiCfg, DEF_LOW_DB_ONLY, true, REPS);
  const dbHiOn = evalMatchup(engine, wrHiCfg, DEF_HIGH_DB_ONLY, true, REPS);

  const partB = {
    wrLeverageDeepPass: {
      dpiOff: {
        deltaEpa: +(wrHiOff.meanEpa - wrLoOff.meanEpa).toFixed(4),
        deltaWins17: +(wrHiOff.impliedWins17 - wrLoOff.impliedWins17).toFixed(2),
        winsPer10M: +(((wrHiOff.impliedWins17 - wrLoOff.impliedWins17) / 28) * 10).toFixed(2),
        deepCompLo: wrLoOff.deepCompPct,
        deepCompHi: wrHiOff.deepCompPct,
      },
      dpiOn: {
        deltaEpa: +(wrHiOn.meanEpa - wrLoOn.meanEpa).toFixed(4),
        deltaWins17: +(wrHiOn.impliedWins17 - wrLoOn.impliedWins17).toFixed(2),
        winsPer10M: +(((wrHiOn.impliedWins17 - wrLoOn.impliedWins17) / 28) * 10).toFixed(2),
        deepCompLo: wrLoOn.deepCompPct,
        deepCompHi: wrHiOn.deepCompPct,
        dpiRateLoPct: wrLoOn.dpiRatePct,
        dpiRateHiPct: wrHiOn.dpiRatePct,
        deepDpiRateHiPct: wrHiOn.deepDpiRatePct,
        dpiYdsPer100DbLo: wrLoOn.dpiYdsPer100Db,
        dpiYdsPer100DbHi: wrHiOn.dpiYdsPer100Db,
      },
    },
    dbLeverageVsAlphaWr: {
      dpiOff: {
        deltaEpaAllowed: +(dbHiOff.meanEpa - dbLoOff.meanEpa).toFixed(4),
        deltaPaG: +(dbHiOff.impliedPpg - dbLoOff.impliedPpg).toFixed(2),
        deltaDefWins17: +(dbLoOff.impliedWins17 - dbHiOff.impliedWins17).toFixed(2),
        winsPer10M: +(((dbLoOff.impliedWins17 - dbHiOff.impliedWins17) / 38) * 10).toFixed(2),
      },
      dpiOn: {
        deltaEpaAllowed: +(dbHiOn.meanEpa - dbLoOn.meanEpa).toFixed(4),
        deltaPaG: +(dbHiOn.impliedPpg - dbLoOn.impliedPpg).toFixed(2),
        deltaDefWins17: +(dbLoOn.impliedWins17 - dbHiOn.impliedWins17).toFixed(2),
        winsPer10M: +(((dbLoOn.impliedWins17 - dbHiOn.impliedWins17) / 38) * 10).toFixed(2),
        dpiRateLoDbPct: dbLoOn.dpiRatePct,
        dpiRateHiDbPct: dbHiOn.dpiRatePct,
        deepDpiLoDbPct: dbLoOn.deepDpiRatePct,
        deepDpiHiDbPct: dbHiOn.deepDpiRatePct,
        dpiYdsPer100DbLoDb: dbLoOn.dpiYdsPer100Db,
        dpiYdsPer100DbHiDb: dbHiOn.dpiYdsPer100Db,
      },
    },
  };

  console.log('\n[PART B WR & DB CAP ROI — DPI OFF vs DPI ON]');
  console.log('  WR (+$28M) DPI OFF:', JSON.stringify(partB.wrLeverageDeepPass.dpiOff));
  console.log('  WR (+$28M) DPI ON :', JSON.stringify(partB.wrLeverageDeepPass.dpiOn));
  console.log('  DB (+$38M) vs Alpha WR DPI OFF:', JSON.stringify(partB.dbLeverageVsAlphaWr.dpiOff));
  console.log('  DB (+$38M) vs Alpha WR DPI ON :', JSON.stringify(partB.dbLeverageVsAlphaWr.dpiOn));

  // PART C: Fixed $165M Offenses vs Fixed $110M Defenses (Testing Alpha-WR DPI Hunter & Super-DL Bargain DBs!)
  const OFF_PORTFOLIOS: OffRosterConfig[] = [
    {
      id: 'TRENCH_BULLY_R3',
      label: 'Trench Bully R3 ($22Q/$74OL/$33WR/$26TE)',
      scheme: 'SHANAHAN_12_PA',
      plays: MIXED_SHAN_PLAYS,
      qb: QB_MID_MOB,
      ol: OL_ELITE,
      olBlock: 93,
      ...WR_BUDGET,
      te: TE_ELITE,
      teBlock: 89,
      rb: RB_AVG,
      rbBlock: 73,
      useRead3: true,
    },
    {
      id: 'ALPHA_WR_DPI_HUNTER_22M_QB',
      label: 'Alpha-WR DPI Hunter ($22Q/$60OL/$58WR/$16TE)',
      scheme: 'SHANAHAN_12_PA',
      plays: MIXED_SHAN_PLAYS,
      qb: QB_MID_MOB,
      ol: OL_GOOD,
      olBlock: 88,
      ...WR_ELITE,
      te: TE_AVG,
      teBlock: 84,
      rb: RB_AVG,
      rbBlock: 71,
      useRead3: true,
    },
    {
      id: 'SHAN12_60M_POCKET',
      label: 'Shan-12 $60M Pocket ($60Q/$44OL/$39WR/$14TE)',
      scheme: 'SHANAHAN_12_PA',
      plays: MIXED_SHAN_PLAYS,
      qb: QB_ELITE,
      ol: OL_SQUEEZED,
      olBlock: 83,
      ...WR_AVG,
      te: TE_AVG,
      teBlock: 80,
      rb: RB_AVG,
      rbBlock: 70,
      useRead3: false,
    },
    {
      id: 'AIR_RAID_STAR_WR_32M_OL',
      label: 'Air-Raid Star WR ($58Q/$32OL/$58WR/$10TE)',
      scheme: 'CONV_11_SPREAD',
      plays: MIXED_CONV_PLAYS,
      qb: QB_ELITE,
      ol: OL_LOW,
      olBlock: 78,
      ...WR_ELITE,
      te: TE_LOW,
      teBlock: 76,
      rb: RB_AVG,
      rbBlock: 69,
      useRead3: false,
    },
  ];

  const DEF_PORTFOLIOS = [
    { id: 'DEF_BALANCED_110M', label: 'Balanced $110M', ratings: DEF_BALANCED },
    { id: 'DEF_TRENCH_MONSTER_110M', label: 'Super-DL $110M ($24M DB)', ratings: DEF_TRENCH_MONSTER },
    { id: 'DEF_NO_FLY_ZONE_110M', label: 'No-Fly-Zone $110M ($62M DB)', ratings: DEF_NO_FLY_ZONE },
  ];

  const matrixResults = [];
  console.log('\n[PART C: $165M OFFENSE × $110M DEFENSE — DPI OFF vs DPI ON]');
  for (const off of OFF_PORTFOLIOS) {
    for (const def of DEF_PORTFOLIOS) {
      const mOff = evalMatchup(engine, off, def.ratings, false, REPS);
      const mOn = evalMatchup(engine, off, def.ratings, true, REPS);
      const row = {
        offId: off.id,
        offLabel: off.label,
        defId: def.id,
        defLabel: def.label,
        nashDpiOff: mOff.nashEpa,
        nashDpiOn: mOn.nashEpa,
        deltaNashFromDpi: +(mOn.nashEpa - mOff.nashEpa).toFixed(4),
        meanEpaDpiOff: mOff.meanEpa,
        meanEpaDpiOn: mOn.meanEpa,
        deltaMeanEpaFromDpi: +(mOn.meanEpa - mOff.meanEpa).toFixed(4),
        dpiRatePct: mOn.dpiRatePct,
        deepDpiRatePct: mOn.deepDpiRatePct,
        dpiYdsPer100Db: mOn.dpiYdsPer100Db,
        deepCompOnPct: mOn.deepCompPct,
        sackOnPct: mOn.sackPct,
        pressOnPct: mOn.pressPct,
      };
      matrixResults.push(row);
      console.log(
        `${off.id.padEnd(27)} vs ${def.id.padEnd(23)} | Nash: ${row.nashDpiOff >= 0 ? '+' : ''}${row.nashDpiOff.toFixed(3)} -> ${row.nashDpiOn >= 0 ? '+' : ''}${row.nashDpiOn.toFixed(3)} (Δ${row.deltaNashFromDpi >= 0 ? '+' : ''}${row.deltaNashFromDpi.toFixed(3)}) | DPI=${row.dpiRatePct}% (Deep=${row.deepDpiRatePct}%, ${row.dpiYdsPer100Db}y/100DB) | Sack=${row.sackOnPct}%`
      );
    }
  }

  // Summarize Defense rankings under DPI OFF vs DPI ON
  const defSummary = DEF_PORTFOLIOS.map((d) => {
    const rows = matrixResults.filter((r) => r.defId === d.id);
    const meanOff = rows.reduce((s, r) => s + r.nashDpiOff, 0) / rows.length;
    const meanOn = rows.reduce((s, r) => s + r.nashDpiOn, 0) / rows.length;
    const avgDpiYds = rows.reduce((s, r) => s + r.dpiYdsPer100Db, 0) / rows.length;
    return {
      defId: d.id,
      defLabel: d.label,
      meanNashAllowedDpiOff: +meanOff.toFixed(4),
      meanNashAllowedDpiOn: +meanOn.toFixed(4),
      deltaNashAllowedFromDpi: +(meanOn - meanOff).toFixed(4),
      avgDpiYdsSurrenderedPer100Db: +avgDpiYds.toFixed(1),
    };
  });

  console.log('\n[DEFENSE LEADERBOARD SHIFT UNDER NFL SPOT-FOUL DPI]');
  for (const d of defSummary) {
    console.log(
      `  ${d.defId.padEnd(24)} | DPI OFF=${d.meanNashAllowedDpiOff >= 0 ? '+' : ''}${d.meanNashAllowedDpiOff.toFixed(3)} -> DPI ON=${d.meanNashAllowedDpiOn >= 0 ? '+' : ''}${d.meanNashAllowedDpiOn.toFixed(3)} (Δ${d.deltaNashAllowedFromDpi >= 0 ? '+' : ''}${d.deltaNashAllowedFromDpi.toFixed(3)}) | DPI Yds/100DB=${d.avgDpiYdsSurrenderedPer100Db}y`
    );
  }

  const outPath = path.resolve(process.cwd(), 'src/data/h6_deep_wr_dpi_arbitrage_report.json');
  fs.writeFileSync(
    outPath,
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        repsPerCell: REPS,
        calibration: { dpiOff: calOff, dpiOn: calOn },
        partB,
        defSummary,
        matrixResults,
      },
      null,
      2
    )
  );
  console.log(`\nWrote ${outPath}`);
}

runStudy();
