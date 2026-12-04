import fs from 'node:fs';
import path from 'node:path';
import {
  All22KinematicEngine,
  DefensiveMemoryContext,
  FakeActionFamily,
  SimAgent,
  SimFieldContext,
} from './engine.js';
import { buildModern2027Defense, ModernDefFrontId } from './vanguard_2027_playbook.js';
import {
  BASELINE_PHILOSOPHIES,
  BaselineRosterProfile,
  buildBaselinePlay,
  CanonicalPlayId,
} from './canonical_baselines.js';
import { CHIRAL_2QB_PLAYBOOK } from './chiral_playbook_presets.js';
import { selectDirectionalSnapSide } from './analyze_read3_scramble_and_dual_qb.js';

type DefGroupKey = 'EDGE' | 'IDL' | 'LB' | 'DB';

interface RatingsBlock {
  speed: number;
  accel: number;
  power: number;
  finesse: number;
  awareness: number;
}

interface CapAllocation {
  offCapM: number;
  defCapM: number;
  offPct: number;
  defPct: number;
  qbM: number;
  olM: number;
  wrM: number;
  teM: number;
  rbM: number;
  edgeM: number;
  idlM: number;
  lbM: number;
  dbM: number;
}

interface EaglesTeamSeasonSpec {
  timelineId:
    | 'T1_STATUS_QUO_CONV11'
    | 'T2_TRENCH_HYBRID_SUPERDL'
    | 'T3_DEEP_WR_DPI_HUNTER'
    | 'T4_POST_HURTS_2QB_RESET';
  timelineName: string;
  shortLabel: string;
  year: 2027 | 2028;
  nflCapM: number;
  cap: CapAllocation;
  scheme: 'CONV_11' | 'SHANAHAN_12';
  useRead3: boolean;
  usesTwoQbHybrid3rdDown: boolean;
  plays: CanonicalPlayId[];
  qb1Label: string;
  qb2Label: string;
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
  defRatings: Record<DefGroupKey, RatingsBlock>;
  keyMoves: string[];
  backupCliffPpg: number; // PPG penalty when QB1 misses a game
}

const EVAL_FRONTS: ModernDefFrontId[] = [
  'NICKEL_OVER_C3',
  'NICKEL_UNDER_C1',
  'NICKEL_SIM_C2',
  'BASE_34_BEAR_C4',
  'BASE_43_OVER_C1',
  'DIME_QUARTERS_MATCH',
];

// ============================================================================
// REAL-WORLD PHILADELPHIA EAGLES 2027-2028 BRANCHED CAMPAIGN TIMELINES
// Anchored to December 2026 reality:
//   - AJ Brown traded to NE (dead money absorbed); DeVonta Smith = WR1
//   - Jordan Davis traded to JAX (Nov 2026) -> EXTRA 2027 1st Round Pick (2x 1sts!)
//   - Cam Jurgens traded to BAL -> Drew Kendall (C) / Tyler Steen (RG)
//   - Jalen Hurts $42.1M 2027 cap hit (locked guarantees), NTC
//   - Jordan Mailata (LT), Landon Dickerson (LG), Lane Johnson (twilight RT decision)
//   - Jalen Carter (All-Pro 3T entering $35M+ APY extension window)
//   - Quinyon Mitchell + Cooper DeJean on rookie-scale DB contracts (2027-2028 surplus!)
// ============================================================================
const TEAM_SEASONS: EaglesTeamSeasonSpec[] = [
  // --------------------------------------------------------------------------
  // TIMELINE A: STATUS QUO / CONVENTIONAL RELOAD (CONV-11 + LANE RETIREMENT CLIFF)
  // --------------------------------------------------------------------------
  {
    timelineId: 'T1_STATUS_QUO_CONV11',
    timelineName: 'Timeline A · Status Quo Static Conv-11',
    shortLabel: 'T1 Status Quo',
    year: 2027,
    nflCapM: 325,
    cap: {
      offCapM: 202,
      defCapM: 123,
      offPct: 62.2,
      defPct: 37.8,
      qbM: 48,
      olM: 64,
      wrM: 52,
      teM: 22,
      rbM: 16,
      edgeM: 30,
      idlM: 34,
      lbM: 18,
      dbM: 41,
    },
    scheme: 'CONV_11',
    useRead3: false,
    usesTwoQbHybrid3rdDown: false,
    plays: ['DAGGER', 'MESH', 'FOUR_VERTS', 'PA_FLOOD', 'QUICK_SLANT', 'INSIDE_ZONE', 'OUTSIDE_ZONE', 'DUO'],
    qb1Label: 'Jalen Hurts ($42.1M, Static Pocket Role)',
    qb2Label: 'Tanner McKee / Cheap Vet ($6M)',
    qb1: { speed: 87, accel: 88, power: 86, finesse: 86, awareness: 85 },
    qb2: { speed: 74, accel: 76, power: 78, finesse: 76, awareness: 76 },
    ol: { speed: 77, accel: 82, power: 88, finesse: 87, awareness: 87 },
    olBlock: 87,
    wr1: { speed: 92, accel: 93, power: 70, finesse: 92, awareness: 91 }, // DeVonta Smith
    wr2: { speed: 91, accel: 91, power: 72, finesse: 89, awareness: 87 }, // 2027 1st WR2
    sl: { speed: 89, accel: 90, power: 68, finesse: 86, awareness: 85 },
    te: { speed: 84, accel: 85, power: 82, finesse: 86, awareness: 86 }, // Aging Goedert
    teBlock: 82,
    rb: { speed: 92, accel: 93, power: 86, finesse: 90, awareness: 88 }, // Saquon Barkley
    rbBlock: 73,
    defRatings: {
      EDGE: { speed: 86, accel: 87, power: 85, finesse: 85, awareness: 85 },
      IDL: { speed: 76, accel: 80, power: 91, finesse: 89, awareness: 89 }, // Carter + depth
      LB: { speed: 87, accel: 88, power: 84, finesse: 84, awareness: 86 }, // Baun
      DB: { speed: 92, accel: 93, power: 76, finesse: 91, awareness: 90 }, // Mitchell + DeJean + 1st S/CB
    },
    keyMoves: [
      'Lane Johnson plays final 2027 season ($25M); 2027 1st #1 spent on WR2, 1st #2 (JAX) on DB',
      'Keep Hurts ($42.1M), aging Goedert, and Saquon ($16M) in rigid Conv-11 spread',
    ],
    backupCliffPpg: 5.5,
  },
  {
    timelineId: 'T1_STATUS_QUO_CONV11',
    timelineName: 'Timeline A · Status Quo Static Conv-11',
    shortLabel: 'T1 Status Quo',
    year: 2028,
    nflCapM: 345,
    cap: {
      offCapM: 221,
      defCapM: 124,
      offPct: 64.1,
      defPct: 35.9,
      qbM: 54,
      olM: 55,
      wrM: 70,
      teM: 24,
      rbM: 18,
      edgeM: 28,
      idlM: 42,
      lbM: 16,
      dbM: 38,
    },
    scheme: 'CONV_11',
    useRead3: false,
    usesTwoQbHybrid3rdDown: false,
    plays: ['DAGGER', 'MESH', 'FOUR_VERTS', 'PA_FLOOD', 'QUICK_SLANT', 'INSIDE_ZONE', 'OUTSIDE_ZONE', 'DUO'],
    qb1Label: 'Jalen Hurts ($48M+ Restructured Cap)',
    qb2Label: 'Pocket Backup ($6M)',
    qb1: { speed: 85, accel: 86, power: 85, finesse: 86, awareness: 85 },
    qb2: { speed: 74, accel: 76, power: 78, finesse: 76, awareness: 76 },
    ol: { speed: 74, accel: 79, power: 83, finesse: 82, awareness: 83 }, // Post-Lane retirement OL dip!
    olBlock: 82,
    wr1: { speed: 92, accel: 92, power: 70, finesse: 92, awareness: 91 },
    wr2: { speed: 92, accel: 92, power: 72, finesse: 90, awareness: 89 },
    sl: { speed: 89, accel: 90, power: 68, finesse: 86, awareness: 85 },
    te: { speed: 83, accel: 84, power: 80, finesse: 84, awareness: 84 },
    teBlock: 80,
    rb: { speed: 89, accel: 90, power: 83, finesse: 86, awareness: 86 }, // Aging RB curve
    rbBlock: 71,
    defRatings: {
      EDGE: { speed: 85, accel: 86, power: 84, finesse: 84, awareness: 84 },
      IDL: { speed: 76, accel: 80, power: 91, finesse: 89, awareness: 88 },
      LB: { speed: 85, accel: 86, power: 83, finesse: 83, awareness: 85 },
      DB: { speed: 91, accel: 92, power: 75, finesse: 90, awareness: 89 }, // Post-rookie squeeze on defense
    },
    keyMoves: [
      'Lane Johnson retires leaving OL without blue-chip RT (82 BLK); Jalen Carter megadeal squeezes Def depth to 35.9%',
      'Over-64% offensive spend + aging Saquon ($18M) in static Conv-11 produces classic cap-squeeze slump',
    ],
    backupCliffPpg: 5.5,
  },

  // --------------------------------------------------------------------------
  // TIMELINE B: HOWIE TRENCH-MONSTER + 1-ROSTER 80/20 HYBRID
  // --------------------------------------------------------------------------
  {
    timelineId: 'T2_TRENCH_HYBRID_SUPERDL',
    timelineName: 'Timeline B · Trench-Monster + 1-Roster 2-QB Hybrid',
    shortLabel: 'T2 Trench+Hyb',
    year: 2027,
    nflCapM: 325,
    cap: {
      offCapM: 188,
      defCapM: 137,
      offPct: 57.8,
      defPct: 42.2,
      qbM: 47, // Hurts $42.1M + $5M fast 3rd-down QB2
      olM: 76, // Mailata + Dickerson + Kendall/Steen + 2027 1st #1 Blue-Chip RT!
      wrM: 34, // DeVonta Smith + bargain speed
      teM: 19, // 2027 2nd Rd Inline+Seam TE Heir
      rbM: 12,
      edgeM: 52, // Nolan Smith + 2027 1st #2 (JAX) Alpha EDGE1!
      idlM: 42, // Jalen Carter (yr4) + FA NT
      lbM: 18, // Zack Baun
      dbM: 25, // Rookie-scale Mitchell ($4.5M) + DeJean + cheap S -> 92 DB at $25M!!
    },
    scheme: 'SHANAHAN_12',
    useRead3: true,
    usesTwoQbHybrid3rdDown: true,
    plays: ['PA_UC_BOOT', 'PA_FLOOD', 'QUICK_SLANT', 'DAGGER', 'MESH', 'OUTSIDE_ZONE', 'DUO', 'PIN_PULL'],
    qb1Label: 'Jalen Hurts ($42.1M, Shan-12 Read-3)',
    qb2Label: 'Budget Mobile QB2 ($5M, 3rd-Down Chiral Package)',
    qb1: { speed: 88, accel: 89, power: 86, finesse: 86, awareness: 85 },
    qb2: { speed: 89, accel: 90, power: 84, finesse: 83, awareness: 82 },
    ol: { speed: 81, accel: 87, power: 93, finesse: 92, awareness: 92 },
    olBlock: 93,
    wr1: { speed: 92, accel: 93, power: 70, finesse: 92, awareness: 91 }, // DeVonta
    wr2: { speed: 88, accel: 89, power: 69, finesse: 85, awareness: 84 },
    sl: { speed: 88, accel: 88, power: 68, finesse: 85, awareness: 85 },
    te: { speed: 88, accel: 89, power: 88, finesse: 89, awareness: 89 }, // 2027 2nd Inline/Seam TE
    teBlock: 89,
    rb: { speed: 91, accel: 92, power: 85, finesse: 88, awareness: 87 },
    rbBlock: 73,
    defRatings: {
      EDGE: { speed: 90, accel: 91, power: 93, finesse: 93, awareness: 91 }, // JAX 1st Alpha EDGE + Nolan Smith
      IDL: { speed: 78, accel: 82, power: 94, finesse: 92, awareness: 91 }, // Jalen Carter + FA NT
      LB: { speed: 87, accel: 88, power: 85, finesse: 86, awareness: 89 },
      DB: { speed: 93, accel: 94, power: 76, finesse: 92, awareness: 91 }, // Rookie-scale Mitchell + DeJean surplus!
    },
    keyMoves: [
      '2027 1st #1: Blue-Chip RT (Lane Heir, 93 OL); 1st #2 (JAX): Alpha EDGE1 paired w/ Carter (93 Super-DL)',
      '2nd: Inline/Seam TE (89 BLK); $5M Mobile QB2 runs Chiral Live-MDP on 3rd/4th & >=4 alongside Shan-12 Read-3',
      'Exploits Quinyon Mitchell + Cooper DeJean rookie deals ($25M total DB room = 92 DBs + 93 DL at 58/42 split)',
    ],
    backupCliffPpg: 1.4,
  },
  {
    timelineId: 'T2_TRENCH_HYBRID_SUPERDL',
    timelineName: 'Timeline B · Trench-Monster + 1-Roster 2-QB Hybrid',
    shortLabel: 'T2 Trench+Hyb',
    year: 2028,
    nflCapM: 345,
    cap: {
      offCapM: 199,
      defCapM: 146,
      offPct: 57.7,
      defPct: 42.3,
      qbM: 52, // Hurts + $5M QB2
      olM: 81, // Mailata + Dickerson + yr2 RT
      wrM: 35, // DeVonta + cheap speed
      teM: 21, // Yr2 TE
      rbM: 10, // Let aging Saquon walk -> 2028 2nd Rookie RB!
      edgeM: 54,
      idlM: 48, // Extended Jalen Carter + 2028 1st DT2!
      lbM: 16,
      dbM: 28, // Mitchell 5th-yr option + DeJean
    },
    scheme: 'SHANAHAN_12',
    useRead3: true,
    usesTwoQbHybrid3rdDown: true,
    plays: ['PA_UC_BOOT', 'PA_FLOOD', 'QUICK_SLANT', 'DAGGER', 'MESH', 'OUTSIDE_ZONE', 'DUO', 'PIN_PULL'],
    qb1Label: 'Jalen Hurts ($47M, Shan-12 Read-3)',
    qb2Label: 'Mobile QB2 ($5M, 3rd-Down Chiral Package)',
    qb1: { speed: 87, accel: 88, power: 86, finesse: 86, awareness: 86 },
    qb2: { speed: 89, accel: 90, power: 85, finesse: 84, awareness: 83 },
    ol: { speed: 81, accel: 87, power: 94, finesse: 93, awareness: 93 },
    olBlock: 94,
    wr1: { speed: 92, accel: 93, power: 70, finesse: 92, awareness: 91 },
    wr2: { speed: 89, accel: 89, power: 69, finesse: 86, awareness: 85 },
    sl: { speed: 88, accel: 89, power: 68, finesse: 86, awareness: 85 },
    te: { speed: 89, accel: 89, power: 89, finesse: 90, awareness: 90 },
    teBlock: 90,
    rb: { speed: 92, accel: 93, power: 85, finesse: 88, awareness: 86 }, // Fresh 2028 2nd RB
    rbBlock: 74,
    defRatings: {
      EDGE: { speed: 90, accel: 91, power: 94, finesse: 94, awareness: 92 },
      IDL: { speed: 79, accel: 83, power: 95, finesse: 93, awareness: 92 }, // Carter + 2028 1st DT2!
      LB: { speed: 87, accel: 88, power: 85, finesse: 86, awareness: 89 },
      DB: { speed: 93, accel: 94, power: 77, finesse: 93, awareness: 92 }, // Yr5 Mitchell + DeJean
    },
    keyMoves: [
      'Extend Jalen Carter ($22M Yr1 cap); let aging Saquon walk & draft 2028 2nd RB ($10M RB room vs $18M)',
      '2028 1st: Interior DT2 next to Carter (94 EDGE / 95 IDL); exercise Quinyon Mitchell 5th-year option',
    ],
    backupCliffPpg: 1.4,
  },

  // --------------------------------------------------------------------------
  // TIMELINE C: H6 ALPHA-WR DPI HUNTER + OL FLOOR ($90 OL + $95 WR)
  // --------------------------------------------------------------------------
  {
    timelineId: 'T3_DEEP_WR_DPI_HUNTER',
    timelineName: 'Timeline C · Alpha-WR DPI Hunter + OL Floor',
    shortLabel: 'T3 DPI Hunter',
    year: 2027,
    nflCapM: 325,
    cap: {
      offCapM: 198,
      defCapM: 127,
      offPct: 60.9,
      defPct: 39.1,
      qbM: 43,
      olM: 70, // 2027 JAX 1st RT keeps OL >= 90 BLK!
      wrM: 58, // 2027 1st #1 Alpha 6'3" X-WR + DeVonta Smith!
      teM: 15,
      rbM: 12,
      edgeM: 44, // 2027 2nd EDGE2 + Nolan Smith
      idlM: 40, // Jalen Carter
      lbM: 17,
      dbM: 26, // Mitchell + DeJean rookie surplus
    },
    scheme: 'SHANAHAN_12',
    useRead3: true,
    usesTwoQbHybrid3rdDown: false,
    plays: ['FOUR_VERTS', 'DAGGER', 'PA_FLOOD', 'PA_UC_BOOT', 'QUICK_SLANT', 'MESH', 'PIN_PULL', 'OUTSIDE_ZONE'],
    qb1Label: 'Jalen Hurts ($42.1M, Deep Shots + Read-3)',
    qb2Label: 'Backup QB ($4M)',
    qb1: { speed: 88, accel: 89, power: 86, finesse: 86, awareness: 85 },
    qb2: { speed: 76, accel: 78, power: 78, finesse: 77, awareness: 76 },
    ol: { speed: 79, accel: 85, power: 91, finesse: 90, awareness: 90 }, // 90 OL Floor!
    olBlock: 90,
    wr1: { speed: 95, accel: 95, power: 76, finesse: 96, awareness: 95 }, // 2027 1st #1 Alpha X-WR (AJB heir)
    wr2: { speed: 92, accel: 93, power: 70, finesse: 93, awareness: 92 }, // DeVonta Smith as WR2!
    sl: { speed: 90, accel: 91, power: 68, finesse: 88, awareness: 87 },
    te: { speed: 85, accel: 86, power: 83, finesse: 86, awareness: 86 },
    teBlock: 83,
    rb: { speed: 91, accel: 92, power: 84, finesse: 88, awareness: 86 },
    rbBlock: 72,
    defRatings: {
      EDGE: { speed: 88, accel: 89, power: 89, finesse: 89, awareness: 87 }, // 2nd rd EDGE2 + Nolan
      IDL: { speed: 77, accel: 81, power: 92, finesse: 90, awareness: 90 }, // Jalen Carter
      LB: { speed: 87, accel: 88, power: 84, finesse: 84, awareness: 86 },
      DB: { speed: 93, accel: 94, power: 76, finesse: 92, awareness: 91 }, // Mitchell + DeJean
    },
    keyMoves: [
      '2027 1st #1: Alpha 6\'3" X-WR (95 FIN/AWR) opposite DeVonta Smith to maximize H6 Deep-WR & NFL Spot-Foul DPI',
      '2027 1st #2 (JAX): Starting RT (90 OL floor) so Hurts has time to launch 25y+ go/dagger shots',
    ],
    backupCliffPpg: 5.5,
  },
  {
    timelineId: 'T3_DEEP_WR_DPI_HUNTER',
    timelineName: 'Timeline C · Alpha-WR DPI Hunter + OL Floor',
    shortLabel: 'T3 DPI Hunter',
    year: 2028,
    nflCapM: 345,
    cap: {
      offCapM: 206,
      defCapM: 139,
      offPct: 59.7,
      defPct: 40.3,
      qbM: 49,
      olM: 73,
      wrM: 60, // Yr2 Alpha X-WR + DeVonta
      teM: 14,
      rbM: 10,
      edgeM: 50, // 2028 1st EDGE!
      idlM: 45, // Extended Carter
      lbM: 16,
      dbM: 28,
    },
    scheme: 'SHANAHAN_12',
    useRead3: true,
    usesTwoQbHybrid3rdDown: false,
    plays: ['FOUR_VERTS', 'DAGGER', 'PA_FLOOD', 'PA_UC_BOOT', 'QUICK_SLANT', 'MESH', 'PIN_PULL', 'OUTSIDE_ZONE'],
    qb1Label: 'Jalen Hurts ($47M, Deep Shots + Read-3)',
    qb2Label: 'Backup QB ($4M)',
    qb1: { speed: 87, accel: 88, power: 86, finesse: 86, awareness: 86 },
    qb2: { speed: 76, accel: 78, power: 78, finesse: 77, awareness: 76 },
    ol: { speed: 79, accel: 85, power: 91, finesse: 90, awareness: 90 },
    olBlock: 90,
    wr1: { speed: 95, accel: 95, power: 76, finesse: 96, awareness: 95 },
    wr2: { speed: 92, accel: 93, power: 70, finesse: 93, awareness: 92 },
    sl: { speed: 90, accel: 91, power: 68, finesse: 88, awareness: 87 },
    te: { speed: 86, accel: 87, power: 85, finesse: 87, awareness: 87 }, // 2028 2nd TE
    teBlock: 86,
    rb: { speed: 91, accel: 92, power: 84, finesse: 87, awareness: 86 },
    rbBlock: 72,
    defRatings: {
      EDGE: { speed: 90, accel: 91, power: 92, finesse: 92, awareness: 90 }, // 2028 1st Alpha EDGE!
      IDL: { speed: 78, accel: 82, power: 94, finesse: 92, awareness: 91 }, // Extended Carter
      LB: { speed: 87, accel: 88, power: 84, finesse: 84, awareness: 86 },
      DB: { speed: 93, accel: 94, power: 77, finesse: 93, awareness: 92 },
    },
    keyMoves: [
      'Extend Jalen Carter + draft 2028 1st Alpha EDGE (upgrades pass rush to 92 without sacrificing 90 OL or 95 WRs)',
      'Let expensive aging RB walk to preserve 60/40 Off/Def cap health around Hurts + DeVonta + Alpha X-WR',
    ],
    backupCliffPpg: 5.5,
  },

  // --------------------------------------------------------------------------
  // TIMELINE D: 2027 TRENCH FOUNDATION -> 2028 POST-HURTS $18M 2-QB SUPER-ROSTER
  // --------------------------------------------------------------------------
  {
    timelineId: 'T4_POST_HURTS_2QB_RESET',
    timelineName: 'Timeline D · 2027 Trench -> 2028 Post-Hurts $18M 2-QB',
    shortLabel: 'T4 Post-Hurts',
    year: 2027,
    nflCapM: 325,
    cap: {
      offCapM: 188,
      defCapM: 137,
      offPct: 57.8,
      defPct: 42.2,
      qbM: 45, // Hurts $42.1M + 2027 2nd Rd Rookie Dual-Threat QB2 ($2.9M)
      olM: 76, // 2027 1st #1 RT Heir
      wrM: 35,
      teM: 20, // FA Blocking/Seam TE
      rbM: 12,
      edgeM: 52, // 2027 1st #2 (JAX) Alpha EDGE1
      idlM: 42, // Carter + NT
      lbM: 18,
      dbM: 25, // Mitchell + DeJean rookie surplus
    },
    scheme: 'SHANAHAN_12',
    useRead3: true,
    usesTwoQbHybrid3rdDown: true,
    plays: ['PA_UC_BOOT', 'PA_FLOOD', 'QUICK_SLANT', 'DAGGER', 'MESH', 'OUTSIDE_ZONE', 'DUO', 'PIN_PULL'],
    qb1Label: 'Jalen Hurts ($42.1M, Bridge Starter)',
    qb2Label: '2027 2nd-Rd Dual QB ($2.9M, 3rd-Down Chiral Apprentice)',
    qb1: { speed: 88, accel: 89, power: 86, finesse: 86, awareness: 85 },
    qb2: { speed: 90, accel: 91, power: 84, finesse: 84, awareness: 83 },
    ol: { speed: 81, accel: 87, power: 93, finesse: 92, awareness: 92 },
    olBlock: 93,
    wr1: { speed: 92, accel: 93, power: 70, finesse: 92, awareness: 91 },
    wr2: { speed: 88, accel: 89, power: 69, finesse: 85, awareness: 84 },
    sl: { speed: 88, accel: 88, power: 68, finesse: 85, awareness: 85 },
    te: { speed: 86, accel: 87, power: 86, finesse: 87, awareness: 87 },
    teBlock: 86,
    rb: { speed: 91, accel: 92, power: 85, finesse: 88, awareness: 87 },
    rbBlock: 73,
    defRatings: {
      EDGE: { speed: 90, accel: 91, power: 93, finesse: 93, awareness: 91 },
      IDL: { speed: 78, accel: 82, power: 94, finesse: 92, awareness: 91 },
      LB: { speed: 87, accel: 88, power: 85, finesse: 86, awareness: 89 },
      DB: { speed: 93, accel: 94, power: 76, finesse: 92, awareness: 91 },
    },
    keyMoves: [
      '2027 1st #1: RT Heir (93 OL); 1st #2 (JAX): Alpha EDGE1 (93 DL); 2nd: Rookie Dual-Threat QB2 groomed in 3rd-down Chiral',
      'Hurts starts 2027 with locked guarantees inside Shanahan-12 Read-3 while preserving 2028 exit optionality',
    ],
    backupCliffPpg: 1.2,
  },
  {
    timelineId: 'T4_POST_HURTS_2QB_RESET',
    timelineName: 'Timeline D · 2027 Trench -> 2028 Post-Hurts $18M 2-QB',
    shortLabel: 'T4 Post-Hurts',
    year: 2028,
    nflCapM: 345,
    cap: {
      offCapM: 193,
      defCapM: 152,
      offPct: 55.9,
      defPct: 44.1,
      qbM: 18, // $18M Fungible 2-QB Room (Yr2 2nd-rd QB1 + $11M Mobile QB2; Hurts post-June-1 trade)
      olM: 82, // Yr2 RT + Mailata + Dickerson + interior upgrade
      wrM: 58, // 2028 1st #1 (Hurts trade!) Alpha X-WR + DeVonta Smith!
      teM: 25, // Elite TE1
      rbM: 10, // 2028 2nd Rookie RB
      edgeM: 56, // Yr2 Alpha EDGE + Nolan Smith
      idlM: 52, // Extended Carter + 2028 1st #2 DT2!!
      lbM: 16,
      dbM: 28, // Yr5 Mitchell + DeJean
    },
    scheme: 'SHANAHAN_12',
    useRead3: true,
    usesTwoQbHybrid3rdDown: true,
    plays: ['FOUR_VERTS', 'DAGGER', 'PA_FLOOD', 'PA_UC_BOOT', 'QUICK_SLANT', 'MESH', 'PIN_PULL', 'OUTSIDE_ZONE'],
    qb1Label: 'Yr2 2nd-Rd Dual QB1 ($7M) + Mobile QB2 ($11M) = $18M Room',
    qb2Label: 'Fungible Mobile QB2 ($11M, 3rd-Down Chiral + Zero Dropoff)',
    qb1: { speed: 90, accel: 91, power: 85, finesse: 85, awareness: 84 },
    qb2: { speed: 89, accel: 90, power: 85, finesse: 84, awareness: 83 },
    ol: { speed: 81, accel: 87, power: 94, finesse: 93, awareness: 93 },
    olBlock: 94,
    wr1: { speed: 95, accel: 95, power: 76, finesse: 96, awareness: 95 }, // 2028 1st (from Hurts trade) Alpha X-WR!
    wr2: { speed: 92, accel: 93, power: 70, finesse: 93, awareness: 92 }, // DeVonta Smith!
    sl: { speed: 90, accel: 91, power: 68, finesse: 88, awareness: 87 },
    te: { speed: 88, accel: 89, power: 88, finesse: 89, awareness: 89 },
    teBlock: 89,
    rb: { speed: 92, accel: 93, power: 85, finesse: 88, awareness: 86 },
    rbBlock: 74,
    defRatings: {
      EDGE: { speed: 91, accel: 92, power: 94, finesse: 94, awareness: 92 }, // Yr2 Alpha EDGE + Nolan
      IDL: { speed: 79, accel: 83, power: 95, finesse: 94, awareness: 93 }, // Extended Carter + 2028 1st DT2!
      LB: { speed: 87, accel: 88, power: 85, finesse: 86, awareness: 89 },
      DB: { speed: 93, accel: 94, power: 77, finesse: 93, awareness: 92 }, // Yr5 Mitchell + DeJean
    },
    keyMoves: [
      'Post-June 1 Hurts mutual-waiver trade nets extra 2028 1st + clears $27M/yr active QB cap into $18M 2-QB room',
      '2x 2028 1sts fund Alpha X-WR (95 FIN, DPI Hunter w/ DeVonta) + DT2 next to extended Jalen Carter (95 IDL)',
      'Assembles ALL 4 RESEARCH EDGES AT ONCE: 94 OL + 95 Deep-DPI WRs + 3rd-Down 2-QB Hybrid + 94 Super-DL/92 DBs',
    ],
    backupCliffPpg: 0.6,
  },
];

// Reference defenses for Regular Season, Playoff Gauntlet, and Reference Offenses for Philly Defense Eval
const REF_BALANCED_DEF_RATINGS: Record<DefGroupKey, RatingsBlock> = {
  EDGE: { speed: 85, accel: 86, power: 85, finesse: 85, awareness: 85 },
  IDL: { speed: 75, accel: 79, power: 86, finesse: 85, awareness: 85 },
  LB: { speed: 86, accel: 87, power: 84, finesse: 84, awareness: 86 },
  DB: { speed: 90, accel: 91, power: 74, finesse: 87, awareness: 87 },
};

const REF_PLAYOFF_SUPERDL_RATINGS: Record<DefGroupKey, RatingsBlock> = {
  EDGE: { speed: 90, accel: 91, power: 93, finesse: 94, awareness: 91 },
  IDL: { speed: 78, accel: 82, power: 94, finesse: 92, awareness: 91 },
  LB: { speed: 88, accel: 89, power: 86, finesse: 87, awareness: 90 },
  DB: { speed: 91, accel: 92, power: 75, finesse: 89, awareness: 89 },
};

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

function applyDefRatings(agents: SimAgent[], ratings: Record<DefGroupKey, RatingsBlock>): SimAgent[] {
  return agents.map((a) => {
    const c: SimAgent = JSON.parse(JSON.stringify(a));
    if (c.side === 'DEF') c.ratings = { ...ratings[classifyDefUnit(c)] };
    return c;
  });
}

function mirrorOff(agents: SimAgent[]): SimAgent[] {
  const gapFlip: Record<string, string> = {
    A_LEFT: 'A_RIGHT',
    A_RIGHT: 'A_LEFT',
    B_LEFT: 'B_RIGHT',
    B_RIGHT: 'B_LEFT',
    C_LEFT: 'C_RIGHT',
    C_RIGHT: 'C_LEFT',
  };
  return agents.map((raw) => {
    const a: SimAgent = JSON.parse(JSON.stringify(raw));
    a.startX = +(-a.startX).toFixed(2);
    a.x = a.startX;
    a.assignment.waypoints = a.assignment.waypoints.map((w) => ({ x: +(-w.x).toFixed(2), y: w.y }));
    if (gapFlip[a.assignment.gapOrSet]) {
      a.assignment.gapOrSet = gapFlip[a.assignment.gapOrSet] as SimAgent['assignment']['gapOrSet'];
    }
    if (a.designedScrambleRead?.enabled) {
      a.designedScrambleRead.voidCorridorCenterX = +(-a.designedScrambleRead.voidCorridorCenterX).toFixed(2);
      a.designedScrambleRead.scrambleWaypoints = a.designedScrambleRead.scrambleWaypoints.map((w) => ({
        x: +(-w.x).toFixed(2),
        y: w.y,
      }));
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

function buildTeamOffense(
  spec: EaglesTeamSeasonSpec,
  playId: string,
  isChiral: boolean,
  def: SimAgent[],
  snapIdx: number
): { agents: SimAgent[]; qb2TookSnap: boolean } {
  let agents: SimAgent[];
  let qb2TookSnap = false;

  if (isChiral) {
    const cp = CHIRAL_2QB_PLAYBOOK.find((c) => c.id === playId) ?? CHIRAL_2QB_PLAYBOOK[0];
    agents = cp.buildOffense();
    const { side } = selectDirectionalSnapSide(def, snapIdx);
    qb2TookSnap = side === 'RIGHT';
    if (side === 'LEFT') agents = mirrorOff(agents);
  } else {
    const base = BASELINE_PHILOSOPHIES.find(
      (p) => p.id === (spec.scheme === 'CONV_11' ? 'CONV_11_SPREAD' : 'SHANAHAN_12_PA')
    )!;
    const prof: BaselineRosterProfile = {
      ...base,
      ol: spec.ol,
      qb: spec.qb1,
      wr1: spec.wr1,
      wr2: spec.wr2,
      sl: spec.sl,
      te: spec.te,
      rb: spec.rb,
    };
    const cid: CanonicalPlayId = playId === 'READ3_MESH_VOID' ? 'MESH' : (playId as CanonicalPlayId);
    agents = buildBaselinePlay(prof, cid);
    if (spec.useRead3 && (playId === 'MESH' || playId === 'READ3_MESH_VOID')) {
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
  }

  const mapped = agents.map((raw) => {
    const c: SimAgent = JSON.parse(JSON.stringify(raw));
    if (['LT', 'LG', 'C', 'RG', 'RT'].includes(c.pos)) {
      c.ratings = { ...spec.ol };
      c.blockRating = spec.olBlock;
    } else if (c.id === 'QB') {
      c.ratings = { ...spec.qb1 };
      c.blockRating = 48;
    } else if (c.id === 'RB' && isChiral && c.pos === 'QB') {
      c.ratings = { ...spec.qb2 };
      c.blockRating = 48;
    } else if (c.id === 'RB') {
      c.ratings = { ...spec.rb };
      c.blockRating = spec.rbBlock;
    } else if (c.id === 'WR1') {
      c.ratings = { ...spec.wr1 };
      c.blockRating = 58;
    } else if (c.id === 'WR2') {
      c.ratings = { ...spec.wr2 };
      c.blockRating = 58;
    } else if (c.pos === 'TE' || c.id === 'TE') {
      c.ratings = { ...spec.te };
      c.blockRating = spec.teBlock;
    } else if (c.id === 'SL') {
      c.ratings = { ...spec.sl };
      c.blockRating = 62;
    }
    if (c.optionPass?.enabled) c.optionPass.throwerRating = c.ratings.finesse;
    return c;
  });

  return { agents: mapped, qb2TookSnap };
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

function evalOffenseSuite(
  engine: All22KinematicEngine,
  spec: EaglesTeamSeasonSpec,
  defRatings: Record<DefGroupKey, RatingsBlock>,
  reps: number
) {
  const mat: number[][] = [];
  let sumEpa = 0;
  let snaps = 0;
  let dbs = 0;
  let sacks = 0;
  let press = 0;
  let dpiYds = 0;

  for (const playId of spec.plays) {
    const row: number[] = [];
    for (const frontId of EVAL_FRONTS) {
      let cell = 0;
      for (let r = 0; r < reps; r++) {
        const def = applyDefRatings(buildModern2027Defense(frontId), defRatings);
        const { agents: off } = buildTeamOffense(spec, playId, false, def, r);
        const out = engine.simulatePlayFast([...off, ...def], 0.70, {
          down: 1,
          distance: 10,
          yardLineToGoal: 75,
          enableDeepWrDpi: true,
        });
        cell += out.epa;
        sumEpa += out.epa;
        snaps++;
        if (out.sack || out.completed || out.intercepted || out.dpi || out.terminationReason === 'INCOMPLETE') {
          dbs++;
          if (out.sack) sacks++;
          if (out.pressured) press++;
          if (out.dpi) dpiYds += out.yards;
        }
      }
      row.push(cell / reps);
    }
    mat.push(row);
  }

  return {
    nashEpa: +solveNash(mat).toFixed(4),
    meanRawEpa: +(sumEpa / Math.max(1, snaps)).toFixed(4),
    sackPct: +((sacks / Math.max(1, dbs)) * 100).toFixed(1),
    pressPct: +((press / Math.max(1, dbs)) * 100).toFixed(1),
    dpiYdsPer100Db: +((dpiYds / Math.max(1, dbs)) * 100).toFixed(1),
  };
}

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

function updateMemory(m: LiveDriveMemory, family: FakeActionFamily | null, isFake: boolean): void {
  m.pitchPrime *= 0.65;
  m.exchPrime *= 0.65;
  m.pitchAntic *= 0.60;
  m.exchAntic *= 0.60;
  if (family === 'PERIMETER_PITCH_TOSS') {
    if (isFake) m.pitchPrime = Math.max(-1.0, m.pitchPrime - 0.85);
    else {
      m.pitchPrime = Math.min(1.0, m.pitchPrime + 0.78);
      m.pitchAntic = Math.min(1.0, m.pitchAntic + (m.lastFamily === family ? 0.55 : 0.25));
    }
  } else if (family === 'SPLIT_GUN_EXCHANGE') {
    if (isFake) m.exchPrime = Math.max(-1.0, m.exchPrime - 0.85);
    else {
      m.exchPrime = Math.min(1.0, m.exchPrime + 0.78);
      m.exchAntic = Math.min(1.0, m.exchAntic + (m.lastFamily === family ? 0.55 : 0.25));
    }
  }
  m.lastFamily = family;
}

function chooseDrivePlay(
  spec: EaglesTeamSeasonSpec,
  down: 1 | 2 | 3 | 4,
  dist: number,
  y2g: number,
  mem: LiveDriveMemory,
  rng: () => number
): { playId: string; isChiral: boolean; family: FakeActionFamily | null; isFake: boolean } {
  // Surgical H3 1-Roster Hybrid: deploy Chiral 2-QB Live-MDP ONLY on 3rd/4th & >=4!
  if (spec.usesTwoQbHybrid3rdDown && down >= 3 && dist >= 4) {
    if (mem.exchPrime >= 0.35) {
      return { playId: 'CHIRAL_PA_SEAM_FLOOD', isChiral: true, family: 'SPLIT_GUN_EXCHANGE', isFake: true };
    }
    if (mem.pitchPrime >= 0.35) {
      return { playId: 'CHIRAL_FAKE_SWEEP_READ3_SEAM', isChiral: true, family: 'PERIMETER_PITCH_TOSS', isFake: true };
    }
    return { playId: 'CHIRAL_READ3_MESH_VOID', isChiral: true, family: null, isFake: false };
  }

  if (spec.scheme === 'CONV_11') {
    const passProb = down >= 3 && dist >= 5 ? 0.90 : down >= 3 && dist <= 2 ? 0.35 : y2g <= 5 ? 0.45 : 0.55;
    if (rng() < passProb) {
      const pPool = y2g <= 12 ? ['QUICK_SLANT', 'MESH', 'PA_FLOOD'] : ['QUICK_SLANT', 'MESH', 'DAGGER', 'PA_FLOOD', 'FOUR_VERTS'];
      return { playId: pPool[Math.floor(rng() * pPool.length)], isChiral: false, family: null, isFake: false };
    }
    const rPool = ['INSIDE_ZONE', 'OUTSIDE_ZONE', 'DUO'];
    return { playId: rPool[Math.floor(rng() * rPool.length)], isChiral: false, family: null, isFake: false };
  }

  // Shanahan-12 (standard vs DPI-hunting deep mix when WR >= 94)
  const isDeepHunter = spec.wr1.finesse >= 94 && spec.wr1.awareness >= 94;
  const passProb = down >= 3 && dist >= 5 ? 0.88 : down >= 3 && dist <= 2 ? 0.32 : y2g <= 6 ? 0.42 : 0.52;
  if (rng() < passProb) {
    const pPool = isDeepHunter
      ? y2g <= 12
        ? ['READ3_MESH_VOID', 'QUICK_SLANT', 'PA_UC_BOOT']
        : ['FOUR_VERTS', 'DAGGER', 'PA_FLOOD', 'READ3_MESH_VOID', 'PA_UC_BOOT', 'QUICK_SLANT']
      : y2g <= 12
      ? ['READ3_MESH_VOID', 'QUICK_SLANT', 'PA_UC_BOOT']
      : ['READ3_MESH_VOID', 'PA_UC_BOOT', 'PA_FLOOD', 'QUICK_SLANT', 'DAGGER'];
    const playId = pPool[Math.floor(rng() * pPool.length)];
    const family: FakeActionFamily | null =
      playId === 'PA_UC_BOOT' || playId === 'PA_FLOOD' ? 'SPLIT_GUN_EXCHANGE' : null;
    return { playId, isChiral: false, family, isFake: false };
  }
  const rPool = ['DUO', 'PIN_PULL', 'OUTSIDE_ZONE'];
  const playId = rPool[Math.floor(rng() * rPool.length)];
  const family: FakeActionFamily | null =
    playId === 'PIN_PULL' || playId === 'OUTSIDE_ZONE' ? 'PERIMETER_PITCH_TOSS' : 'SPLIT_GUN_EXCHANGE';
  return { playId, isChiral: false, family, isFake: false };
}

function evalStatefulDrives(engine: All22KinematicEngine, spec: EaglesTeamSeasonSpec, drives = 100, seedOffset = 0) {
  const rng = createRng(77000 + seedOffset * 101);
  let totalPts = 0;
  let totalPlays = 0;
  let tds = 0;
  let fgs = 0;
  let punts = 0;
  let turnovers = 0;
  let tods = 0;
  let rzTrips = 0;
  let rzTds = 0;
  let thirdAtt = 0;
  let thirdConv = 0;
  let dpiCalls = 0;
  let qb1Hits = 0;
  let qb2Hits = 0;

  for (let d = 0; d < drives; d++) {
    let down: 1 | 2 | 3 | 4 = 1;
    let dist = 10;
    let y2g = 75;
    let reachedRz = false;
    const mem: LiveDriveMemory = { pitchPrime: 0, exchPrime: 0, pitchAntic: 0, exchAntic: 0, lastFamily: null };

    for (let snap = 0; snap < 20; snap++) {
      if (y2g <= 20) reachedRz = true;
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
            } else tods++;
          } else punts++;
          break;
        }
      }

      const call = chooseDrivePlay(spec, down, dist, y2g, mem, rng);
      let frontId: ModernDefFrontId;
      if (y2g <= 6) frontId = 'BASE_43_OVER_C1';
      else if (down >= 3 && dist >= 6) {
        const p: ModernDefFrontId[] = ['DIME_QUARTERS_MATCH', 'NICKEL_SIM_C2', 'DIME_MUG_C0'];
        frontId = p[Math.floor(rng() * p.length)];
      } else {
        const p: ModernDefFrontId[] = ['NICKEL_OVER_C3', 'NICKEL_UNDER_C1', 'NICKEL_SIM_C2', 'BASE_34_BEAR_C4'];
        frontId = p[Math.floor(rng() * p.length)];
      }

      const def = applyDefRatings(buildModern2027Defense(frontId), REF_BALANCED_DEF_RATINGS);
      const { agents: off, qb2TookSnap } = buildTeamOffense(spec, call.playId, call.isChiral, def, snap + d * 5);
      const out = engine.simulatePlayFast([...off, ...def], 0.70, {
        down,
        distance: dist,
        yardLineToGoal: y2g,
        defensiveMemory: spec.usesTwoQbHybrid3rdDown ? toMemoryCtx(mem) : undefined,
        offenseActionFamily: call.family ?? undefined,
        enableDeepWrDpi: true,
      });

      totalPlays++;
      if (out.dpi) dpiCalls++;

      const qbHit =
        out.sack ||
        out.scrambled ||
        out.exoticEvent === 'DESIGNED_SCRAMBLE_READ3' ||
        (call.isChiral && (call.playId.includes('KEEP') || call.playId.includes('SWEEP') || out.pressured));
      if (qbHit) {
        if (call.isChiral && qb2TookSnap) qb2Hits++;
        else qb1Hits++;
      }

      if (down === 3) {
        thirdAtt++;
        if (out.touchdown || out.dpi || out.yards >= dist) thirdConv++;
      }

      updateMemory(mem, call.family, call.isFake);

      if (out.intercepted || out.terminationReason === 'FUMBLE_LOST') {
        turnovers++;
        break;
      }
      if (out.touchdown || (!out.dpi && out.yards >= y2g)) {
        totalPts += 7;
        tds++;
        if (reachedRz) rzTds++;
        break;
      }

      // NFL Spot-Foul DPI = spot advancement + automatic 1st down!
      if (out.dpi) {
        const spotGain = Math.min(Math.max(1, y2g - 1), Math.max(1, out.yards));
        y2g = Math.max(1, y2g - spotGain);
        down = 1;
        dist = Math.min(10, y2g);
        continue;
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

  const scale17G = 187 / drives;
  return {
    drives,
    totalPlays,
    ptsPerDrive: +(totalPts / drives).toFixed(2),
    tdPct: +((tds / drives) * 100).toFixed(1),
    fgPct: +((fgs / drives) * 100).toFixed(1),
    puntPct: +((punts / drives) * 100).toFixed(1),
    turnoverPct: +((turnovers / drives) * 100).toFixed(1),
    todPct: +((tods / drives) * 100).toFixed(1),
    rzTdPct: +((rzTds / Math.max(1, rzTrips)) * 100).toFixed(1),
    thirdDownConvPct: +((thirdConv / Math.max(1, thirdAtt)) * 100).toFixed(1),
    dpiCallsPer100Drives: +((dpiCalls / drives) * 100).toFixed(1),
    qb1Hits17G: +(qb1Hits * scale17G).toFixed(1),
    qb2Hits17G: +(qb2Hits * scale17G).toFixed(1),
  };
}

function evalEaglesDefense(engine: All22KinematicEngine, defRatings: Record<DefGroupKey, RatingsBlock>, reps: number) {
  const baseShan = BASELINE_PHILOSOPHIES.find((p) => p.id === 'SHANAHAN_12_PA')!;
  const avgProf: BaselineRosterProfile = {
    ...baseShan,
    qb: { speed: 83, accel: 85, power: 82, finesse: 88, awareness: 88 },
    ol: { speed: 77, accel: 83, power: 87, finesse: 86, awareness: 86 },
    wr1: { speed: 91, accel: 91, power: 72, finesse: 89, awareness: 88 },
    wr2: { speed: 89, accel: 89, power: 70, finesse: 87, awareness: 86 },
    sl: { speed: 88, accel: 89, power: 69, finesse: 86, awareness: 86 },
    te: { speed: 85, accel: 86, power: 83, finesse: 85, awareness: 85 },
    rb: { speed: 90, accel: 91, power: 82, finesse: 86, awareness: 85 },
  };
  const playoffAlphaProf: BaselineRosterProfile = {
    ...avgProf,
    qb: { speed: 84, accel: 86, power: 82, finesse: 94, awareness: 94 },
    ol: { speed: 80, accel: 85, power: 91, finesse: 90, awareness: 90 },
    wr1: { speed: 95, accel: 95, power: 76, finesse: 96, awareness: 95 },
    wr2: { speed: 93, accel: 93, power: 73, finesse: 93, awareness: 92 },
  };
  const evalPlays: CanonicalPlayId[] = ['PA_UC_BOOT', 'DAGGER', 'FOUR_VERTS', 'QUICK_SLANT', 'MESH', 'PIN_PULL', 'OUTSIDE_ZONE'];

  const runVs = (prof: BaselineRosterProfile, olBlk: number) => {
    const mat: number[][] = [];
    let epaSum = 0;
    let snaps = 0;
    let dbs = 0;
    let sacks = 0;
    let press = 0;
    let dpiYds = 0;
    let runs = 0;
    let rushYds = 0;

    for (const playId of evalPlays) {
      const isRun = playId === 'PIN_PULL' || playId === 'OUTSIDE_ZONE';
      const row: number[] = [];
      for (const frontId of EVAL_FRONTS) {
        let cell = 0;
        for (let r = 0; r < reps; r++) {
          const off = buildBaselinePlay(prof, playId).map((a) => {
            const c: SimAgent = JSON.parse(JSON.stringify(a));
            if (['LT', 'LG', 'C', 'RG', 'RT'].includes(c.pos)) c.blockRating = olBlk;
            if (c.pos === 'TE') c.blockRating = 85;
            return c;
          });
          const def = applyDefRatings(buildModern2027Defense(frontId), defRatings);
          const out = engine.simulatePlayFast([...off, ...def], 0.70, {
            down: 1,
            distance: 10,
            yardLineToGoal: 75,
            enableDeepWrDpi: true,
          });
          cell += out.epa;
          epaSum += out.epa;
          snaps++;
          if (isRun) {
            runs++;
            rushYds += out.yards;
          } else if (out.sack || out.completed || out.intercepted || out.dpi || out.terminationReason === 'INCOMPLETE') {
            dbs++;
            if (out.sack) sacks++;
            if (out.pressured) press++;
            if (out.dpi) dpiYds += out.yards;
          }
        }
        row.push(cell / reps);
      }
      mat.push(row);
    }

    return {
      nashAllowed: +solveNash(mat).toFixed(4),
      meanAllowed: +(epaSum / Math.max(1, snaps)).toFixed(4),
      pressPct: +((press / Math.max(1, dbs)) * 100).toFixed(1),
      sackPct: +((sacks / Math.max(1, dbs)) * 100).toFixed(1),
      rushYpc: +(rushYds / Math.max(1, runs)).toFixed(2),
      dpiYdsPer100Db: +((dpiYds / Math.max(1, dbs)) * 100).toFixed(1),
    };
  };

  const vsAvg = runVs(avgProf, 86);
  const vsPlayoffAlpha = runVs(playoffAlphaProf, 90);
  return { vsAvg, vsPlayoffAlpha };
}

function clamp(lo: number, hi: number, v: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function gaussianNoise(rng: () => number, sd: number): number {
  const u = Math.max(1e-6, rng());
  const v = Math.max(1e-6, rng());
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v) * sd;
}

function runSingleYearMc(
  pfHealthy: number,
  paHealthy: number,
  playoffOffCliffPpg: number,
  playoffDefBoostPpg: number,
  qb1Hits17G: number,
  backupCliffPpg: number,
  rng: () => number
) {
  let wins = 0;
  let pfTot = 0;
  let paTot = 0;
  let qb1OutWeeks = 0;

  // Per-game injury probability calibrated to NFL QB exposure (~1.0-3.5% per game depending on hits taken)
  const missProbPerGame = clamp(0.03, 0.24, 0.03 + (qb1Hits17G / 17) * 0.018);

  for (let g = 0; g < 17; g++) {
    const qbOut = rng() < missProbPerGame;
    if (qbOut) qb1OutWeeks++;
    const pf = Math.max(6, pfHealthy - (qbOut ? backupCliffPpg : 0) + gaussianNoise(rng, 7.6));
    const oppMod = gaussianNoise(rng, 4.2);
    const pa = Math.max(6, paHealthy + oppMod + gaussianNoise(rng, 7.2));
    pfTot += pf;
    paTot += pa;
    if (pf > pa) wins++;
    else if (Math.abs(pf - pa) < 0.01 && rng() < 0.5) wins++;
  }

  const madePlayoffs = wins >= 10 || (wins === 9 && rng() < 0.42);
  let wonSb = false;
  if (madePlayoffs) {
    const rounds = wins >= 13 ? 3 : 4; // 1-seed bye vs Wild Card path
    let alive = true;
    const qbHealthyPo = rng() >= missProbPerGame * 1.15;
    for (let r = 0; r < rounds; r++) {
      // Playoff opponent has +6.0 PPG elite contender roster & Super-DL front (Playoff Cliff applies!)
      const myPf = pfHealthy - playoffOffCliffPpg - (qbHealthyPo ? 0 : backupCliffPpg) + gaussianNoise(rng, 6.8);
      const myPa = paHealthy + 6.0 - playoffDefBoostPpg + gaussianNoise(rng, 6.8);
      if (myPf <= myPa) {
        alive = false;
        break;
      }
    }
    wonSb = alive;
  }

  return {
    wins,
    madePlayoffs,
    wonSb,
    pfG: pfTot / 17,
    paG: paTot / 17,
    qb1HealthyG: 17 - qb1OutWeeks,
  };
}

function main(): void {
  const engine = new All22KinematicEngine();
  const REPS = 10;
  const DRIVES = 110;
  const SEASONS = 500;

  console.log('================================================================================');
  console.log('PHILADELPHIA EAGLES 2027-2028 BRANCHED GM × OC CAMPAIGN (FULL 20 Hz + SPOT-FOUL DPI)');
  console.log('================================================================================');

  const seasonReports: Array<any> = [];

  for (let idx = 0; idx < TEAM_SEASONS.length; idx++) {
    const ts = TEAM_SEASONS[idx];
    const regOff = evalOffenseSuite(engine, ts, REF_BALANCED_DEF_RATINGS, REPS);
    const playoffOff = evalOffenseSuite(engine, ts, REF_PLAYOFF_SUPERDL_RATINGS, REPS);
    const drives = evalStatefulDrives(engine, ts, DRIVES, idx + 1);
    const defEval = evalEaglesDefense(engine, ts.defRatings, REPS);

    // Calibrated NFL team scoring baselines around simulated metrics (prevents 16W ceiling saturation)
    const blendedDefEpa = defEval.vsAvg.meanAllowed * 0.65 + defEval.vsPlayoffAlpha.meanAllowed * 0.35;
    const pfHealthy = +clamp(16.0, 32.5, 22.8 + (regOff.nashEpa - 0.25) * 14.0 + (drives.ptsPerDrive - 3.30) * 2.6).toFixed(2);
    const paHealthy = +clamp(17.5, 29.0, 22.0 + (blendedDefEpa - 0.16) * 26.0 + (defEval.vsPlayoffAlpha.dpiYdsPer100Db - 24.0) * 0.025).toFixed(2);
    const playoffOffCliffPpg = +clamp(-0.5, 6.5, (regOff.nashEpa - playoffOff.nashEpa) * 15.0).toFixed(2);
    const playoffDefBoostPpg = +clamp(-2.5, 3.0, (0.24 - defEval.vsPlayoffAlpha.meanAllowed) * 12.0).toFixed(2);

    const rec = {
      timelineId: ts.timelineId,
      timelineName: ts.timelineName,
      shortLabel: ts.shortLabel,
      year: ts.year,
      nflCapM: ts.nflCapM,
      cap: ts.cap,
      scheme: ts.scheme,
      usesTwoQbHybrid3rdDown: ts.usesTwoQbHybrid3rdDown,
      qb1Label: ts.qb1Label,
      qb2Label: ts.qb2Label,
      keyMoves: ts.keyMoves,
      ratingsSummary: {
        qb1FinSpd: `${ts.qb1.finesse}/${ts.qb1.speed}`,
        olBlock: ts.olBlock,
        wr1FinAwr: `${ts.wr1.finesse}/${ts.wr1.awareness}`,
        teBlock: ts.teBlock,
        edgePwrFin: `${ts.defRatings.EDGE.power}/${ts.defRatings.EDGE.finesse}`,
        idlPwrFin: `${ts.defRatings.IDL.power}/${ts.defRatings.IDL.finesse}`,
        dbFinAwr: `${ts.defRatings.DB.finesse}/${ts.defRatings.DB.awareness}`,
      },
      offenseReg: regOff,
      offensePlayoffGauntlet: playoffOff,
      statefulDrives: drives,
      defenseEval: defEval,
      monteCarloParams: {
        pfHealthy,
        paHealthy,
        playoffOffCliffPpg,
        playoffDefBoostPpg,
        backupCliffPpg: ts.backupCliffPpg,
      },
    };
    seasonReports.push(rec);

    console.log(
      `${ts.timelineId.padEnd(25)} ${ts.year} | Cap=${ts.cap.offPct}/${ts.cap.defPct}% | RegNash=${regOff.nashEpa >= 0 ? '+' : ''}${regOff.nashEpa.toFixed(3)} PO=${playoffOff.nashEpa >= 0 ? '+' : ''}${playoffOff.nashEpa.toFixed(3)} | Drv=${drives.ptsPerDrive.toFixed(2)} (3rd=${drives.thirdDownConvPct}%) | Def=${defEval.vsAvg.meanAllowed >= 0 ? '+' : ''}${defEval.vsAvg.meanAllowed.toFixed(3)} | Sim=${pfHealthy} PF / ${paHealthy} PA`
    );
  }

  // Run 500 2-Year Branched Dynasty Campaigns
  const timelineOrder: EaglesTeamSeasonSpec['timelineId'][] = [
    'T1_STATUS_QUO_CONV11',
    'T2_TRENCH_HYBRID_SUPERDL',
    'T3_DEEP_WR_DPI_HUNTER',
    'T4_POST_HURTS_2QB_RESET',
  ];

  const dynastySummaries = timelineOrder.map((tid, tIdx) => {
    const y27 = seasonReports.find((r) => r.timelineId === tid && r.year === 2027)!;
    const y28 = seasonReports.find((r) => r.timelineId === tid && r.year === 2028)!;
    const rng = createRng(404000 + tIdx * 97);

    let w27Sum = 0;
    let po27 = 0;
    let sb27 = 0;
    let pf27 = 0;
    let pa27 = 0;
    let h27 = 0;

    let w28Sum = 0;
    let po28 = 0;
    let sb28 = 0;
    let pf28 = 0;
    let pa28 = 0;
    let h28 = 0;

    let atLeastOneSb = 0;
    let backToBackSb = 0;
    let bothPlayoffs = 0;

    for (let s = 0; s < SEASONS; s++) {
      const r27 = runSingleYearMc(
        y27.monteCarloParams.pfHealthy,
        y27.monteCarloParams.paHealthy,
        y27.monteCarloParams.playoffOffCliffPpg,
        y27.monteCarloParams.playoffDefBoostPpg,
        y27.statefulDrives.qb1Hits17G,
        y27.monteCarloParams.backupCliffPpg,
        rng
      );
      const r28 = runSingleYearMc(
        y28.monteCarloParams.pfHealthy,
        y28.monteCarloParams.paHealthy,
        y28.monteCarloParams.playoffOffCliffPpg,
        y28.monteCarloParams.playoffDefBoostPpg,
        y28.statefulDrives.qb1Hits17G,
        y28.monteCarloParams.backupCliffPpg,
        rng
      );

      w27Sum += r27.wins;
      if (r27.madePlayoffs) po27++;
      if (r27.wonSb) sb27++;
      pf27 += r27.pfG;
      pa27 += r27.paG;
      h27 += r27.qb1HealthyG;

      w28Sum += r28.wins;
      if (r28.madePlayoffs) po28++;
      if (r28.wonSb) sb28++;
      pf28 += r28.pfG;
      pa28 += r28.paG;
      h28 += r28.qb1HealthyG;

      if (r27.wonSb || r28.wonSb) atLeastOneSb++;
      if (r27.wonSb && r28.wonSb) backToBackSb++;
      if (r27.madePlayoffs && r28.madePlayoffs) bothPlayoffs++;
    }

    const avgW27 = +(w27Sum / SEASONS).toFixed(2);
    const avgW28 = +(w28Sum / SEASONS).toFixed(2);
    const out = {
      timelineId: tid,
      timelineName: y27.timelineName,
      shortLabel: y27.shortLabel,
      yr2027: {
        avgWins: avgW27,
        playoffPct: +((po27 / SEASONS) * 100).toFixed(1),
        sbPct: +((sb27 / SEASONS) * 100).toFixed(1),
        pfG: +(pf27 / SEASONS).toFixed(1),
        paG: +(pa27 / SEASONS).toFixed(1),
        diffG: +((pf27 - pa27) / SEASONS).toFixed(1),
        qb1HealthyG: +(h27 / SEASONS).toFixed(1),
        ptsPerDrive: y27.statefulDrives.ptsPerDrive,
        playoffNashEpa: y27.offensePlayoffGauntlet.nashEpa,
      },
      yr2028: {
        avgWins: avgW28,
        playoffPct: +((po28 / SEASONS) * 100).toFixed(1),
        sbPct: +((sb28 / SEASONS) * 100).toFixed(1),
        pfG: +(pf28 / SEASONS).toFixed(1),
        paG: +(pa28 / SEASONS).toFixed(1),
        diffG: +((pf28 - pa28) / SEASONS).toFixed(1),
        qb1HealthyG: +(h28 / SEASONS).toFixed(1),
        ptsPerDrive: y28.statefulDrives.ptsPerDrive,
        playoffNashEpa: y28.offensePlayoffGauntlet.nashEpa,
      },
      combined2Yr: {
        total2YrWins: +(avgW27 + avgW28).toFixed(2),
        atLeastOneSbPct: +((atLeastOneSb / SEASONS) * 100).toFixed(1),
        backToBackSbPct: +((backToBackSb / SEASONS) * 100).toFixed(1),
        bothPlayoffsPct: +((bothPlayoffs / SEASONS) * 100).toFixed(1),
        avgNetDiffG: +(((pf27 - pa27) + (pf28 - pa28)) / (2 * SEASONS)).toFixed(1),
      },
    };
    return out;
  });

  console.log('\n--- 500-CAMPAIGN 2-YEAR EAGLES DYNASTY SUMMARY (2027 + 2028) ---');
  for (const d of dynastySummaries) {
    console.log(
      `${d.shortLabel.padEnd(15)} | 2027: ${d.yr2027.avgWins}W (${d.yr2027.pfG}-${d.yr2027.paG}, SB ${d.yr2027.sbPct}%) | 2028: ${d.yr2028.avgWins}W (${d.yr2028.pfG}-${d.yr2028.paG}, SB ${d.yr2028.sbPct}%) | 2-Yr=${d.combined2Yr.total2YrWins}W | >=1 SB=${d.combined2Yr.atLeastOneSbPct}% | B2B=${d.combined2Yr.backToBackSbPct}%`
    );
  }

  const outPath = path.resolve(process.cwd(), 'src/data/eagles_2yr_campaign_report.json');
  fs.writeFileSync(
    outPath,
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        repsPerCell: REPS,
        drivesPerSeason: DRIVES,
        campaignsSimulated: SEASONS,
        startingContext2026To2027: {
          cap2026M: 301.2,
          cap2027ProjM: 325.0,
          cap2028ProjM: 345.0,
          priorMoves: [
            'A.J. Brown traded to NE (DeVonta Smith ascends to WR1; 2026-27 dead cap absorbed)',
            'Jordan Davis traded to JAX (Nov 2026) -> extra 2027 1st-round pick (2x 2027 1sts)',
            'Cam Jurgens traded to BAL (Nov 2026) -> Drew Kendall (C) & Tyler Steen (RG)',
            'Quinyon Mitchell + Cooper DeJean rookie-scale DB contracts enable elite DB coverage at ~$25M total DB cap',
            'Jalen Carter enters $35M+ APY extension window in 2027-2028 alongside Jalen Hurts $42.1M 2027 cap hit',
          ],
        },
        dynastySummaries,
        seasonReports,
      },
      null,
      2
    )
  );
  console.log(`\nWrote ${outPath}`);
}

main();
