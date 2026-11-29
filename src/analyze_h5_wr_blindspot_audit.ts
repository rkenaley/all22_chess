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

interface RatingsBlock {
  speed: number;
  accel: number;
  power: number;
  finesse: number;
  awareness: number;
}

const AUDIT_FRONTS: ModernDefFrontId[] = [
  'NICKEL_OVER_C3',
  'NICKEL_UNDER_C1',
  'NICKEL_SIM_C2',
  'BASE_34_BEAR_C4',
  'BASE_43_OVER_C1',
  'DIME_QUARTERS_MATCH',
];

const SHAN_PASS_PLAYS: CanonicalPlayId[] = ['PA_UC_BOOT', 'PA_FLOOD', 'QUICK_SLANT', 'DAGGER', 'MESH'];
const CONV_PASS_PLAYS: CanonicalPlayId[] = ['DAGGER', 'MESH', 'FOUR_VERTS', 'PA_FLOOD', 'QUICK_SLANT'];
const SHAN_MIXED_PLAYS: CanonicalPlayId[] = ['PA_UC_BOOT', 'PA_FLOOD', 'QUICK_SLANT', 'DAGGER', 'MESH', 'OUTSIDE_ZONE', 'DUO', 'PIN_PULL'];

const WR_BUDGET: { wr1: RatingsBlock; wr2: RatingsBlock; sl: RatingsBlock } = {
  wr1: { speed: 88, accel: 88, power: 70, finesse: 86, awareness: 85 },
  wr2: { speed: 86, accel: 86, power: 68, finesse: 83, awareness: 83 },
  sl: { speed: 86, accel: 87, power: 67, finesse: 84, awareness: 84 },
};

const WR_AVG: { wr1: RatingsBlock; wr2: RatingsBlock; sl: RatingsBlock } = {
  wr1: { speed: 91, accel: 91, power: 72, finesse: 89, awareness: 88 },
  wr2: { speed: 89, accel: 89, power: 70, finesse: 87, awareness: 86 },
  sl: { speed: 88, accel: 89, power: 69, finesse: 86, awareness: 86 },
};

const WR_ELITE: { wr1: RatingsBlock; wr2: RatingsBlock; sl: RatingsBlock } = {
  wr1: { speed: 95, accel: 95, power: 75, finesse: 96, awareness: 94 },
  wr2: { speed: 93, accel: 93, power: 73, finesse: 93, awareness: 91 },
  sl: { speed: 91, accel: 92, power: 71, finesse: 91, awareness: 90 },
};

const DB_BUDGET: RatingsBlock = { speed: 86, accel: 87, power: 69, finesse: 81, awareness: 81 };
const DB_AVG: RatingsBlock = { speed: 90, accel: 91, power: 74, finesse: 87, awareness: 87 };
const DB_ELITE: RatingsBlock = { speed: 94, accel: 95, power: 79, finesse: 95, awareness: 94 };

function setDbRatings(def: SimAgent[], dbR: RatingsBlock): SimAgent[] {
  return def.map((a) => {
    const c: SimAgent = JSON.parse(JSON.stringify(a));
    if (c.side === 'DEF' && ['CB', 'CB1', 'CB2', 'NI', 'NCB', 'DB', 'FS', 'SS', 'DIME'].includes(c.pos.toUpperCase())) {
      c.ratings = { ...dbR };
    }
    return c;
  });
}

function buildCustomOff(
  scheme: 'SHANAHAN_12_PA' | 'CONV_11_SPREAD',
  playId: CanonicalPlayId,
  opts: {
    qb: RatingsBlock;
    ol: RatingsBlock;
    olBlock: number;
    wr: { wr1: RatingsBlock; wr2: RatingsBlock; sl: RatingsBlock };
    te: RatingsBlock;
    teBlock: number;
  }
): SimAgent[] {
  const base = BASELINE_PHILOSOPHIES.find((p) => p.id === scheme)!;
  const prof: BaselineRosterProfile = {
    ...base,
    qb: opts.qb,
    ol: opts.ol,
    wr1: opts.wr.wr1,
    wr2: opts.wr.wr2,
    sl: opts.wr.sl,
    te: opts.te,
  };
  return buildBaselinePlay(prof, playId).map((a) => {
    const c: SimAgent = JSON.parse(JSON.stringify(a));
    if (['LT', 'LG', 'C', 'RG', 'RT'].includes(c.pos)) c.blockRating = opts.olBlock;
    if (c.pos === 'TE') c.blockRating = opts.teBlock;
    return c;
  });
}

interface EvalMetrics {
  meanEpa: number;
  compPct: number;
  manCompPct: number;
  intPct: number;
  sackPct: number;
  meanYac: number;
  meanSepAtThrow: number;
  impliedPpg: number;
  impliedWins17: number;
}

function evalConfig(
  engine: All22KinematicEngine,
  scheme: 'SHANAHAN_12_PA' | 'CONV_11_SPREAD',
  plays: CanonicalPlayId[],
  offOpts: {
    qb: RatingsBlock;
    ol: RatingsBlock;
    olBlock: number;
    wr: { wr1: RatingsBlock; wr2: RatingsBlock; sl: RatingsBlock };
    te: RatingsBlock;
    teBlock: number;
  },
  dbRatings: RatingsBlock,
  wrDbScale: number,
  reps: number
): EvalMetrics {
  let sumEpa = 0;
  let snaps = 0;
  let dropbacks = 0;
  let sacks = 0;
  let atts = 0;
  let comps = 0;
  let ints = 0;
  let manAtts = 0;
  let manComps = 0;
  let yacSum = 0;
  let yacN = 0;
  let sepSum = 0;
  let sepN = 0;

  for (const playId of plays) {
    for (const frontId of AUDIT_FRONTS) {
      const isManFront = frontId === 'NICKEL_UNDER_C1' || frontId === 'BASE_43_OVER_C1';
      for (let r = 0; r < reps; r++) {
        const off = buildCustomOff(scheme, playId, offOpts);
        const def = setDbRatings(buildModern2027Defense(frontId), dbRatings);
        const out = engine.simulatePlayFast([...off, ...def], 0.70, {
          down: 1,
          distance: 10,
          yardLineToGoal: 75,
          alphaWrDbPhysicsScale: wrDbScale,
        });
        sumEpa += out.epa;
        snaps++;
        if (out.sack || out.completed || out.intercepted || out.terminationReason === 'INCOMPLETE') {
          dropbacks++;
          if (out.sack) sacks++;
          else {
            atts++;
            if (isManFront) manAtts++;
            if (out.completed) {
              comps++;
              if (isManFront) manComps++;
              if (out.yacYards !== null) {
                yacSum += out.yacYards;
                yacN++;
              }
            }
            if (out.intercepted) ints++;
            if (out.separationAtThrowYds !== null) {
              sepSum += out.separationAtThrowYds;
              sepN++;
            }
          }
        }
      }
    }
  }

  const meanEpa = sumEpa / Math.max(1, snaps);
  const impliedPpg = 22.0 + meanEpa * 64.0;
  // Pythagorean 17-game expected wins against 22.0 PA/G league average
  const pf = Math.max(8, impliedPpg);
  const pa = 22.0;
  const winPct = Math.pow(pf, 2.37) / (Math.pow(pf, 2.37) + Math.pow(pa, 2.37));
  return {
    meanEpa: +meanEpa.toFixed(4),
    compPct: +((comps / Math.max(1, atts)) * 100).toFixed(2),
    manCompPct: +((manComps / Math.max(1, manAtts)) * 100).toFixed(2),
    intPct: +((ints / Math.max(1, atts)) * 100).toFixed(2),
    sackPct: +((sacks / Math.max(1, dropbacks)) * 100).toFixed(2),
    meanYac: +(yacSum / Math.max(1, yacN)).toFixed(2),
    meanSepAtThrow: +(sepSum / Math.max(1, sepN)).toFixed(2),
    impliedPpg: +impliedPpg.toFixed(2),
    impliedWins17: +(winPct * 17).toFixed(2),
  };
}

function runAudit(): void {
  const engine = new All22KinematicEngine();
  const REPS = 12;
  const SCALES = [0.0, 1.0, 1.5];

  const QB_AVG: RatingsBlock = { speed: 81, accel: 83, power: 80, finesse: 88, awareness: 88 };
  const QB_ELITE: RatingsBlock = { speed: 74, accel: 78, power: 75, finesse: 95, awareness: 95 };
  const QB_MID_MOB: RatingsBlock = { speed: 89, accel: 90, power: 85, finesse: 84, awareness: 83 };

  const OL_LOW: RatingsBlock = { speed: 71, accel: 76, power: 79, finesse: 78, awareness: 79 };
  const OL_AVG: RatingsBlock = { speed: 76, accel: 82, power: 86, finesse: 85, awareness: 86 };
  const OL_MID_SQUEEZED: RatingsBlock = { speed: 74, accel: 79, power: 83, finesse: 82, awareness: 83 };
  const OL_HIGH: RatingsBlock = { speed: 81, accel: 87, power: 93, finesse: 92, awareness: 92 };

  const TE_AVG: RatingsBlock = { speed: 85, accel: 86, power: 83, finesse: 85, awareness: 85 };
  const TE_HIGH: RatingsBlock = { speed: 88, accel: 89, power: 88, finesse: 89, awareness: 89 };
  const TE_LOW: RatingsBlock = { speed: 82, accel: 84, power: 77, finesse: 80, awareness: 81 };

  const scaleReports = [];

  console.log('================================================================================');
  console.log('HYPOTHESIS #5: STRESS-TESTING "DON\'T PAY WR / DB" (BLIND-SPOT SENSITIVITY AUDIT)');
  console.log('================================================================================');

  for (const scale of SCALES) {
    // 1. Calibration neutrality check (Avg WR vs Avg DB)
    const calCheck = evalConfig(
      engine,
      'SHANAHAN_12_PA',
      SHAN_PASS_PLAYS,
      { qb: QB_AVG, ol: OL_AVG, olBlock: 86, wr: WR_AVG, te: TE_AVG, teBlock: 84 },
      DB_AVG,
      scale,
      REPS
    );

    // 2. WR Leverage (+$28M: Budget $30M WR -> Elite $58M WR) in Shan-12 and Conv-11
    const shanWrLo = evalConfig(
      engine,
      'SHANAHAN_12_PA',
      SHAN_MIXED_PLAYS,
      { qb: QB_AVG, ol: OL_AVG, olBlock: 86, wr: WR_BUDGET, te: TE_AVG, teBlock: 84 },
      DB_AVG,
      scale,
      REPS
    );
    const shanWrHi = evalConfig(
      engine,
      'SHANAHAN_12_PA',
      SHAN_MIXED_PLAYS,
      { qb: QB_AVG, ol: OL_AVG, olBlock: 86, wr: WR_ELITE, te: TE_AVG, teBlock: 84 },
      DB_AVG,
      scale,
      REPS
    );
    const convWrLo = evalConfig(
      engine,
      'CONV_11_SPREAD',
      CONV_PASS_PLAYS,
      { qb: QB_AVG, ol: OL_AVG, olBlock: 86, wr: WR_BUDGET, te: TE_AVG, teBlock: 84 },
      DB_AVG,
      scale,
      REPS
    );
    const convWrHi = evalConfig(
      engine,
      'CONV_11_SPREAD',
      CONV_PASS_PLAYS,
      { qb: QB_AVG, ol: OL_AVG, olBlock: 86, wr: WR_ELITE, te: TE_AVG, teBlock: 84 },
      DB_AVG,
      scale,
      REPS
    );

    // 3. DB Leverage (+$36M: Budget $26M DB -> Elite $62M DB) vs Average Offense
    const dbLo = evalConfig(
      engine,
      'SHANAHAN_12_PA',
      SHAN_MIXED_PLAYS,
      { qb: QB_AVG, ol: OL_AVG, olBlock: 86, wr: WR_AVG, te: TE_AVG, teBlock: 84 },
      DB_BUDGET,
      scale,
      REPS
    );
    const dbHi = evalConfig(
      engine,
      'SHANAHAN_12_PA',
      SHAN_MIXED_PLAYS,
      { qb: QB_AVG, ol: OL_AVG, olBlock: 86, wr: WR_AVG, te: TE_AVG, teBlock: 84 },
      DB_ELITE,
      scale,
      REPS
    );

    // 4. Fixed $165M Cap Showdown: Balanced vs +$12M OL (from WR) vs +$12M WR (from OL) vs Air-Raid Star WR vs Trench Bully
    const capBase = evalConfig(
      engine,
      'SHANAHAN_12_PA',
      SHAN_MIXED_PLAYS,
      { qb: QB_MID_MOB, ol: OL_AVG, olBlock: 87, wr: WR_AVG, te: TE_AVG, teBlock: 86 },
      DB_AVG,
      scale,
      REPS
    );
    const capPlusOl = evalConfig(
      engine,
      'SHANAHAN_12_PA',
      SHAN_MIXED_PLAYS,
      { qb: QB_MID_MOB, ol: OL_HIGH, olBlock: 92, wr: WR_BUDGET, te: TE_AVG, teBlock: 86 },
      DB_AVG,
      scale,
      REPS
    );
    const capPlusWr = evalConfig(
      engine,
      'SHANAHAN_12_PA',
      SHAN_MIXED_PLAYS,
      { qb: QB_MID_MOB, ol: OL_MID_SQUEEZED, olBlock: 83, wr: WR_ELITE, te: TE_AVG, teBlock: 86 },
      DB_AVG,
      scale,
      REPS
    );
    const airRaidStarWr = evalConfig(
      engine,
      'CONV_11_SPREAD',
      CONV_PASS_PLAYS,
      { qb: QB_ELITE, ol: OL_LOW, olBlock: 78, wr: WR_ELITE, te: TE_LOW, teBlock: 76 },
      DB_AVG,
      scale,
      REPS
    );
    const trenchBully = evalConfig(
      engine,
      'SHANAHAN_12_PA',
      SHAN_MIXED_PLAYS,
      { qb: QB_MID_MOB, ol: OL_HIGH, olBlock: 93, wr: WR_BUDGET, te: TE_HIGH, teBlock: 89 },
      DB_AVG,
      scale,
      REPS
    );

    const report = {
      alphaWrDbPhysicsScale: scale,
      calibrationNeutralCheck: calCheck,
      wrLeverageShan12: {
        deltaEpa: +(shanWrHi.meanEpa - shanWrLo.meanEpa).toFixed(4),
        deltaWins17: +(shanWrHi.impliedWins17 - shanWrLo.impliedWins17).toFixed(2),
        winsPer10M: +(((shanWrHi.impliedWins17 - shanWrLo.impliedWins17) / 28) * 10).toFixed(2),
        deltaCompPct: +(shanWrHi.compPct - shanWrLo.compPct).toFixed(2),
        deltaManCompPct: +(shanWrHi.manCompPct - shanWrLo.manCompPct).toFixed(2),
        deltaYac: +(shanWrHi.meanYac - shanWrLo.meanYac).toFixed(2),
        deltaSepYds: +(shanWrHi.meanSepAtThrow - shanWrLo.meanSepAtThrow).toFixed(2),
      },
      wrLeverageConv11Pass: {
        deltaEpa: +(convWrHi.meanEpa - convWrLo.meanEpa).toFixed(4),
        deltaWins17: +(convWrHi.impliedWins17 - convWrLo.impliedWins17).toFixed(2),
        winsPer10M: +(((convWrHi.impliedWins17 - convWrLo.impliedWins17) / 28) * 10).toFixed(2),
        deltaCompPct: +(convWrHi.compPct - convWrLo.compPct).toFixed(2),
        deltaManCompPct: +(convWrHi.manCompPct - convWrLo.manCompPct).toFixed(2),
        deltaYac: +(convWrHi.meanYac - convWrLo.meanYac).toFixed(2),
      },
      dbLeverageVsAvgOff: {
        deltaEpaAllowed: +(dbHi.meanEpa - dbLo.meanEpa).toFixed(4),
        deltaPaG: +(dbHi.impliedPpg - dbLo.impliedPpg).toFixed(2),
        deltaDefWins17: +(dbLo.impliedWins17 - dbHi.impliedWins17).toFixed(2),
        winsPer10M: +(((dbLo.impliedWins17 - dbHi.impliedWins17) / 36) * 10).toFixed(2),
        deltaCompAllowedPct: +(dbHi.compPct - dbLo.compPct).toFixed(2),
        deltaManCompAllowedPct: +(dbHi.manCompPct - dbLo.manCompPct).toFixed(2),
      },
      fixed165mCapShowdown: {
        balancedBaseEpa: capBase.meanEpa,
        plus12mOlFromWrDeltaEpa: +(capPlusOl.meanEpa - capBase.meanEpa).toFixed(4),
        plus12mWrFromOlDeltaEpa: +(capPlusWr.meanEpa - capBase.meanEpa).toFixed(4),
        olStillBeatsWr: capPlusOl.meanEpa > capPlusWr.meanEpa,
        trenchBullyEpa: trenchBully.meanEpa,
        airRaidStarWrEpa: airRaidStarWr.meanEpa,
        trenchBullyWins17: trenchBully.impliedWins17,
        airRaidStarWrWins17: airRaidStarWr.impliedWins17,
      },
    };
    scaleReports.push(report);

    console.log(`\n[SCALE = ${scale.toFixed(1)}] CalCheck: Comp=${calCheck.compPct}% ManComp=${calCheck.manCompPct}% YAC=${calCheck.meanYac}y`);
    console.log(
      `  WR (+$28M) Shan-12: ΔEPA=${report.wrLeverageShan12.deltaEpa >= 0 ? '+' : ''}${report.wrLeverageShan12.deltaEpa} | ΔWins=${report.wrLeverageShan12.deltaWins17 >= 0 ? '+' : ''}${report.wrLeverageShan12.deltaWins17}W (${report.wrLeverageShan12.winsPer10M}W/$10M) | ΔManComp=${report.wrLeverageShan12.deltaManCompPct}% | ΔYAC=${report.wrLeverageShan12.deltaYac}y`
    );
    console.log(
      `  WR (+$28M) Conv-11: ΔEPA=${report.wrLeverageConv11Pass.deltaEpa >= 0 ? '+' : ''}${report.wrLeverageConv11Pass.deltaEpa} | ΔWins=${report.wrLeverageConv11Pass.deltaWins17 >= 0 ? '+' : ''}${report.wrLeverageConv11Pass.deltaWins17}W (${report.wrLeverageConv11Pass.winsPer10M}W/$10M) | ΔManComp=${report.wrLeverageConv11Pass.deltaManCompPct}%`
    );
    console.log(
      `  DB (+$36M) Def:     ΔEPA=${report.dbLeverageVsAvgOff.deltaEpaAllowed} | ΔPA/G=${report.dbLeverageVsAvgOff.deltaPaG} | ΔDefWins=+${report.dbLeverageVsAvgOff.deltaDefWins17}W (${report.dbLeverageVsAvgOff.winsPer10M}W/$10M) | ΔManComp=${report.dbLeverageVsAvgOff.deltaManCompAllowedPct}%`
    );
    console.log(
      `  $165M Showdown:     +$12M OL=${report.fixed165mCapShowdown.plus12mOlFromWrDeltaEpa >= 0 ? '+' : ''}${report.fixed165mCapShowdown.plus12mOlFromWrDeltaEpa} vs +$12M WR=${report.fixed165mCapShowdown.plus12mWrFromOlDeltaEpa >= 0 ? '+' : ''}${report.fixed165mCapShowdown.plus12mWrFromOlDeltaEpa} | TrenchBully=${trenchBully.meanEpa} (${trenchBully.impliedWins17}W) vs AirRaidWR=${airRaidStarWr.meanEpa} (${airRaidStarWr.impliedWins17}W)`
    );
  }

  const outPath = path.resolve(process.cwd(), 'src/data/h5_wr_blindspot_audit_report.json');
  fs.writeFileSync(
    outPath,
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        repsPerCell: REPS,
        scalesTested: SCALES,
        scaleReports,
      },
      null,
      2
    )
  );
  console.log(`\nWrote ${outPath}`);
}

runAudit();
