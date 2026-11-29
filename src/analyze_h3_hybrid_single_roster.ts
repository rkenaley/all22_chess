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

interface SingleRosterSpec {
  id: string;
  label: string;
  capSummary: string;
  qb1: RatingsBlock;
  qb2: RatingsBlock;
  ol: RatingsBlock;
  olBlock: number;
  wr1: RatingsBlock;
  wr2: RatingsBlock;
  sl: RatingsBlock;
  te: RatingsBlock;
  teBlock: number;
  rb: RatingsBlock;
  rbBlock: number;
}

// ONE IDENTICAL $165.0M ROSTER USED BY ALL 4 SINGLE-ROSTER COORDINATORS:
// $22M 2-QB ($13M QB1 + $9M QB2) + $74M OL + $33M WR + $26M TE + $10M RB = $165.0M
const ONE_ROSTER_TRENCH_2QB_165M: SingleRosterSpec = {
  id: 'ONE_ROSTER_TRENCH_2QB_165M',
  label: 'Single $165M Roster ($13M QB1 + $9M QB2 / $74M OL / $33M WR / $26M TE / $10M RB)',
  capSummary: '$22M 2-QB ($13M+$9M) / $74M OL / $33M WR / $26M TE / $10M RB = $165.0M',
  qb1: { speed: 89, accel: 90, power: 85, finesse: 84, awareness: 83 },
  qb2: { speed: 88, accel: 89, power: 85, finesse: 83, awareness: 82 },
  ol: { speed: 81, accel: 87, power: 93, finesse: 92, awareness: 92 },
  olBlock: 93,
  wr1: { speed: 89, accel: 89, power: 71, finesse: 88, awareness: 87 },
  wr2: { speed: 87, accel: 87, power: 69, finesse: 85, awareness: 84 },
  sl: { speed: 87, accel: 88, power: 68, finesse: 85, awareness: 85 },
  te: { speed: 88, accel: 89, power: 88, finesse: 89, awareness: 89 },
  teBlock: 89,
  rb: { speed: 91, accel: 92, power: 83, finesse: 87, awareness: 86 },
  rbBlock: 73,
};

// Supermax Control Roster ($165.0M: $60M QB / $44M OL / $39M WR / $14M TE / $8M RB)
const CONTROL_SUPERMAX_60M_ROSTER: SingleRosterSpec = {
  id: 'CONTROL_SUPERMAX_60M_ROSTER',
  label: 'Control $165M Supermax ($60M Pocket QB / $44M OL / $39M WR / $14M TE / $8M RB)',
  capSummary: '$60M QB / $44M OL / $39M WR / $14M TE / $8M RB = $165.0M',
  qb1: { speed: 74, accel: 78, power: 75, finesse: 95, awareness: 95 },
  qb2: { speed: 74, accel: 78, power: 75, finesse: 74, awareness: 74 },
  ol: { speed: 74, accel: 79, power: 83, finesse: 82, awareness: 83 },
  olBlock: 82,
  wr1: { speed: 91, accel: 91, power: 71, finesse: 90, awareness: 88 },
  wr2: { speed: 89, accel: 89, power: 69, finesse: 87, awareness: 86 },
  sl: { speed: 88, accel: 89, power: 68, finesse: 86, awareness: 86 },
  te: { speed: 84, accel: 85, power: 80, finesse: 83, awareness: 83 },
  teBlock: 80,
  rb: { speed: 90, accel: 91, power: 82, finesse: 86, awareness: 84 },
  rbBlock: 70,
};

type CoordinatorMode =
  | 'PURE_TRENCH_BULLY_1ROSTER'
  | 'PURE_CHIRAL_MDP_1ROSTER'
  | 'HYBRID_3RD_AND_RZ_1ROSTER'
  | 'HYBRID_3RD_ONLY_1ROSTER'
  | 'CONTROL_SHAN12_60M_POCKET';

interface CoordinatorSpec {
  id: CoordinatorMode;
  label: string;
  roster: SingleRosterSpec;
  usesTwoQbPackage: boolean;
}

const COORDINATORS: CoordinatorSpec[] = [
  {
    id: 'PURE_TRENCH_BULLY_1ROSTER',
    label: 'Pure Trench Bully R3 (100% Shan-12, Same $165M Roster)',
    roster: ONE_ROSTER_TRENCH_2QB_165M,
    usesTwoQbPackage: false,
  },
  {
    id: 'PURE_CHIRAL_MDP_1ROSTER',
    label: 'Pure Chiral 2-QB Live-MDP (100% 2-QB, Same $165M Roster)',
    roster: ONE_ROSTER_TRENCH_2QB_165M,
    usesTwoQbPackage: true,
  },
  {
    id: 'HYBRID_3RD_AND_RZ_1ROSTER',
    label: '1-Roster Hybrid (Shan-12 Early + Chiral MDP 3rd & RZ)',
    roster: ONE_ROSTER_TRENCH_2QB_165M,
    usesTwoQbPackage: true,
  },
  {
    id: 'HYBRID_3RD_ONLY_1ROSTER',
    label: '1-Roster Hybrid (Shan-12 Early/RZ + Chiral MDP 3rd>=4)',
    roster: ONE_ROSTER_TRENCH_2QB_165M,
    usesTwoQbPackage: true,
  },
  {
    id: 'CONTROL_SHAN12_60M_POCKET',
    label: 'Control: Shanahan-12 ($60M Pocket / $44M OL)',
    roster: CONTROL_SUPERMAX_60M_ROSTER,
    usesTwoQbPackage: false,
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

function buildRosterOffense(
  roster: SingleRosterSpec,
  playId: string,
  isChiralPlay: boolean,
  def: SimAgent[],
  snapIdx: number
): { agents: SimAgent[]; qb2TookSnap: boolean } {
  let agents: SimAgent[];
  let qb2TookSnap = false;

  if (isChiralPlay) {
    const cp = CHIRAL_2QB_PLAYBOOK.find((c) => c.id === playId) ?? CHIRAL_2QB_PLAYBOOK[0];
    agents = cp.buildOffense();
    const { side } = selectDirectionalSnapSide(def, snapIdx);
    qb2TookSnap = side === 'RIGHT';
    if (side === 'LEFT') agents = mirrorOff(agents);
  } else {
    const base = BASELINE_PHILOSOPHIES.find((p) => p.id === 'SHANAHAN_12_PA')!;
    const prof: BaselineRosterProfile = {
      ...base,
      ol: roster.ol,
      qb: roster.qb1,
      wr1: roster.wr1,
      wr2: roster.wr2,
      sl: roster.sl,
      te: roster.te,
      rb: roster.rb,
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

  const mapped = agents.map((raw) => {
    const c: SimAgent = JSON.parse(JSON.stringify(raw));
    if (['LT', 'LG', 'C', 'RG', 'RT'].includes(c.pos)) {
      c.ratings = { ...roster.ol };
      c.blockRating = roster.olBlock;
    } else if (c.id === 'QB') {
      c.ratings = { ...roster.qb1 };
      c.blockRating = 48;
    } else if (c.id === 'RB' && isChiralPlay && c.pos === 'QB') {
      c.ratings = { ...roster.qb2 };
      c.blockRating = 48;
    } else if (c.id === 'RB') {
      c.ratings = { ...roster.rb };
      c.blockRating = roster.rbBlock;
    } else if (c.id === 'WR1') {
      c.ratings = { ...roster.wr1 };
      c.blockRating = 58;
    } else if (c.id === 'WR2') {
      c.ratings = { ...roster.wr2 };
      c.blockRating = 58;
    } else if (c.pos === 'TE' || c.id === 'TE') {
      c.ratings = { ...roster.te };
      c.blockRating = roster.teBlock;
    } else if (c.id === 'SL') {
      c.ratings = { ...roster.sl };
      c.blockRating = 62;
    }
    if (c.optionPass?.enabled) c.optionPass.throwerRating = c.ratings.finesse;
    return c;
  });

  return { agents: mapped, qb2TookSnap };
}

function pickSituationalDefense(
  down: 1 | 2 | 3 | 4,
  distance: number,
  y2g: number,
  isChiralPackageOnField: boolean,
  rng: () => number
): AnyDefFrontId {
  if (y2g <= 6) {
    return rng() < 0.65 ? 'GOAL_LINE_62_PINCH' : 'BASE_43_OVER_C1';
  }
  if (down >= 3 && distance >= 7) {
    const pool: AnyDefFrontId[] = isChiralPackageOnField
      ? ['DIME_QUARTERS_MATCH', 'NICKEL_QB_SPY_CONTAIN_C1', 'NICKEL_SYMMETRIC_WIDE9_C4', 'DIME_MUG_C0']
      : ['DIME_QUARTERS_MATCH', 'NICKEL_SIM_C2', 'DIME_MUG_C0', 'NICKEL_CALVIN_BRACKET_WR1'];
    return pool[Math.floor(rng() * pool.length)];
  }
  if (down >= 3 && distance <= 2) {
    const pool: AnyDefFrontId[] = ['BASE_34_BEAR_C4', 'BASE_43_OVER_C1', 'VIKINGS_MUG_CROSSDOG_C0'];
    return pool[Math.floor(rng() * pool.length)];
  }
  const basePool: AnyDefFrontId[] = isChiralPackageOnField
    ? ['NICKEL_OVER_C3', 'NICKEL_UNDER_C1', 'NICKEL_SYMMETRIC_WIDE9_C4', 'BASE_34_DOUBLE_EDGE_SPY_C3', 'NICKEL_QB_SPY_CONTAIN_C1', 'BASE_34_BEAR_C4']
    : ['NICKEL_OVER_C3', 'NICKEL_UNDER_C1', 'NICKEL_SIM_C2', 'BASE_34_BEAR_C4', 'DIME_QUARTERS_MATCH', 'NICKEL_CALVIN_BRACKET_WR1'];
  return basePool[Math.floor(rng() * basePool.length)];
}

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
  m.pitchPrime *= 0.65;
  m.exchPrime *= 0.65;
  m.pitchAntic *= 0.60;
  m.exchAntic *= 0.60;

  if (family === 'PERIMETER_PITCH_TOSS') {
    if (isFake) {
      m.pitchPrime = Math.max(-1.0, m.pitchPrime - 0.85);
    } else {
      m.pitchPrime = Math.min(1.0, m.pitchPrime + 0.78);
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

function pickShanahanCall(
  down: 1 | 2 | 3 | 4,
  distance: number,
  y2g: number,
  useRead3: boolean,
  rng: () => number
): { playId: string; isChiral: boolean; family: FakeActionFamily | null; isFake: boolean } {
  // Identical realistic 8-play NFL Shanahan-12 situational mix as analyze_stateful_4down_drives.ts
  const passProb = down >= 3 && distance >= 5 ? 0.88 : down >= 3 && distance <= 2 ? 0.32 : y2g <= 6 ? 0.42 : 0.50;
  if (rng() < passProb) {
    const pPool = useRead3
      ? y2g <= 12
        ? ['READ3_MESH_VOID', 'QUICK_SLANT', 'PA_UC_BOOT']
        : ['READ3_MESH_VOID', 'PA_UC_BOOT', 'PA_FLOOD', 'QUICK_SLANT', 'DAGGER']
      : y2g <= 12
      ? ['MESH', 'QUICK_SLANT', 'PA_UC_BOOT']
      : ['MESH', 'PA_UC_BOOT', 'PA_FLOOD', 'QUICK_SLANT', 'DAGGER'];
    const playId = pPool[Math.floor(rng() * pPool.length)];
    const family: FakeActionFamily | null = playId === 'PA_UC_BOOT' || playId === 'PA_FLOOD' ? 'SPLIT_GUN_EXCHANGE' : null;
    return { playId, isChiral: false, family, isFake: false };
  }
  const rPool = ['DUO', 'PIN_PULL', 'OUTSIDE_ZONE'];
  const playId = rPool[Math.floor(rng() * rPool.length)];
  const family: FakeActionFamily | null = playId === 'PIN_PULL' || playId === 'OUTSIDE_ZONE' ? 'PERIMETER_PITCH_TOSS' : 'SPLIT_GUN_EXCHANGE';
  return { playId, isChiral: false, family, isFake: false };
}

function pickChiralMdpCall(
  down: 1 | 2 | 3 | 4,
  distance: number,
  y2g: number,
  mem: LiveDriveMemory,
  rng: () => number
): { playId: string; isChiral: boolean; family: FakeActionFamily | null; isFake: boolean } {
  // Identical Live-MDP sequencer as analyze_stateful_4down_drives.ts — early-down Shan-12 OZ/Pin-Pull/PA primes fakes!
  if (down >= 3 && distance >= 6) {
    if (mem.exchPrime >= 0.35) {
      return { playId: 'CHIRAL_PA_SEAM_FLOOD', isChiral: true, family: 'SPLIT_GUN_EXCHANGE', isFake: true };
    }
    if (mem.pitchPrime >= 0.35) {
      return { playId: 'CHIRAL_FAKE_SWEEP_READ3_SEAM', isChiral: true, family: 'PERIMETER_PITCH_TOSS', isFake: true };
    }
    return { playId: 'CHIRAL_READ3_MESH_VOID', isChiral: true, family: null, isFake: false };
  }
  if (mem.exchPrime >= 0.45 && rng() < 0.72) {
    return {
      playId: rng() < 0.55 ? 'CHIRAL_FAKE_EXCHANGE_BOOT_FLOOD' : 'CHIRAL_PA_SEAM_FLOOD',
      isChiral: true,
      family: 'SPLIT_GUN_EXCHANGE',
      isFake: true,
    };
  }
  if (mem.pitchPrime >= 0.45 && rng() < 0.72) {
    return {
      playId: rng() < 0.65 ? 'CHIRAL_FAKE_PITCH_COUNTER_KEEP' : 'CHIRAL_FAKE_SWEEP_READ3_SEAM',
      isChiral: true,
      family: 'PERIMETER_PITCH_TOSS',
      isFake: true,
    };
  }
  if (mem.pitchAntic <= mem.exchAntic && rng() < 0.58) {
    return { playId: 'CHIRAL_DIRECT_SNAP_LASER', isChiral: true, family: 'PERIMETER_PITCH_TOSS', isFake: false };
  }
  if (y2g <= 8 || (down >= 3 && distance <= 2)) {
    return { playId: 'CHIRAL_SPLIT_GUN_INSIDE_EXCHANGE', isChiral: true, family: 'SPLIT_GUN_EXCHANGE', isFake: false };
  }
  return rng() < 0.5
    ? { playId: 'CHIRAL_SPLIT_GUN_INSIDE_EXCHANGE', isChiral: true, family: 'SPLIT_GUN_EXCHANGE', isFake: false }
    : { playId: 'CHIRAL_READ3_MESH_VOID', isChiral: true, family: null, isFake: false };
}

function choosePlay(
  mode: CoordinatorMode,
  down: 1 | 2 | 3 | 4,
  distance: number,
  y2g: number,
  mem: LiveDriveMemory,
  rng: () => number
): { playId: string; isChiral: boolean; family: FakeActionFamily | null; isFake: boolean } {
  if (mode === 'PURE_TRENCH_BULLY_1ROSTER') {
    return pickShanahanCall(down, distance, y2g, true, rng);
  }
  if (mode === 'CONTROL_SHAN12_60M_POCKET') {
    return pickShanahanCall(down, distance, y2g, false, rng);
  }
  if (mode === 'PURE_CHIRAL_MDP_1ROSTER') {
    return pickChiralMdpCall(down, distance, y2g, mem, rng);
  }
  if (mode === 'HYBRID_3RD_AND_RZ_1ROSTER') {
    const triggerChiral = (down >= 3 && distance >= 3) || y2g <= 18;
    return triggerChiral
      ? pickChiralMdpCall(down, distance, y2g, mem, rng)
      : pickShanahanCall(down, distance, y2g, true, rng);
  }
  // HYBRID_3RD_ONLY_1ROSTER: keep Trench Bully in Red Zone (85% RZ TD, low TOs), deploy Chiral ONLY on 3rd/4th & >=4!
  const triggerChiral = down >= 3 && distance >= 4;
  return triggerChiral
    ? pickChiralMdpCall(down, distance, y2g, mem, rng)
    : pickShanahanCall(down, distance, y2g, true, rng);
}

function runAnalysis(): void {
  const engine = new All22KinematicEngine();
  const DRIVES = 180;
  const results = [];

  console.log('================================================================================');
  console.log('HYPOTHESIS #3: STRICT ONE-ROSTER ($165M) 80/20 SITUATIONAL HYBRID (180 DRIVES)');
  console.log('================================================================================');

  for (let ci = 0; ci < COORDINATORS.length; ci++) {
    const coord = COORDINATORS[ci];
    const rng = createRng(99100 + ci * 131);

    let totalPts = 0;
    let totalPlays = 0;
    let chiralPlays = 0;
    let tds = 0;
    let fgs = 0;
    let punts = 0;
    let turnovers = 0;
    let tods = 0;
    let rzTrips = 0;
    let rzTds = 0;
    let thirdAtt = 0;
    let thirdConv = 0;
    let sacks = 0;
    let passSnaps = 0;
    let qb1Hits = 0;
    let qb2Hits = 0;
    let openEpaSum = 0;
    let openSnaps = 0;
    let rzEpaSum = 0;
    let rzSnaps = 0;
    let fakeSnaps = 0;
    let fakeEpaSum = 0;

    for (let d = 0; d < DRIVES; d++) {
      let down: 1 | 2 | 3 | 4 = 1;
      let dist = 10;
      let y2g = 75;
      let reachedRz = false;
      const mem: LiveDriveMemory = { pitchPrime: 0, exchPrime: 0, pitchAntic: 0, exchAntic: 0, lastFamily: null };

      for (let snap = 0; snap < 20; snap++) {
        if (y2g <= 20) reachedRz = true;

        // 4th down decision (identical NFL analytics rules as analyze_stateful_4down_drives.ts)
        if (down === 4) {
          const ballOn = 100 - y2g;
          const kickDist = y2g + 17;
          const goForIt =
            (ballOn >= 60 && dist <= 2) ||
            (ballOn >= 96 && dist <= 3) ||
            (ballOn >= 48 && ballOn <= 62 && dist <= 1);
          if (!goForIt) {
            if (kickDist <= 57) {
              if (rng() < fgMakeProb(kickDist)) {
                totalPts += 3;
                fgs++;
              } else {
                tods++;
              }
            } else {
              punts++;
            }
            break;
          }
        }

        const call = choosePlay(coord.id, down, dist, y2g, mem, rng);
        const frontId = pickSituationalDefense(down, dist, y2g, call.isChiral, rng);
        const def = buildAnyDefense(frontId);
        const { agents: off, qb2TookSnap } = buildRosterOffense(coord.roster, call.playId, call.isChiral, def, snap + d * 7);

        const fieldCtx: SimFieldContext = {
          down,
          distance: dist,
          yardLineToGoal: y2g,
          defensiveMemory: toMemoryCtx(mem),
          offenseActionFamily: call.family ?? undefined,
        };

        const out = engine.simulatePlayFast([...off, ...def], 0.70, fieldCtx);
        totalPlays++;
        if (call.isChiral) chiralPlays++;

        // Track QB hit exposure (sacks, scrambles, designed QB runs / Chiral exchanges)
        const isQbContact =
          out.sack ||
          out.scrambled ||
          out.exoticEvent === 'DESIGNED_SCRAMBLE_READ3' ||
          (call.isChiral && (call.playId.includes('KEEP') || call.playId.includes('SWEEP') || out.pressured));
        if (isQbContact) {
          if (call.isChiral && qb2TookSnap) qb2Hits++;
          else qb1Hits++;
        }

        if (y2g <= 15) {
          rzEpaSum += out.epa;
          rzSnaps++;
        } else {
          openEpaSum += out.epa;
          openSnaps++;
        }
        if (call.isFake) {
          fakeSnaps++;
          fakeEpaSum += out.epa;
        }
        if (out.sack) sacks++;
        if (out.sack || out.completed || out.intercepted || out.terminationReason === 'INCOMPLETE') {
          passSnaps++;
        }

        if (down === 3) {
          thirdAtt++;
          if (out.touchdown || out.yards >= dist) thirdConv++;
        }

        updateMemoryAfterPlay(mem, call.family, call.isFake);

        if (out.intercepted || out.terminationReason === 'FUMBLE_LOST') {
          turnovers++;
          break;
        }
        if (out.touchdown || out.yards >= y2g) {
          totalPts += 7;
          tds++;
          if (reachedRz) rzTds++;
          break;
        }

        y2g = Math.max(1, Math.min(99, y2g - out.yards));
        if (out.yards >= dist) {
          down = 1;
          dist = Math.min(10, y2g);
        } else {
          if (down === 4) {
            tods++;
            break;
          }
          down = (down + 1) as 2 | 3 | 4;
          dist = Math.max(1, +(dist - out.yards).toFixed(1));
        }
      }
      if (reachedRz) rzTrips++;
    }

    const scale17G = 187 / DRIVES; // ~11 drives/game * 17 games = 187 drives/season
    const row = {
      id: coord.id,
      label: coord.label,
      rosterId: coord.roster.id,
      capSummary: coord.roster.capSummary,
      drives: DRIVES,
      totalPlays,
      chiralSnapSharePct: +((chiralPlays / Math.max(1, totalPlays)) * 100).toFixed(1),
      ptsPerDrive: +(totalPts / DRIVES).toFixed(2),
      estGamePpg11Drives: +((totalPts / DRIVES) * 11).toFixed(1),
      tdPct: +((tds / DRIVES) * 100).toFixed(1),
      fgPct: +((fgs / DRIVES) * 100).toFixed(1),
      puntPct: +((punts / DRIVES) * 100).toFixed(1),
      turnoverPct: +((turnovers / DRIVES) * 100).toFixed(1),
      todPct: +((tods / DRIVES) * 100).toFixed(1),
      rzTrips,
      rzTdPct: +((rzTds / Math.max(1, rzTrips)) * 100).toFixed(1),
      thirdDownConvPct: +((thirdConv / Math.max(1, thirdAtt)) * 100).toFixed(1),
      sackPct: +((sacks / Math.max(1, passSnaps)) * 100).toFixed(1),
      qb1Hits17G: +(qb1Hits * scale17G).toFixed(1),
      qb2Hits17G: +(qb2Hits * scale17G).toFixed(1),
      totalQbHits17G: +((qb1Hits + qb2Hits) * scale17G).toFixed(1),
      openFieldEpa: +(openEpaSum / Math.max(1, openSnaps)).toFixed(4),
      redZoneEpa: +(rzEpaSum / Math.max(1, rzSnaps)).toFixed(4),
      fakeSnaps,
      fakeMeanEpa: fakeSnaps > 0 ? +(fakeEpaSum / fakeSnaps).toFixed(4) : null,
    };
    results.push(row);
    console.log(
      `${row.id.padEnd(28)} | 2QB=${String(row.chiralSnapSharePct + '%').padStart(5)} | Pts/Drv=${row.ptsPerDrive.toFixed(2)} (${row.estGamePpg11Drives} PPG) | TD=${row.tdPct}% RZ=${row.rzTdPct}% 3rd=${row.thirdDownConvPct}% TO=${row.turnoverPct}% | QB1+2 Hits/17G=${row.qb1Hits17G}+${row.qb2Hits17G}`
    );
  }

  const outPath = path.resolve(process.cwd(), 'src/data/h3_hybrid_single_roster_report.json');
  fs.writeFileSync(
    outPath,
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        drivesPerCoordinator: DRIVES,
        sharedSingleRoster: ONE_ROSTER_TRENCH_2QB_165M,
        results,
      },
      null,
      2
    )
  );
  console.log(`\nWrote ${outPath}`);
}

runAnalysis();
