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

const FRONTS: ModernDefFrontId[] = [
  'NICKEL_OVER_C3',
  'NICKEL_UNDER_C1',
  'NICKEL_SIM_C2',
  'BASE_34_BEAR_C4',
  'DIME_QUARTERS_MATCH',
  'VIKINGS_MUG_CROSSDOG_C0',
];

const PLAYS: CanonicalPlayId[] = [
  'PA_UC_BOOT',
  'PA_FLOOD',
  'QUICK_SLANT',
  'DAGGER',
  'MESH',
  'OUTSIDE_ZONE',
  'DUO',
  'PIN_PULL',
];

const QB_TIERS = {
  MID_MOBILE_20M: {
    label: 'Mid-Mobile QB ($20M) + Read-3',
    ratings: { speed: 89, accel: 90, power: 85, finesse: 84, awareness: 83 } as RatingsBlock,
    useRead3: true,
  },
  ELITE_POCKET_60M: {
    label: 'Elite Pocket QB ($60M)',
    ratings: { speed: 74, accel: 78, power: 75, finesse: 95, awareness: 95 } as RatingsBlock,
    useRead3: false,
  },
};

const RB_TIERS = {
  BUDGET_RB_6M: {
    label: 'Budget RB ($6M: 89 SPD / 80 PWR / 68 BLK)',
    ratings: { speed: 89, accel: 90, power: 80, finesse: 84, awareness: 83 } as RatingsBlock,
    block: 68,
  },
  ELITE_RB_14M: {
    label: 'Elite RB ($14M: 92 SPD / 86 PWR / 77 BLK)',
    ratings: { speed: 92, accel: 93, power: 86, finesse: 90, awareness: 88 } as RatingsBlock,
    block: 77,
  },
};

function solveNash(matrix: number[][], iters = 1000): { value: number; rowMix: number[] } {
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
  return { value: v, rowMix: rAvg };
}

function runAudit(): void {
  const engine = new All22KinematicEngine();
  const base = BASELINE_PHILOSOPHIES.find((p) => p.id === 'SHANAHAN_12_PA')!;
  const REPS = 22; // Higher reps to cleanly separate signal from Monte Carlo variance

  const cells = [];

  console.log('================================================================================');
  console.log('HYPOTHESIS #2: RB CANNIBALIZATION PARADOX AUDIT (2x2 QB x RB, 22 REPS/CELL)');
  console.log('================================================================================');

  for (const [qbKey, qbSpec] of Object.entries(QB_TIERS)) {
    for (const [rbKey, rbSpec] of Object.entries(RB_TIERS)) {
      const mat: number[][] = [];
      let sumEpa = 0;
      let snaps = 0;
      let rushEpaSum = 0;
      let rushYds = 0;
      let rushN = 0;
      let passEpaSum = 0;
      let passN = 0;
      let sacks = 0;
      let blitzSacks = 0;
      let blitzPassN = 0;
      let meshEpaSum = 0;
      let meshN = 0;
      let meshRead3Triggers = 0;
      let meshScrambles = 0;
      let passCompYacSum = 0;
      let passCompYacN = 0;

      for (const playId of PLAYS) {
        const isRun = playId === 'OUTSIDE_ZONE' || playId === 'DUO' || playId === 'PIN_PULL';
        const row: number[] = [];
        for (const frontId of FRONTS) {
          let cellSum = 0;
          for (let r = 0; r < REPS; r++) {
            const prof: BaselineRosterProfile = {
              ...base,
              qb: qbSpec.ratings,
              rb: rbSpec.ratings,
            };
            const off: SimAgent[] = buildBaselinePlay(prof, playId).map((a) => {
              const c: SimAgent = JSON.parse(JSON.stringify(a));
              if (c.pos === 'RB') c.blockRating = rbSpec.block;
              return c;
            });
            if (qbSpec.useRead3 && playId === 'MESH') {
              const qb = off.find((a) => a.pos === 'QB');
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
            const def = buildModern2027Defense(frontId);
            const out = engine.simulatePlayFast([...off, ...def], 0.70, {
              down: 1,
              distance: 10,
              yardLineToGoal: 75,
            });
            cellSum += out.epa;
            sumEpa += out.epa;
            snaps++;
            if (isRun) {
              rushEpaSum += out.epa;
              rushYds += out.yards;
              rushN++;
            } else {
              passEpaSum += out.epa;
              passN++;
              if (out.sack) sacks++;
              if (frontId === 'VIKINGS_MUG_CROSSDOG_C0') {
                blitzPassN++;
                if (out.sack) blitzSacks++;
              }
              if (out.completed && out.yacYards !== null) {
                passCompYacSum += out.yacYards;
                passCompYacN++;
              }
            }
            if (playId === 'MESH') {
              meshEpaSum += out.epa;
              meshN++;
              if (out.exoticEvent === 'DESIGNED_SCRAMBLE_READ3') meshRead3Triggers++;
              if (out.scrambled) meshScrambles++;
            }
          }
          row.push(cellSum / REPS);
        }
        mat.push(row);
      }

      const nash = solveNash(mat);
      const runShareNash =
        (nash.rowMix[PLAYS.indexOf('OUTSIDE_ZONE')] +
          nash.rowMix[PLAYS.indexOf('DUO')] +
          nash.rowMix[PLAYS.indexOf('PIN_PULL')]) *
        100;
      const meshShareNash = nash.rowMix[PLAYS.indexOf('MESH')] * 100;

      const cell = {
        qbKey,
        rbKey,
        fixedMixMeanEpa: +(sumEpa / snaps).toFixed(4),
        nashEpa: +nash.value.toFixed(4),
        rushEpa: +(rushEpaSum / rushN).toFixed(4),
        rushYpc: +(rushYds / rushN).toFixed(2),
        passEpa: +(passEpaSum / passN).toFixed(4),
        sackPct: +((sacks / passN) * 100).toFixed(2),
        blitzSackPct: +((blitzSacks / Math.max(1, blitzPassN)) * 100).toFixed(2),
        passCompYac: +(passCompYacSum / Math.max(1, passCompYacN)).toFixed(2),
        meshEpa: +(meshEpaSum / meshN).toFixed(4),
        meshRead3RatePct: +((meshRead3Triggers / meshN) * 100).toFixed(1),
        meshScrambleRatePct: +((meshScrambles / meshN) * 100).toFixed(1),
        nashRunSharePct: +runShareNash.toFixed(1),
        nashMeshSharePct: +meshShareNash.toFixed(1),
      };
      cells.push(cell);
      console.log(
        `${qbKey.padEnd(17)} × ${rbKey.padEnd(13)} | FixedEPA=${cell.fixedMixMeanEpa >= 0 ? '+' : ''}${cell.fixedMixMeanEpa.toFixed(3)} | NashEPA=${cell.nashEpa >= 0 ? '+' : ''}${cell.nashEpa.toFixed(3)} | Rush=${cell.rushYpc}y (${cell.rushEpa >= 0 ? '+' : ''}${cell.rushEpa.toFixed(3)}) | Pass=${cell.passEpa >= 0 ? '+' : ''}${cell.passEpa.toFixed(3)} Sack=${cell.sackPct}% BlitzSack=${cell.blitzSackPct}% | MeshR3=${cell.meshRead3RatePct}% NashRun%=${cell.nashRunSharePct}%`
      );
    }
  }

  const mobLo = cells.find((c) => c.qbKey === 'MID_MOBILE_20M' && c.rbKey === 'BUDGET_RB_6M')!;
  const mobHi = cells.find((c) => c.qbKey === 'MID_MOBILE_20M' && c.rbKey === 'ELITE_RB_14M')!;
  const pocLo = cells.find((c) => c.qbKey === 'ELITE_POCKET_60M' && c.rbKey === 'BUDGET_RB_6M')!;
  const pocHi = cells.find((c) => c.qbKey === 'ELITE_POCKET_60M' && c.rbKey === 'ELITE_RB_14M')!;

  const summary = {
    rbDeltaWithMobileQb: {
      deltaFixedEpa: +(mobHi.fixedMixMeanEpa - mobLo.fixedMixMeanEpa).toFixed(4),
      deltaNashEpa: +(mobHi.nashEpa - mobLo.nashEpa).toFixed(4),
      deltaRushYpc: +(mobHi.rushYpc - mobLo.rushYpc).toFixed(2),
      deltaPassEpa: +(mobHi.passEpa - mobLo.passEpa).toFixed(4),
      deltaMeshEpa: +(mobHi.meshEpa - mobLo.meshEpa).toFixed(4),
      deltaMeshRead3Pct: +(mobHi.meshRead3RatePct - mobLo.meshRead3RatePct).toFixed(1),
      deltaBlitzSackPct: +(mobHi.blitzSackPct - mobLo.blitzSackPct).toFixed(2),
      deltaNashRunSharePct: +(mobHi.nashRunSharePct - mobLo.nashRunSharePct).toFixed(1),
    },
    rbDeltaWithPocketQb: {
      deltaFixedEpa: +(pocHi.fixedMixMeanEpa - pocLo.fixedMixMeanEpa).toFixed(4),
      deltaNashEpa: +(pocHi.nashEpa - pocLo.nashEpa).toFixed(4),
      deltaRushYpc: +(pocHi.rushYpc - pocLo.rushYpc).toFixed(2),
      deltaPassEpa: +(pocHi.passEpa - pocLo.passEpa).toFixed(4),
      deltaBlitzSackPct: +(pocHi.blitzSackPct - pocLo.blitzSackPct).toFixed(2),
      deltaNashRunSharePct: +(pocHi.nashRunSharePct - pocLo.nashRunSharePct).toFixed(1),
    },
    interactionQbByRbFixedEpa: +(
      (pocHi.fixedMixMeanEpa - pocLo.fixedMixMeanEpa) -
      (mobHi.fixedMixMeanEpa - mobLo.fixedMixMeanEpa)
    ).toFixed(4),
    interactionQbByRbNashEpa: +(
      (pocHi.nashEpa - pocLo.nashEpa) -
      (mobHi.nashEpa - mobLo.nashEpa)
    ).toFixed(4),
  };

  console.log('\n--- H2 SUMMARY: RB (+$8M) EFFECT BY QB ARCHETYPE ---');
  console.log('  With Mid-Mobile QB + Read-3:', JSON.stringify(summary.rbDeltaWithMobileQb));
  console.log('  With Elite Pocket QB ($60M):', JSON.stringify(summary.rbDeltaWithPocketQb));
  console.log(
    `  QB × RB Interaction: FixedEPA=${summary.interactionQbByRbFixedEpa >= 0 ? '+' : ''}${summary.interactionQbByRbFixedEpa}, NashEPA=${summary.interactionQbByRbNashEpa >= 0 ? '+' : ''}${summary.interactionQbByRbNashEpa}`
  );

  const outPath = path.resolve(process.cwd(), 'src/data/h2_rb_cannibalization_report.json');
  fs.writeFileSync(
    outPath,
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        repsPerCell: REPS,
        cells,
        summary,
      },
      null,
      2
    )
  );
  console.log(`\nWrote ${outPath}`);
}

runAudit();
