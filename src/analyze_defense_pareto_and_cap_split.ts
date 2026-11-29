import fs from 'node:fs';
import path from 'node:path';
import { All22KinematicEngine, SimAgent } from './engine.js';
import {
  buildModern2027Defense,
  ModernDefFrontId,
} from './vanguard_2027_playbook.js';
import {
  BASELINE_PHILOSOPHIES,
  BaselineRosterProfile,
  buildBaselinePlay,
  CanonicalPlayId,
} from './canonical_baselines.js';

type DefGroupKey = 'EDGE' | 'IDL' | 'LB' | 'DB';
const DEF_GROUPS: DefGroupKey[] = ['EDGE', 'IDL', 'LB', 'DB'];

interface RatingsBlock {
  speed: number;
  accel: number;
  power: number;
  finesse: number;
  awareness: number;
}

const DEF_TIERS: Record<
  DefGroupKey,
  {
    lowCapM: number;
    highCapM: number;
    deltaCapM: number;
    lowRatings: RatingsBlock;
    highRatings: RatingsBlock;
  }
> = {
  EDGE: {
    lowCapM: 14,
    highCapM: 44,
    deltaCapM: 30,
    lowRatings: { speed: 82, accel: 83, power: 82, finesse: 81, awareness: 81 },
    highRatings: { speed: 89, accel: 90, power: 93, finesse: 94, awareness: 91 },
  },
  IDL: {
    lowCapM: 10,
    highCapM: 34,
    deltaCapM: 24,
    lowRatings: { speed: 71, accel: 75, power: 83, finesse: 80, awareness: 81 },
    highRatings: { speed: 78, accel: 82, power: 94, finesse: 92, awareness: 91 },
  },
  LB: {
    lowCapM: 8,
    highCapM: 26,
    deltaCapM: 18,
    lowRatings: { speed: 84, accel: 85, power: 82, finesse: 80, awareness: 82 },
    highRatings: { speed: 89, accel: 90, power: 88, finesse: 89, awareness: 94 },
  },
  DB: {
    lowCapM: 26,
    highCapM: 62,
    deltaCapM: 36,
    lowRatings: { speed: 87, accel: 88, power: 70, finesse: 82, awareness: 82 },
    highRatings: { speed: 93, accel: 94, power: 78, finesse: 93, awareness: 93 },
  },
};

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

function applyDefTier(agents: SimAgent[], tiers: Record<DefGroupKey, RatingsBlock>): SimAgent[] {
  return agents.map((a) => {
    const c: SimAgent = JSON.parse(JSON.stringify(a));
    if (c.side === 'DEF') {
      c.ratings = { ...tiers[classifyDefUnit(c)] };
    }
    return c;
  });
}

// Reference Offense & Defense for Part A & Part B
const EVAL_FRONTS: ModernDefFrontId[] = [
  'NICKEL_OVER_C3',
  'NICKEL_UNDER_C1',
  'NICKEL_SIM_C2',
  'BASE_34_BEAR_C4',
  'DIME_QUARTERS_MATCH',
  'VIKINGS_MUG_CROSSDOG_C0',
];

const EVAL_PLAYS: CanonicalPlayId[] = [
  'PA_UC_BOOT',
  'QUICK_SLANT',
  'DAGGER',
  'MESH',
  'FOUR_VERTS',
  'OUTSIDE_ZONE',
  'DUO',
  'PIN_PULL',
];

function buildOffenseByCap(offCapM: number, strategy: 'TRENCH_OPTIMAL' | 'STAR_QB_HEAVY'): {
  profile: BaselineRosterProfile;
  olBlock: number;
  teBlock: number;
  rbBlock: number;
} {
  // Total cap $275M; scale offensive budget cleanly from $123.75M (45%) to $192.5M (70%)
  const tAll = Math.max(0, Math.min(1, (offCapM - 110) / (195 - 110)));
  const base = BASELINE_PHILOSOPHIES.find((p) => p.id === 'SHANAHAN_12_PA')!;

  if (strategy === 'TRENCH_OPTIMAL') {
    // Allocate marginal dollars to OL -> TE -> RB -> WR while keeping a $22M mobile QB
    const olT = Math.min(1, tAll * 1.25 + 0.15);
    const teT = Math.min(1, tAll * 1.15 + 0.12);
    const rbT = Math.min(1, tAll * 1.10 + 0.10);
    const wrT = Math.min(1, tAll * 0.85);
    const qbT = Math.min(0.45, tAll * 0.45);
    const ol = lerpBlock({ speed: 71, accel: 76, power: 79, finesse: 78, awareness: 79 }, { speed: 81, accel: 87, power: 94, finesse: 93, awareness: 93 }, olT);
    const te = lerpBlock({ speed: 82, accel: 84, power: 77, finesse: 80, awareness: 81 }, { speed: 88, accel: 89, power: 89, finesse: 90, awareness: 90 }, teT);
    const rb = lerpBlock({ speed: 89, accel: 90, power: 80, finesse: 84, awareness: 83 }, { speed: 93, accel: 94, power: 87, finesse: 91, awareness: 89 }, rbT);
    const wr1 = lerpBlock({ speed: 88, accel: 88, power: 70, finesse: 86, awareness: 85 }, { speed: 95, accel: 95, power: 74, finesse: 95, awareness: 93 }, wrT);
    const wr2 = { ...wr1, speed: wr1.speed - 2, accel: wr1.accel - 2, finesse: wr1.finesse - 3, awareness: wr1.awareness - 3 };
    const sl = { ...wr1, speed: wr1.speed - 3, accel: wr1.accel - 2, finesse: wr1.finesse - 3, awareness: wr1.awareness - 2 };
    const qb = lerpBlock({ speed: 89, accel: 90, power: 85, finesse: 83, awareness: 82 }, { speed: 90, accel: 91, power: 87, finesse: 91, awareness: 90 }, qbT);
    return {
      profile: { ...base, ol, te, rb, wr1, wr2, sl, qb },
      olBlock: clampR(78 + Math.pow(olT, 0.9) * 16),
      teBlock: clampR(76 + Math.pow(teT, 0.9) * 14),
      rbBlock: clampR(68 + rbT * 10),
    };
  } else {
    // Star QB ($60M) + WR1 first -> squeezes OL heavily below 60% cap!
    const olT = Math.max(0, (offCapM - 132) / 60);
    const wrT = Math.min(1, tAll * 1.1 + 0.15);
    const teT = Math.max(0, (offCapM - 125) / 65);
    const rbT = Math.max(0, (offCapM - 120) / 70);
    const ol = lerpBlock({ speed: 70, accel: 75, power: 77, finesse: 76, awareness: 77 }, { speed: 80, accel: 86, power: 92, finesse: 91, awareness: 91 }, olT);
    const te = lerpBlock({ speed: 82, accel: 84, power: 76, finesse: 80, awareness: 80 }, { speed: 88, accel: 89, power: 88, finesse: 89, awareness: 89 }, teT);
    const rb = lerpBlock({ speed: 89, accel: 90, power: 79, finesse: 83, awareness: 82 }, { speed: 92, accel: 93, power: 86, finesse: 90, awareness: 88 }, rbT);
    const wr1 = lerpBlock({ speed: 89, accel: 89, power: 70, finesse: 88, awareness: 87 }, { speed: 95, accel: 95, power: 74, finesse: 95, awareness: 93 }, wrT);
    const wr2 = { ...wr1, speed: wr1.speed - 2, accel: wr1.accel - 2, finesse: wr1.finesse - 3, awareness: wr1.awareness - 3 };
    const sl = { ...wr1, speed: wr1.speed - 3, accel: wr1.accel - 2, finesse: wr1.finesse - 3, awareness: wr1.awareness - 2 };
    const qb: RatingsBlock = { speed: 75, accel: 79, power: 75, finesse: 95, awareness: 95 };
    return {
      profile: { ...base, ol, te, rb, wr1, wr2, sl, qb },
      olBlock: clampR(76 + Math.pow(olT, 0.9) * 16),
      teBlock: clampR(75 + Math.pow(teT, 0.9) * 14),
      rbBlock: clampR(67 + rbT * 10),
    };
  }
}

function buildDefenseByCap(defCapM: number): Record<DefGroupKey, RatingsBlock> {
  // Total defensive spend across 11 starters ranges $82.5M (30%) -> $151.25M (55%)
  // Low sum = $58M, High sum = $166M -> linear scaling across all 4 units
  const t = Math.max(0, Math.min(1, (defCapM - 58) / (166 - 58)));
  return {
    EDGE: lerpBlock(DEF_TIERS.EDGE.lowRatings, DEF_TIERS.EDGE.highRatings, t),
    IDL: lerpBlock(DEF_TIERS.IDL.lowRatings, DEF_TIERS.IDL.highRatings, t),
    LB: lerpBlock(DEF_TIERS.LB.lowRatings, DEF_TIERS.LB.highRatings, t),
    DB: lerpBlock(DEF_TIERS.DB.lowRatings, DEF_TIERS.DB.highRatings, t),
  };
}

function evalMatchup(
  engine: All22KinematicEngine,
  offSpec: { profile: BaselineRosterProfile; olBlock: number; teBlock: number; rbBlock: number },
  defTiers: Record<DefGroupKey, RatingsBlock>,
  repsPerCell: number
) {
  let epaSum = 0;
  let total = 0;
  let passCnt = 0;
  let sackCnt = 0;
  let pressCnt = 0;
  let compCnt = 0;
  let intCnt = 0;
  let yacSum = 0;
  let yacCnt = 0;
  let runCnt = 0;
  let runYds = 0;

  for (const pid of EVAL_PLAYS) {
    for (const fid of EVAL_FRONTS) {
      for (let r = 0; r < repsPerCell; r++) {
        const off = buildBaselinePlay(offSpec.profile, pid).map((a) => {
          const c: SimAgent = JSON.parse(JSON.stringify(a));
          if (['LT', 'LG', 'C', 'RG', 'RT'].includes(c.pos)) c.blockRating = offSpec.olBlock;
          else if (c.pos === 'TE' || c.id === 'TE') c.blockRating = offSpec.teBlock;
          else if (c.id === 'RB') c.blockRating = offSpec.rbBlock;
          else if (c.id === 'QB') c.blockRating = 48;
          return c;
        });
        const def = applyDefTier(buildModern2027Defense(fid), defTiers);
        const fast = engine.simulatePlayFast([...off, ...def], 0.65, { down: 1, distance: 10, yardLineToGoal: 65 });
        epaSum += fast.epa;
        total++;
        const isPass = fast.completed || fast.intercepted || fast.sack || fast.terminationReason === 'INCOMPLETE';
        if (isPass) {
          passCnt++;
          if (fast.sack) sackCnt++;
          if (fast.pressured) pressCnt++;
          if (fast.completed) {
            compCnt++;
            if (fast.yacYards !== null) {
              yacSum += fast.yacYards;
              yacCnt++;
            }
          }
          if (fast.intercepted) intCnt++;
        } else {
          runCnt++;
          runYds += fast.yards;
        }
      }
    }
  }

  const meanEpa = +(epaSum / total).toFixed(4);
  // Empirically calibrated NFL team scoring conversion (~64 offensive plays/game -> 22.0 baseline PPG + 64 * EPA)
  const ppg = +Math.max(8, Math.min(46, 22.0 + meanEpa * 64.0)).toFixed(2);
  return {
    meanEpa,
    ppg,
    sackPct: passCnt > 0 ? +((sackCnt / passCnt) * 100).toFixed(2) : 0,
    pressPct: passCnt > 0 ? +((pressCnt / passCnt) * 100).toFixed(2) : 0,
    compPct: passCnt - sackCnt > 0 ? +((compCnt / (passCnt - sackCnt)) * 100).toFixed(2) : 0,
    intPct: passCnt - sackCnt > 0 ? +((intCnt / (passCnt - sackCnt)) * 100).toFixed(2) : 0,
    meanYac: yacCnt > 0 ? +(yacSum / yacCnt).toFixed(2) : 0,
    rushYpc: runCnt > 0 ? +(runYds / runCnt).toFixed(2) : 0,
  };
}

// Pythagorean NFL 17-game expected wins from PF/G and PA/G (NFL exponent = 2.37)
function pythagWins(pf: number, pa: number): number {
  const pfP = Math.pow(Math.max(6, pf), 2.37);
  const paP = Math.pow(Math.max(6, pa), 2.37);
  return +(17 * (pfP / (pfP + paP))).toFixed(2);
}

function main() {
  const engine = new All22KinematicEngine();
  console.log('================================================================================');
  console.log('INVESTIGATION #3: DEFENSIVE 2^4 COMPONENT ANALYSIS & WHOLE-CAP OFF/DEF SPLIT');
  console.log('================================================================================');

  // League-average reference offense ($155M / ~56% balanced Shanahan)
  const refOff = buildOffenseByCap(155, 'TRENCH_OPTIMAL');
  const REPS_A = 8; // 8 x 8 plays x 6 fronts = 384 snaps/design -> 3,072 HIGH vs 3,072 LOW snaps per def group!

  const defRuns: Array<{
    code: string;
    levels: Record<DefGroupKey, -1 | 1>;
    capM: number;
    epaAllowed: number;
    paG: number;
    expWinsVsAvgOff: number;
    sackPct: number;
    pressPct: number;
    compPct: number;
    intPct: number;
    meanYac: number;
    rushYpc: number;
  }> = [];

  for (let mask = 0; mask < 16; mask++) {
    const edge: -1 | 1 = mask & 1 ? 1 : -1;
    const idl: -1 | 1 = mask & 2 ? 1 : -1;
    const lb: -1 | 1 = mask & 4 ? 1 : -1;
    const db: -1 | 1 = mask & 8 ? 1 : -1;
    const tiers: Record<DefGroupKey, RatingsBlock> = {
      EDGE: edge === 1 ? DEF_TIERS.EDGE.highRatings : DEF_TIERS.EDGE.lowRatings,
      IDL: idl === 1 ? DEF_TIERS.IDL.highRatings : DEF_TIERS.IDL.lowRatings,
      LB: lb === 1 ? DEF_TIERS.LB.highRatings : DEF_TIERS.LB.lowRatings,
      DB: db === 1 ? DEF_TIERS.DB.highRatings : DEF_TIERS.DB.lowRatings,
    };
    const capM =
      (edge === 1 ? DEF_TIERS.EDGE.highCapM : DEF_TIERS.EDGE.lowCapM) +
      (idl === 1 ? DEF_TIERS.IDL.highCapM : DEF_TIERS.IDL.lowCapM) +
      (lb === 1 ? DEF_TIERS.LB.highCapM : DEF_TIERS.LB.lowCapM) +
      (db === 1 ? DEF_TIERS.DB.highCapM : DEF_TIERS.DB.lowCapM);
    const code = `${edge > 0 ? 'E' : 'e'}${idl > 0 ? 'I' : 'i'}${lb > 0 ? 'L' : 'l'}${db > 0 ? 'D' : 'd'}`;
    const m = evalMatchup(engine, refOff, tiers, REPS_A);
    const expWins = pythagWins(23.0, m.ppg);
    defRuns.push({
      code,
      levels: { EDGE: edge, IDL: idl, LB: lb, DB: db },
      capM,
      epaAllowed: m.meanEpa,
      paG: m.ppg,
      expWinsVsAvgOff: expWins,
      sackPct: m.sackPct,
      pressPct: m.pressPct,
      compPct: m.compPct,
      intPct: m.intPct,
      meanYac: m.meanYac,
      rushYpc: m.rushYpc,
    });
    console.log(
      `  [${String(mask + 1).padStart(2, '0')}/16] ${code} ($${String(capM).padStart(3)}M) | EPA_All=${m.meanEpa >= 0 ? '+' : ''}${m.meanEpa.toFixed(3)} | PA/G=${m.ppg.toFixed(1)} | Wins=${expWins.toFixed(2)} | Sack=${m.sackPct}% | Comp=${m.compPct}% | Rush=${m.rushYpc}y`
    );
  }

  // Orthogonal Main Effects & Variance Share on Defensive Wins
  const meanW = defRuns.reduce((s, r) => s + r.expWinsVsAvgOff, 0) / defRuns.length;
  const ssTot = defRuns.reduce((s, r) => s + Math.pow(r.expWinsVsAvgOff - meanW, 2), 0);
  const defMainEffects: Record<string, any> = {};

  console.log('\n--- PART A: ORTHOGONAL DEFENSIVE COMPONENT DECOMPOSITION (2^4 = 16 RUNS) ---');
  for (const g of DEF_GROUPS) {
    const hi = defRuns.filter((r) => r.levels[g] === 1);
    const lo = defRuns.filter((r) => r.levels[g] === -1);
    const avg = (arr: typeof defRuns, fn: (r: (typeof defRuns)[0]) => number) =>
      arr.reduce((s, r) => s + fn(r), 0) / arr.length;
    const dWins = +(avg(hi, (r) => r.expWinsVsAvgOff) - avg(lo, (r) => r.expWinsVsAvgOff)).toFixed(2);
    const dPa = +(avg(hi, (r) => r.paG) - avg(lo, (r) => r.paG)).toFixed(2);
    const dEpa = +(avg(hi, (r) => r.epaAllowed) - avg(lo, (r) => r.epaAllowed)).toFixed(4);
    const dSack = +(avg(hi, (r) => r.sackPct) - avg(lo, (r) => r.sackPct)).toFixed(2);
    const dPress = +(avg(hi, (r) => r.pressPct) - avg(lo, (r) => r.pressPct)).toFixed(2);
    const dComp = +(avg(hi, (r) => r.compPct) - avg(lo, (r) => r.compPct)).toFixed(2);
    const dInt = +(avg(hi, (r) => r.intPct) - avg(lo, (r) => r.intPct)).toFixed(2);
    const dYac = +(avg(hi, (r) => r.meanYac) - avg(lo, (r) => r.meanYac)).toFixed(2);
    const dRush = +(avg(hi, (r) => r.rushYpc) - avg(lo, (r) => r.rushYpc)).toFixed(2);
    const ssG = defRuns.length * Math.pow(dWins / 2, 2);
    const varSharePct = ssTot > 0 ? +((ssG / ssTot) * 100).toFixed(1) : 0;
    const winsPer10M = +((dWins / DEF_TIERS[g].deltaCapM) * 10).toFixed(2);

    defMainEffects[g] = {
      group: g,
      deltaCapM: DEF_TIERS[g].deltaCapM,
      deltaWins: dWins,
      winsPer10M,
      varSharePct,
      deltaPaG: dPa,
      deltaEpaAllowed: dEpa,
      physics: { dSack, dPress, dComp, dInt, dYac, dRush },
    };
    console.log(
      `  ${g.padEnd(4)} (+$${String(DEF_TIERS[g].deltaCapM).padStart(2)}M) | ΔWins=${dWins >= 0 ? '+' : ''}${dWins.toFixed(2)} | Wins/$10M=${winsPer10M >= 0 ? '+' : ''}${winsPer10M.toFixed(2)} | Var=${varSharePct.toFixed(1)}% | ΔPA=${dPa >= 0 ? '+' : ''}${dPa.toFixed(2)} | ΔSack=${dSack >= 0 ? '+' : ''}${dSack}% | ΔComp=${dComp >= 0 ? '+' : ''}${dComp}% | ΔRush=${dRush >= 0 ? '+' : ''}${dRush}y`
    );
  }

  // Defensive 2-way interactions
  const defInteractions: Array<{ pair: string; deltaWins: number; varSharePct: number }> = [];
  for (let i = 0; i < DEF_GROUPS.length; i++) {
    for (let j = i + 1; j < DEF_GROUPS.length; j++) {
      const g1 = DEF_GROUPS[i];
      const g2 = DEF_GROUPS[j];
      const pos = defRuns.filter((r) => r.levels[g1] * r.levels[g2] === 1);
      const neg = defRuns.filter((r) => r.levels[g1] * r.levels[g2] === -1);
      const eff = +(
        pos.reduce((s, r) => s + r.expWinsVsAvgOff, 0) / pos.length -
        neg.reduce((s, r) => s + r.expWinsVsAvgOff, 0) / neg.length
      ).toFixed(2);
      const ssInt = defRuns.length * Math.pow(eff / 2, 2);
      defInteractions.push({
        pair: `${g1} × ${g2}`,
        deltaWins: eff,
        varSharePct: ssTot > 0 ? +((ssInt / ssTot) * 100).toFixed(1) : 0,
      });
    }
  }
  defInteractions.sort((a, b) => Math.abs(b.deltaWins) - Math.abs(a.deltaWins));

  // PART B: WHOLE-CAP ($275M) OFFENSE / DEFENSE CAP SPLIT SWEEP (45/55 -> 70/30)
  console.log('\n--- PART B: WHOLE-ROSTER ($275M) OFFENSE / DEFENSE CAP SPLIT SWEEP ---');
  const TOTAL_CAP_M = 275.0;
  const leagueAvgDef = buildDefenseByCap(110.0); // 40% league-avg opposing defense
  const leagueAvgOff = buildOffenseByCap(155.0, 'TRENCH_OPTIMAL'); // League-avg opposing offense
  const splits = [45, 50, 55, 60, 65, 70];
  const capSplitResults: any[] = [];

  for (const strategy of ['TRENCH_OPTIMAL', 'STAR_QB_HEAVY'] as const) {
    console.log(`  Strategy: ${strategy}`);
    for (const offPct of splits) {
      const defPct = 100 - offPct;
      const offCapM = +(TOTAL_CAP_M * (offPct / 100)).toFixed(1);
      const defCapM = +(TOTAL_CAP_M * (defPct / 100)).toFixed(1);

      const ourOff = buildOffenseByCap(offCapM, strategy);
      const ourDef = buildDefenseByCap(defCapM);

      const offRes = evalMatchup(engine, ourOff, leagueAvgDef, 8);
      const defRes = evalMatchup(engine, leagueAvgOff, ourDef, 8);

      const netEpa = +(offRes.meanEpa - defRes.meanEpa).toFixed(4);
      const netPpg = +(offRes.ppg - defRes.ppg).toFixed(2);
      const expWins = pythagWins(offRes.ppg, defRes.ppg);

      console.log(
        `    ${offPct}/${defPct} ($${offCapM}M / $${defCapM}M) | OffEPA=${offRes.meanEpa >= 0 ? '+' : ''}${offRes.meanEpa.toFixed(3)} (PF ${offRes.ppg}) | DefEPA=${defRes.meanEpa >= 0 ? '+' : ''}${defRes.meanEpa.toFixed(3)} (PA ${defRes.ppg}) | Net=${netPpg >= 0 ? '+' : ''}${netPpg} PPG | ExpWins=${expWins}`
      );
      capSplitResults.push({
        strategy,
        offPct,
        defPct,
        offCapM,
        defCapM,
        offEpa: offRes.meanEpa,
        defEpaAllowed: defRes.meanEpa,
        netEpa,
        pfG: offRes.ppg,
        paG: defRes.ppg,
        netPpg,
        expWins,
      });
    }
  }

  const report = {
    generatedAt: new Date().toISOString(),
    totalNflCapM: TOTAL_CAP_M,
    defTiers: DEF_TIERS,
    defMainEffects,
    defInteractions,
    defFactorialRuns: defRuns,
    offDefCapSplitSweep: capSplitResults,
  };
  const outPath = path.join(process.cwd(), 'src', 'data', 'defense_pareto_and_cap_split_report.json');
  fs.writeFileSync(outPath, JSON.stringify(report, null, 2), 'utf8');
  console.log(`\nWrote ${outPath}`);
}

main();
