import fs from 'node:fs';
import path from 'node:path';
import {
  All22KinematicEngine,
  DefensiveMemoryContext,
  FakeActionFamily,
  SimAgent,
  SimFieldContext,
} from './engine.js';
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
import { CHIRAL_2QB_PLAYBOOK } from './chiral_playbook_presets.js';
import { selectDirectionalSnapSide } from './analyze_read3_scramble_and_dual_qb.js';

type AnyDefFrontId = ModernDefFrontId | AdaptiveCounterDefFrontId;

function buildAnyDefense(frontId: AnyDefFrontId): SimAgent[] {
  if ((ADAPTIVE_COUNTER_DEF_FRONTS as readonly string[]).includes(frontId)) {
    return buildAdaptiveCounterDefense(frontId as AdaptiveCounterDefFrontId);
  }
  return buildModern2027Defense(frontId as ModernDefFrontId);
}

interface RatingsBlock {
  speed: number;
  accel: number;
  power: number;
  finesse: number;
  awareness: number;
}

interface StatefulArchSpec {
  id: string;
  label: string;
  scheme: 'CONV_11' | 'SHANAHAN_12' | 'CHIRAL_STATIC' | 'CHIRAL_MDP';
  qbRatings: RatingsBlock;
  qb2Ratings?: RatingsBlock;
  olRatings: RatingsBlock;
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

// All 5 architectures locked at strict 60% ($165M) offensive cap!
const ARCHITECTURES: StatefulArchSpec[] = [
  {
    id: 'CONV11_SUPERMAX_60M',
    label: 'Conv-11 · $60M Pocket / $44M OL',
    scheme: 'CONV_11',
    qbRatings: { speed: 74, accel: 78, power: 75, finesse: 95, awareness: 95 },
    olRatings: { speed: 74, accel: 79, power: 83, finesse: 82, awareness: 83 },
    olBlock: 82,
    wr1: { speed: 91, accel: 91, power: 71, finesse: 90, awareness: 88 },
    wr2: { speed: 89, accel: 89, power: 69, finesse: 87, awareness: 86 },
    sl: { speed: 88, accel: 89, power: 68, finesse: 86, awareness: 86 },
    te: { speed: 84, accel: 85, power: 80, finesse: 83, awareness: 83 },
    teBlock: 80,
    rb: { speed: 90, accel: 91, power: 82, finesse: 86, awareness: 84 },
    rbBlock: 70,
    useRead3: false,
  },
  {
    id: 'SHAN12_SUPERMAX_60M',
    label: 'Shanahan-12 · $60M Pocket / $44M OL',
    scheme: 'SHANAHAN_12',
    qbRatings: { speed: 74, accel: 78, power: 75, finesse: 95, awareness: 95 },
    olRatings: { speed: 74, accel: 79, power: 83, finesse: 82, awareness: 83 },
    olBlock: 82,
    wr1: { speed: 91, accel: 91, power: 71, finesse: 90, awareness: 88 },
    wr2: { speed: 89, accel: 89, power: 69, finesse: 87, awareness: 86 },
    sl: { speed: 88, accel: 89, power: 68, finesse: 86, awareness: 86 },
    te: { speed: 84, accel: 85, power: 80, finesse: 83, awareness: 83 },
    teBlock: 80,
    rb: { speed: 90, accel: 91, power: 82, finesse: 86, awareness: 84 },
    rbBlock: 70,
    useRead3: false,
  },
  {
    id: 'SHAN12_TRENCH_BULLY_22M',
    label: 'Trench Bully R3 · $22M QB / $74M OL / $26M TE',
    scheme: 'SHANAHAN_12',
    qbRatings: { speed: 89, accel: 90, power: 85, finesse: 84, awareness: 83 },
    olRatings: { speed: 81, accel: 87, power: 93, finesse: 92, awareness: 92 },
    olBlock: 93,
    wr1: { speed: 89, accel: 89, power: 71, finesse: 88, awareness: 87 },
    wr2: { speed: 87, accel: 87, power: 69, finesse: 85, awareness: 84 },
    sl: { speed: 87, accel: 88, power: 68, finesse: 85, awareness: 85 },
    te: { speed: 88, accel: 89, power: 88, finesse: 89, awareness: 89 },
    teBlock: 89,
    rb: { speed: 91, accel: 92, power: 83, finesse: 87, awareness: 86 },
    rbBlock: 73,
    useRead3: true,
  },
  {
    id: 'CHIRAL_2QB_STATIC',
    label: 'Chiral 2-QB Static · $22M 2-QB / $66M OL',
    scheme: 'CHIRAL_STATIC',
    qbRatings: { speed: 89, accel: 90, power: 86, finesse: 85, awareness: 84 },
    qb2Ratings: { speed: 88, accel: 89, power: 86, finesse: 84, awareness: 82 },
    olRatings: { speed: 79, accel: 85, power: 91, finesse: 90, awareness: 90 },
    olBlock: 90,
    wr1: { speed: 92, accel: 92, power: 72, finesse: 91, awareness: 90 },
    wr2: { speed: 90, accel: 90, power: 70, finesse: 88, awareness: 87 },
    sl: { speed: 89, accel: 90, power: 69, finesse: 87, awareness: 87 },
    te: { speed: 86, accel: 87, power: 85, finesse: 86, awareness: 87 },
    teBlock: 86,
    rb: { speed: 91, accel: 92, power: 85, finesse: 89, awareness: 87 },
    rbBlock: 75,
    useRead3: true,
  },
  {
    id: 'CHIRAL_2QB_LIVE_MDP',
    label: 'Chiral 2-QB Live-MDP Memory · $22M 2-QB / $66M OL',
    scheme: 'CHIRAL_MDP',
    qbRatings: { speed: 89, accel: 90, power: 86, finesse: 85, awareness: 84 },
    qb2Ratings: { speed: 88, accel: 89, power: 86, finesse: 84, awareness: 82 },
    olRatings: { speed: 79, accel: 85, power: 91, finesse: 90, awareness: 90 },
    olBlock: 90,
    wr1: { speed: 92, accel: 92, power: 72, finesse: 91, awareness: 90 },
    wr2: { speed: 90, accel: 90, power: 70, finesse: 88, awareness: 87 },
    sl: { speed: 89, accel: 90, power: 69, finesse: 87, awareness: 87 },
    te: { speed: 86, accel: 87, power: 85, finesse: 86, awareness: 87 },
    teBlock: 86,
    rb: { speed: 91, accel: 92, power: 85, finesse: 89, awareness: 87 },
    rbBlock: 75,
    useRead3: true,
  },
];

function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function fgMakeProb(kickDistYds: number): number {
  if (kickDistYds <= 29) return 0.985;
  if (kickDistYds <= 39) return 0.935;
  if (kickDistYds <= 44) return 0.875;
  if (kickDistYds <= 49) return 0.815;
  if (kickDistYds <= 54) return 0.725;
  if (kickDistYds <= 58) return 0.56;
  return 0.36;
}

function mirrorOff(agents: SimAgent[]): SimAgent[] {
  const gapFlip: Record<string, string> = {
    A_LEFT: 'A_RIGHT', A_RIGHT: 'A_LEFT', B_LEFT: 'B_RIGHT', B_RIGHT: 'B_LEFT', C_LEFT: 'C_RIGHT', C_RIGHT: 'C_LEFT',
  };
  return agents.map((raw) => {
    const a: SimAgent = JSON.parse(JSON.stringify(raw));
    a.startX = +(-a.startX).toFixed(2);
    a.x = a.startX;
    a.assignment.waypoints = a.assignment.waypoints.map((w) => ({ x: +(-w.x).toFixed(2), y: w.y }));
    if (gapFlip[a.assignment.gapOrSet]) a.assignment.gapOrSet = gapFlip[a.assignment.gapOrSet] as SimAgent['assignment']['gapOrSet'];
    if (a.designedScrambleRead?.enabled) {
      a.designedScrambleRead.voidCorridorCenterX = +(-a.designedScrambleRead.voidCorridorCenterX).toFixed(2);
      a.designedScrambleRead.scrambleWaypoints = a.designedScrambleRead.scrambleWaypoints.map((w) => ({ x: +(-w.x).toFixed(2), y: w.y }));
    }
    if (a.fakeAction?.enabled && a.fakeAction.fakeDirectionX !== undefined) {
      a.fakeAction.fakeDirectionX = +(-a.fakeAction.fakeDirectionX).toFixed(2);
    }
    if (a.playAction?.enabled && a.playAction.bootDirection) {
      a.playAction.bootDirection = a.playAction.bootDirection === 'RIGHT' ? 'LEFT' : 'RIGHT';
    }
    return a;
  });
}

function buildArchOffense(arch: StatefulArchSpec, playId: string, def: SimAgent[], snapIdx: number): SimAgent[] {
  const isChiral = arch.scheme === 'CHIRAL_STATIC' || arch.scheme === 'CHIRAL_MDP';
  let agents: SimAgent[];

  if (isChiral) {
    const cp = CHIRAL_2QB_PLAYBOOK.find((c) => c.id === playId) ?? CHIRAL_2QB_PLAYBOOK[0];
    agents = cp.buildOffense();
    const { side } = selectDirectionalSnapSide(def, snapIdx);
    if (side === 'LEFT') agents = mirrorOff(agents);
  } else {
    const base = BASELINE_PHILOSOPHIES.find((p) => p.id === (arch.scheme === 'CONV_11' ? 'CONV_11_SPREAD' : 'SHANAHAN_12_PA'))!;
    const prof: BaselineRosterProfile = {
      ...base,
      ol: arch.olRatings,
      qb: arch.qbRatings,
      wr1: arch.wr1,
      wr2: arch.wr2,
      sl: arch.sl,
      te: arch.te,
      rb: arch.rb,
    };
    const cid: CanonicalPlayId = playId === 'READ3_MESH_VOID' ? 'MESH' : (playId as CanonicalPlayId);
    agents = buildBaselinePlay(prof, cid);
    if (playId === 'READ3_MESH_VOID') {
      const qb = agents.find((a) => a.id === 'QB');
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
  }

  return agents.map((raw) => {
    const c: SimAgent = JSON.parse(JSON.stringify(raw));
    if (['LT', 'LG', 'C', 'RG', 'RT'].includes(c.pos)) {
      c.ratings = { ...arch.olRatings };
      c.blockRating = arch.olBlock;
    } else if (c.id === 'QB') {
      c.ratings = { ...arch.qbRatings };
      c.blockRating = 48;
    } else if (c.id === 'RB' && isChiral && c.pos === 'QB') {
      c.ratings = { ...(arch.qb2Ratings ?? arch.qbRatings) };
      c.blockRating = 48;
    } else if (c.id === 'RB') {
      c.ratings = { ...arch.rb };
      c.blockRating = arch.rbBlock;
    } else if (c.id === 'WR1') {
      c.ratings = { ...arch.wr1 };
      c.blockRating = 58;
    } else if (c.id === 'WR2') {
      c.ratings = { ...arch.wr2 };
      c.blockRating = 58;
    } else if (c.pos === 'TE' || c.id === 'TE') {
      c.ratings = { ...arch.te };
      c.blockRating = arch.teBlock;
    } else if (c.id === 'SL') {
      c.ratings = { ...arch.sl };
      c.blockRating = 62;
    }
    if (c.optionPass?.enabled) c.optionPass.throwerRating = c.ratings.finesse;
    return c;
  });
}

// Situational NFL Defensive Coordinator responding to down, distance, red-zone compression, and recent play memory
function pickSituationalDefense(
  down: 1 | 2 | 3 | 4,
  distance: number,
  y2g: number,
  isChiral: boolean,
  rng: () => number
): AnyDefFrontId {
  if (y2g <= 6) {
    return rng() < 0.65 ? 'GOAL_LINE_62_PINCH' : 'BASE_43_OVER_C1';
  }
  if (down >= 3 && distance >= 7) {
    const pool: AnyDefFrontId[] = isChiral
      ? ['DIME_QUARTERS_MATCH', 'NICKEL_QB_SPY_CONTAIN_C1', 'NICKEL_SYMMETRIC_WIDE9_C4', 'DIME_MUG_C0']
      : ['DIME_QUARTERS_MATCH', 'NICKEL_SIM_C2', 'DIME_MUG_C0', 'NICKEL_CALVIN_BRACKET_WR1'];
    return pool[Math.floor(rng() * pool.length)];
  }
  if (down >= 3 && distance <= 2) {
    const pool: AnyDefFrontId[] = ['BASE_34_BEAR_C4', 'BASE_43_OVER_C1', 'VIKINGS_MUG_CROSSDOG_C0'];
    return pool[Math.floor(rng() * pool.length)];
  }
  const basePool: AnyDefFrontId[] = isChiral
    ? ['NICKEL_OVER_C3', 'NICKEL_UNDER_C1', 'NICKEL_SYMMETRIC_WIDE9_C4', 'BASE_34_DOUBLE_EDGE_SPY_C3', 'NICKEL_QB_SPY_CONTAIN_C1', 'BASE_34_BEAR_C4']
    : ['NICKEL_OVER_C3', 'NICKEL_UNDER_C1', 'NICKEL_SIM_C2', 'BASE_34_BEAR_C4', 'DIME_QUARTERS_MATCH', 'NICKEL_CALVIN_BRACKET_WR1'];
  return basePool[Math.floor(rng() * basePool.length)];
}

// Live multi-snap memory state updated snap-by-snap during each drive
interface LiveDriveMemory {
  pitchPrime: number;
  exchPrime: number;
  pitchAntic: number;
  exchAntic: number;
  lastFamily: FakeActionFamily | null;
}

function toMemoryCtx(m: LiveDriveMemory): DefensiveMemoryContext {
  return {
    familyPriming: {
      PERIMETER_PITCH_TOSS: +m.pitchPrime.toFixed(2),
      SPLIT_GUN_EXCHANGE: +m.exchPrime.toFixed(2),
      INSIDE_MESH_FAKE: +(m.exchPrime * 0.7).toFixed(2),
      JET_ORBIT_SWEEP: +(m.pitchPrime * 0.7).toFixed(2),
    },
    realPlayAnticipation: {
      PERIMETER_PITCH_TOSS: +m.pitchAntic.toFixed(2),
      SPLIT_GUN_EXCHANGE: +m.exchAntic.toFixed(2),
      INSIDE_MESH_FAKE: 0,
      JET_ORBIT_SWEEP: 0,
    },
  };
}

function updateMemoryAfterPlay(m: LiveDriveMemory, family: FakeActionFamily | null, isFake: boolean): void {
  // Natural decay each snap
  m.pitchPrime *= 0.65;
  m.exchPrime *= 0.65;
  m.pitchAntic *= 0.60;
  m.exchAntic *= 0.60;

  if (family === 'PERIMETER_PITCH_TOSS') {
    if (isFake) {
      m.pitchPrime = Math.max(-1.0, m.pitchPrime - 0.85); // Burned defenders stop biting on consecutive fakes!
    } else {
      m.pitchPrime = Math.min(1.0, m.pitchPrime + 0.78); // Real pitch primes defenders for next married fake
      m.pitchAntic = Math.min(1.0, m.pitchAntic + (m.lastFamily === family ? 0.55 : 0.25));
    }
  } else if (family === 'SPLIT_GUN_EXCHANGE') {
    if (isFake) {
      m.exchPrime = Math.max(-1.0, m.exchPrime - 0.85);
    } else {
      m.exchPrime = Math.min(1.0, m.exchPrime + 0.78);
      m.exchAntic = Math.min(1.0, m.exchAntic + (m.lastFamily === family ? 0.55 : 0.25));
    }
  }
  m.lastFamily = family;
}

function pickSituationalOffPlay(
  arch: StatefulArchSpec,
  down: 1 | 2 | 3 | 4,
  distance: number,
  y2g: number,
  mem: LiveDriveMemory,
  rng: () => number
): { playId: string; family: FakeActionFamily | null; isFake: boolean } {
  if (arch.scheme === 'CONV_11') {
    const passProb = down >= 3 && distance >= 5 ? 0.90 : down >= 3 && distance <= 2 ? 0.35 : y2g <= 5 ? 0.45 : 0.55;
    if (rng() < passProb) {
      const pPool = y2g <= 12 ? ['QUICK_SLANT', 'MESH', 'PA_FLOOD'] : ['QUICK_SLANT', 'MESH', 'DAGGER', 'PA_FLOOD', 'FOUR_VERTS'];
      return { playId: pPool[Math.floor(rng() * pPool.length)], family: null, isFake: false };
    }
    const rPool = ['INSIDE_ZONE', 'OUTSIDE_ZONE', 'DUO'];
    return { playId: rPool[Math.floor(rng() * rPool.length)], family: null, isFake: false };
  }

  if (arch.scheme === 'SHANAHAN_12') {
    const passProb = down >= 3 && distance >= 5 ? 0.88 : down >= 3 && distance <= 2 ? 0.32 : y2g <= 6 ? 0.42 : 0.50;
    if (rng() < passProb) {
      const pPool = arch.useRead3
        ? y2g <= 12
          ? ['READ3_MESH_VOID', 'QUICK_SLANT', 'PA_UC_BOOT']
          : ['READ3_MESH_VOID', 'PA_UC_BOOT', 'PA_FLOOD', 'QUICK_SLANT', 'DAGGER']
        : y2g <= 12
        ? ['MESH', 'QUICK_SLANT', 'PA_UC_BOOT']
        : ['MESH', 'PA_UC_BOOT', 'PA_FLOOD', 'QUICK_SLANT', 'DAGGER'];
      return { playId: pPool[Math.floor(rng() * pPool.length)], family: null, isFake: false };
    }
    const rPool = ['DUO', 'PIN_PULL', 'OUTSIDE_ZONE'];
    return { playId: rPool[Math.floor(rng() * rPool.length)], family: null, isFake: false };
  }

  // CHIRAL 2-QB: Static mixes blindly; Live-MDP reads live memory state to cash primed fakes and avoid spam!
  if (arch.scheme === 'CHIRAL_MDP') {
    if (down >= 3 && distance >= 6) {
      if (mem.exchPrime >= 0.35) {
        return { playId: 'CHIRAL_PA_SEAM_FLOOD', family: 'SPLIT_GUN_EXCHANGE', isFake: true };
      }
      return { playId: 'CHIRAL_READ3_MESH_VOID', family: null, isFake: false };
    }
    // Cash in primed married fakes!
    if (mem.exchPrime >= 0.45 && rng() < 0.72) {
      return {
        playId: rng() < 0.55 ? 'CHIRAL_FAKE_EXCHANGE_BOOT_FLOOD' : 'CHIRAL_PA_SEAM_FLOOD',
        family: 'SPLIT_GUN_EXCHANGE',
        isFake: true,
      };
    }
    if (mem.pitchPrime >= 0.45 && rng() < 0.72) {
      return {
        playId: rng() < 0.65 ? 'CHIRAL_FAKE_PITCH_COUNTER_KEEP' : 'CHIRAL_FAKE_SWEEP_READ3_SEAM',
        family: 'PERIMETER_PITCH_TOSS',
        isFake: true,
      };
    }
    // Otherwise set up fresh Real plays without repeating spammed family
    if (mem.pitchAntic <= mem.exchAntic && rng() < 0.58) {
      return { playId: 'CHIRAL_DIRECT_SNAP_LASER', family: 'PERIMETER_PITCH_TOSS', isFake: false };
    }
    if (y2g <= 8 || (down >= 3 && distance <= 2)) {
      return { playId: 'CHIRAL_SPLIT_GUN_INSIDE_EXCHANGE', family: 'SPLIT_GUN_EXCHANGE', isFake: false };
    }
    return rng() < 0.5
      ? { playId: 'CHIRAL_SPLIT_GUN_INSIDE_EXCHANGE', family: 'SPLIT_GUN_EXCHANGE', isFake: false }
      : { playId: 'CHIRAL_READ3_MESH_VOID', family: null, isFake: false };
  }

  // CHIRAL_STATIC: unaware of live defensive memory
  const staticPool = CHIRAL_2QB_PLAYBOOK;
  const pick = staticPool[Math.floor(rng() * staticPool.length)];
  return { playId: pick.id, family: pick.family, isFake: pick.isFake };
}

function main() {
  const engine = new All22KinematicEngine();
  const DRIVES_PER_ARCH = 150; // 150 true end-to-end 20 Hz physics drives (~900-1,100 real stateful snaps per arch!)

  console.log('================================================================================');
  console.log(`INVESTIGATION #4: TRUE STATEFUL 4-DOWN PHYSICS DRIVES (N=${DRIVES_PER_ARCH} DRIVES / ARCH)`);
  console.log('  Real Red-Zone Compression + Situational Shells + Live Multi-Snap Memory');
  console.log('================================================================================');

  const results: any[] = [];

  for (let aIdx = 0; aIdx < ARCHITECTURES.length; aIdx++) {
    const arch = ARCHITECTURES[aIdx];
    const rng = createRng(505000 + aIdx * 41);
    const isChiral = arch.scheme === 'CHIRAL_STATIC' || arch.scheme === 'CHIRAL_MDP';

    let totalPts = 0;
    let totalPlays = 0;
    let totalDriveEpa = 0;
    let tds = 0;
    let fgs = 0;
    let punts = 0;
    let turnovers = 0;
    let tod = 0;
    let rzTrips = 0;
    let rzTds = 0;
    let thirdAtt = 0;
    let thirdConv = 0;
    let sacks = 0;
    let totalPassDb = 0;
    let rzPlays = 0;
    let rzEpaSum = 0;
    let openPlays = 0;
    let openEpaSum = 0;
    let fakeSnaps = 0;
    let fakeEpaSum = 0;

    for (let d = 0; d < DRIVES_PER_ARCH; d++) {
      let ballOn = 25; // Start every drive at own 25 (75 yds to goal)
      let down: 1 | 2 | 3 | 4 = 1;
      let distance = 10;
      let inRz = false;
      let driveEpa = 0;
      const mem: LiveDriveMemory = { pitchPrime: 0, exchPrime: 0, pitchAntic: 0, exchAntic: 0, lastFamily: null };

      for (let snap = 0; snap < 20; snap++) {
        const y2g = Math.max(1, Math.round(100 - ballOn));
        if (y2g <= 20) inRz = true;

        if (down === 4) {
          const kickDist = y2g + 17;
          const goForIt =
            (ballOn >= 60 && distance <= 2) ||
            (ballOn >= 96 && distance <= 3) ||
            (ballOn >= 48 && ballOn <= 62 && distance <= 1);
          if (!goForIt) {
            if (kickDist <= 57) {
              if (rng() < fgMakeProb(kickDist)) {
                totalPts += 3;
                fgs++;
              }
            } else {
              punts++;
            }
            break;
          }
        }

        const defId = pickSituationalDefense(down, distance, y2g, isChiral, rng);
        const def = buildAnyDefense(defId);
        const call = pickSituationalOffPlay(arch, down, distance, y2g, mem, rng);
        const off = buildArchOffense(arch, call.playId, def, snap);
        const fieldCtx: SimFieldContext = {
          down,
          distance,
          yardLineToGoal: y2g,
          defensiveMemory: isChiral ? toMemoryCtx(mem) : undefined,
        };

        const fast = engine.simulatePlayFast([...off, ...def], 0.70, fieldCtx);
        totalPlays++;
        driveEpa += fast.epa;
        if (y2g <= 20) {
          rzPlays++;
          rzEpaSum += fast.epa;
        } else {
          openPlays++;
          openEpaSum += fast.epa;
        }
        if (call.isFake) {
          fakeSnaps++;
          fakeEpaSum += fast.epa;
        }
        if (fast.completed || fast.intercepted || fast.sack || fast.terminationReason === 'INCOMPLETE') {
          totalPassDb++;
          if (fast.sack) sacks++;
        }

        if (isChiral) {
          updateMemoryAfterPlay(mem, call.family, call.isFake);
        }

        const wasThird = down === 3;
        if (wasThird) thirdAtt++;

        if (fast.intercepted || fast.terminationReason === 'FUMBLE_LOST') {
          turnovers++;
          break;
        }
        if (fast.touchdown || ballOn + fast.yards >= 100) {
          totalPts += 7;
          tds++;
          if (inRz) rzTds++;
          if (wasThird) thirdConv++;
          break;
        }

        ballOn = Math.max(1, ballOn + fast.yards);
        if (fast.yards >= distance && !fast.sack && fast.terminationReason !== 'INCOMPLETE') {
          if (wasThird) thirdConv++;
          down = 1;
          distance = Math.min(10, Math.max(1, Math.round(100 - ballOn)));
        } else {
          if (down === 4) {
            tod++;
            break;
          }
          down = (down + 1) as 1 | 2 | 3 | 4;
          distance = Math.max(1, Math.round(distance - fast.yards));
        }
      }

      if (inRz) rzTrips++;
      totalDriveEpa += driveEpa;
    }

    const ptsPerDrive = +(totalPts / DRIVES_PER_ARCH).toFixed(2);
    const tdPct = +((tds / DRIVES_PER_ARCH) * 100).toFixed(1);
    const rzTdPct = rzTrips > 0 ? +((rzTds / rzTrips) * 100).toFixed(1) : 0;
    const thirdPct = thirdAtt > 0 ? +((thirdConv / thirdAtt) * 100).toFixed(1) : 0;
    const toPct = +((turnovers / DRIVES_PER_ARCH) * 100).toFixed(1);
    const sackPct = totalPassDb > 0 ? +((sacks / totalPassDb) * 100).toFixed(1) : 0;
    const rzEpa = rzPlays > 0 ? +(rzEpaSum / rzPlays).toFixed(4) : 0;
    const openEpa = openPlays > 0 ? +(openEpaSum / openPlays).toFixed(4) : 0;
    const fakeMeanEpa = fakeSnaps > 0 ? +(fakeEpaSum / fakeSnaps).toFixed(4) : null;

    console.log(
      `  ${arch.id.padEnd(24)} | Pts/Drv=${ptsPerDrive.toFixed(2)} | TD=${tdPct.toFixed(1)}% | RZ_TD=${rzTdPct.toFixed(1)}% | 3rd=${thirdPct.toFixed(1)}% | TO=${toPct.toFixed(1)}% | Sack=${sackPct.toFixed(1)}% | OpenEPA=${openEpa >= 0 ? '+' : ''}${openEpa.toFixed(3)} | RzEPA=${rzEpa >= 0 ? '+' : ''}${rzEpa.toFixed(3)}` +
        (fakeMeanEpa !== null ? ` | FakeEPA=${fakeMeanEpa >= 0 ? '+' : ''}${fakeMeanEpa.toFixed(3)}` : '')
    );

    results.push({
      id: arch.id,
      label: arch.label,
      drives: DRIVES_PER_ARCH,
      totalPlays,
      playsPerDrive: +(totalPlays / DRIVES_PER_ARCH).toFixed(2),
      ptsPerDrive,
      estGamePpg11Drives: +(ptsPerDrive * 11.0).toFixed(1),
      tdPct,
      fgPct: +((fgs / DRIVES_PER_ARCH) * 100).toFixed(1),
      puntPct: +((punts / DRIVES_PER_ARCH) * 100).toFixed(1),
      turnoverPct: toPct,
      todPct: +((tod / DRIVES_PER_ARCH) * 100).toFixed(1),
      rzTrips,
      rzTdPct,
      thirdDownConvPct: thirdPct,
      sackPct,
      meanDriveEpa: +(totalDriveEpa / DRIVES_PER_ARCH).toFixed(3),
      openFieldEpaPerPlay: openEpa,
      redZoneEpaPerPlay: rzEpa,
      fakeSnaps,
      fakeMeanEpa,
    });
  }

  const report = {
    generatedAt: new Date().toISOString(),
    drivesPerArchitecture: DRIVES_PER_ARCH,
    methodologyNote:
      'True snap-by-snap 20 Hz stateful 4-down physics drives via simulatePlayFast() with live down/distance/red-zone spatial compression, situational defensive calls, and snap-to-snap Defensive Memory updates (zero static outcome-pool resampling).',
    results,
  };
  const outPath = path.join(process.cwd(), 'src', 'data', 'stateful_4down_drives_report.json');
  fs.writeFileSync(outPath, JSON.stringify(report, null, 2), 'utf8');
  console.log(`\nWrote ${outPath}`);
}

main();
