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

interface DeadMoneyItem {
  player: string;
  amountM: number;
  reason: string;
}

interface CapLedger {
  activeOffCapM: number;
  activeDefCapM: number;
  stDepthM: number; // Special Teams + PS + IR + bottom-of-roster ($18.0M fixed)
  deadMoneyItems: DeadMoneyItem[];
  deadMoneyTotalM: number;
  totalCapChargedM: number;
  capSpaceM: number;
  offPctOfCap: number;
  defPctOfCap: number;
  rookieCoreBillM: number; // Sum of Carter + Mitchell + DeJean + Nolan Smith cap hits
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

type BranchId =
  | 'B1_KEEP_VETS_CAP_CRUNCH'
  | 'B2_PURGE_VETS_KEEP_HURTS_AND_DBS'
  | 'B3_PURGE_VETS_AND_TRADE_DEJEAN_MONEYBALL'
  | 'B4_HURTS_EXIT_DEAD_CAP_REALITY';

interface EaglesTeamSeasonSpec {
  branchId: BranchId;
  branchName: string;
  shortLabel: string;
  year: 2027 | 2028 | 2029;
  nflCapM: number;
  cap: CapLedger;
  vetsMovedOn: string[];
  rookieBillSummary: string;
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
  backupCliffPpg: number;
}

const EVAL_FRONTS: ModernDefFrontId[] = [
  'NICKEL_OVER_C3',
  'NICKEL_UNDER_C1',
  'NICKEL_SIM_C2',
  'BASE_34_BEAR_C4',
  'BASE_43_OVER_C1',
  'DIME_QUARTERS_MATCH',
];

function makeLedger(params: {
  nflCapM: number;
  qbM: number;
  olM: number;
  wrM: number;
  teM: number;
  rbM: number;
  edgeM: number;
  idlM: number;
  lbM: number;
  dbM: number;
  deadMoneyItems: DeadMoneyItem[];
  rookieCoreBillM: number;
}): CapLedger {
  const activeOffCapM = +(params.qbM + params.olM + params.wrM + params.teM + params.rbM).toFixed(2);
  const activeDefCapM = +(params.edgeM + params.idlM + params.lbM + params.dbM).toFixed(2);
  const stDepthM = 18.0;
  const deadMoneyTotalM = +params.deadMoneyItems.reduce((s, d) => s + d.amountM, 0).toFixed(2);
  const totalCapChargedM = +(activeOffCapM + activeDefCapM + stDepthM + deadMoneyTotalM).toFixed(2);
  const capSpaceM = +(params.nflCapM - totalCapChargedM).toFixed(2);
  if (capSpaceM < 0) {
    throw new Error(`CAP VIOLATION: charged $${totalCapChargedM}M > cap $${params.nflCapM}M`);
  }
  const activeTotal = activeOffCapM + activeDefCapM;
  return {
    activeOffCapM,
    activeDefCapM,
    stDepthM,
    deadMoneyItems: params.deadMoneyItems,
    deadMoneyTotalM,
    totalCapChargedM,
    capSpaceM,
    offPctOfCap: +((activeOffCapM / activeTotal) * 100).toFixed(1),
    defPctOfCap: +((activeDefCapM / activeTotal) * 100).toFixed(1),
    rookieCoreBillM: +params.rookieCoreBillM.toFixed(2),
    qbM: params.qbM,
    olM: params.olM,
    wrM: params.wrM,
    teM: params.teM,
    rbM: params.rbM,
    edgeM: params.edgeM,
    idlM: params.idlM,
    lbM: params.lbM,
    dbM: params.dbM,
  };
}

// ============================================================================
// REAL OVER-THE-CAP VERIFIED EAGLES LEDGER (2027 $325M -> 2028 $345M -> 2029 $368M)
// Verified Anchors:
//   - Jalen Hurts: $42.1M (2027), $47.5M (2028), $53.5M (2029) [If pJ1 traded '28: $32M dead '28 + $48M dead '29!]
//   - Jalen Carter (4yr/$152M): $9.50M (2027), $15.54M (2028), $22.26M (2029)
//   - Jordan Mailata: $18.3M (2027), $19.7M (2028), UFA/Ext $24.0M (2029)
//   - Landon Dickerson: $13.7M (2027), UFA 2028 (removed 2028 yr -> $11.0M void or $18M/$23M ext)
//   - DeVonta Smith: $14.8M (2027), $20.1M (2028), UFA/Ext $25.0M (2029)
//   - Saquon Barkley: $12.9M (2027), $17.3M (2028 -> pJ1 cut saves $11.0M, leaves $6.3M dead)
//   - Zack Baun: $11.9M (2027), Void/UFA 2028 ($9.5M void or $16.0M re-sign)
//   - Nolan Smith: $13.7M 5th-yr (2027), UFA 2028
//   - Quinyon Mitchell: $4.4M (2027), $12.0M Ext Yr1 or $19.5M 5th-yr (2028), $26.0M (2029)
//   - Cooper DeJean (2nd Rd -> NO 5th-yr option!): $2.9M (2027), UFA 2028 ($10.5M Yr1 -> $21.5M '29)
// ============================================================================
const TEAM_SEASONS: EaglesTeamSeasonSpec[] = [
  // ==========================================================================
  // BRANCH 1: KEEP VETERAN MAINSTAYS -> CAP CRUNCH & ROOKIE/DEPTH BLEED
  // ==========================================================================
  {
    branchId: 'B1_KEEP_VETS_CAP_CRUNCH',
    branchName: 'Branch 1 · Keep Vets -> Rookie & Depth Crunch',
    shortLabel: 'B1 Keep Vets',
    year: 2027,
    nflCapM: 325,
    cap: makeLedger({
      nflCapM: 325,
      qbM: 45.1, // Hurts $42.1 + Backup $3.0
      olM: 64.5, // Mailata $18.3 + Dickerson $13.7 + Lane $25.0 + Kendall/Steen $7.5
      wrM: 24.0, // DeVonta $14.8 + 1st WR2 $4.2 + depth $5.0
      teM: 12.5, // Goedert $10.5 + TE2 $2.0
      rbM: 14.7, // Saquon $12.9 + RB2 $1.8
      edgeM: 26.7, // Nolan $13.7 + EDGE2/3 $13.0
      idlM: 14.0, // Carter $9.5 + DT depth $4.5
      lbM: 16.4, // Baun $11.9 + LB2 $4.5
      dbM: 37.8, // Mitchell $4.4 + DeJean $2.9 + 1st DB $4.5 + S/CB depth $26.0
      deadMoneyItems: [
        { player: 'A.J. Brown (pJ1 Trade)', amountM: 24.0, reason: 'Prior NE trade dead cap' },
        { player: 'Davis / Jurgens / Voids', amountM: 18.0, reason: 'Trailing prorated dead cap' },
      ],
      rookieCoreBillM: 30.5, // Carter 9.5 + Nolan 13.7 + Mitchell 4.4 + DeJean 2.9
    }),
    vetsMovedOn: ['None (Keep Lane, Goedert, Saquon, Dickerson, Baun, Nolan)'],
    rookieBillSummary: 'Carter $9.5M + Nolan $13.7M + Mitchell $4.4M + DeJean $2.9M = $30.5M',
    scheme: 'CONV_11',
    useRead3: false,
    usesTwoQbHybrid3rdDown: false,
    plays: ['DAGGER', 'MESH', 'FOUR_VERTS', 'PA_FLOOD', 'QUICK_SLANT', 'INSIDE_ZONE', 'OUTSIDE_ZONE', 'DUO'],
    qb1Label: 'Jalen Hurts ($42.1M, Static Conv-11)',
    qb2Label: 'Pocket Backup ($3.0M)',
    qb1: { speed: 87, accel: 88, power: 86, finesse: 86, awareness: 85 },
    qb2: { speed: 74, accel: 76, power: 78, finesse: 76, awareness: 76 },
    ol: { speed: 77, accel: 82, power: 88, finesse: 87, awareness: 87 },
    olBlock: 87,
    wr1: { speed: 92, accel: 93, power: 70, finesse: 92, awareness: 91 },
    wr2: { speed: 91, accel: 91, power: 72, finesse: 89, awareness: 87 },
    sl: { speed: 89, accel: 90, power: 68, finesse: 86, awareness: 85 },
    te: { speed: 84, accel: 85, power: 82, finesse: 86, awareness: 86 },
    teBlock: 82,
    rb: { speed: 92, accel: 93, power: 86, finesse: 90, awareness: 88 },
    rbBlock: 73,
    defRatings: {
      EDGE: { speed: 86, accel: 87, power: 85, finesse: 85, awareness: 85 },
      IDL: { speed: 76, accel: 80, power: 91, finesse: 89, awareness: 89 },
      LB: { speed: 87, accel: 88, power: 84, finesse: 84, awareness: 86 },
      DB: { speed: 92, accel: 93, power: 76, finesse: 91, awareness: 90 },
    },
    keyMoves: [
      'Run it back in 2027: pay Lane ($25M), Saquon ($12.9M), Goedert ($10.5M), Nolan 5th-yr ($13.7M), Baun ($11.9M)',
      'Existing dead cap ($42M) leaves thin pass rush behind Jalen Carter and zero succession plan at RT',
    ],
    backupCliffPpg: 5.5,
  },
  {
    branchId: 'B1_KEEP_VETS_CAP_CRUNCH',
    branchName: 'Branch 1 · Keep Vets -> Rookie & Depth Crunch',
    shortLabel: 'B1 Keep Vets',
    year: 2028,
    nflCapM: 345,
    cap: makeLedger({
      nflCapM: 345,
      qbM: 51.0, // Hurts $47.5 + Backup $3.5
      olM: 51.2, // Mailata $19.7 + Re-signed Dickerson $18.0 + Kendall/Steen/Swing RT $13.5
      wrM: 31.1, // DeVonta $20.1 + Yr2 WR2 $5.0 + depth $6.0
      teM: 13.0, // Aging/Vet TE $11.0 + TE2 $2.0
      rbM: 19.1, // Saquon $17.3 + RB2 $1.8
      edgeM: 19.0, // Cheap EDGEs after Nolan walks
      idlM: 20.54, // Carter $15.54 + cheap DT2 $5.0
      lbM: 20.0, // Re-signed Baun $16.0 + LB2 $4.0
      dbM: 50.16, // Mitchell 5th-yr $19.5 + expensive Vet CB2/S replacements (DeJean walked!) $30.66
      deadMoneyItems: [
        { player: 'Lane Johnson (Retired)', amountM: 15.0, reason: 'Post-2027 retirement void acceleration' },
        { player: 'Nolan / DeJean / Legacy', amountM: 20.0, reason: 'UFA void accelerations + trailing dead' },
      ],
      rookieCoreBillM: 35.04, // Carter 15.54 + Mitchell 19.5 (DeJean & Nolan walked!)
    }),
    vetsMovedOn: ['Lane retires ($15M dead); DeJean & Nolan forced to walk in UFA'],
    rookieBillSummary: 'Carter $15.5M + Mitchell 5th-Yr $19.5M = $35.0M (DeJean & Nolan lost to cap!)',
    scheme: 'CONV_11',
    useRead3: false,
    usesTwoQbHybrid3rdDown: false,
    plays: ['DAGGER', 'MESH', 'FOUR_VERTS', 'PA_FLOOD', 'QUICK_SLANT', 'INSIDE_ZONE', 'OUTSIDE_ZONE', 'DUO'],
    qb1Label: 'Jalen Hurts ($47.5M, Static Conv-11)',
    qb2Label: 'Pocket Backup ($3.5M)',
    qb1: { speed: 85, accel: 86, power: 85, finesse: 86, awareness: 85 },
    qb2: { speed: 74, accel: 76, power: 78, finesse: 76, awareness: 76 },
    ol: { speed: 74, accel: 79, power: 83, finesse: 82, awareness: 83 }, // Post-Lane RT cliff!
    olBlock: 82,
    wr1: { speed: 92, accel: 92, power: 70, finesse: 92, awareness: 91 },
    wr2: { speed: 92, accel: 92, power: 72, finesse: 90, awareness: 89 },
    sl: { speed: 89, accel: 90, power: 68, finesse: 86, awareness: 85 },
    te: { speed: 83, accel: 84, power: 80, finesse: 84, awareness: 84 },
    teBlock: 80,
    rb: { speed: 89, accel: 90, power: 83, finesse: 86, awareness: 86 },
    rbBlock: 71,
    defRatings: {
      EDGE: { speed: 84, accel: 85, power: 83, finesse: 83, awareness: 83 }, // Lost Nolan
      IDL: { speed: 76, accel: 80, power: 91, finesse: 89, awareness: 88 },
      LB: { speed: 87, accel: 88, power: 84, finesse: 84, awareness: 86 }, // Baun
      DB: { speed: 89, accel: 90, power: 74, finesse: 86, awareness: 86 }, // Lost DeJean!
    },
    keyMoves: [
      'Re-signing Dickerson ($18M), Baun ($16M), and carrying Saquon ($17.3M) + Hurts ($47.5M) drains all cap room',
      'Cooper DeJean (UFA, no 5th-yr option) AND Nolan Smith walk for comp picks; Lane retires leaving 82 OL',
    ],
    backupCliffPpg: 5.5,
  },
  {
    branchId: 'B1_KEEP_VETS_CAP_CRUNCH',
    branchName: 'Branch 1 · Keep Vets -> Rookie & Depth Crunch',
    shortLabel: 'B1 Keep Vets',
    year: 2029,
    nflCapM: 368,
    cap: makeLedger({
      nflCapM: 368,
      qbM: 57.0, // Hurts $53.5 + Backup $3.5
      olM: 61.0, // Re-signed Mailata $24.0 + Dickerson $23.0 + Kendall/Steen/OT $14.0
      wrM: 35.0, // Re-signed DeVonta $25.0 + Yr3 WR2 $6.0 + depth $4.0
      teM: 9.0, // Vet/Bridge TE $9.0
      rbM: 15.2, // Vet RB / replacement $15.2
      edgeM: 18.0, // Bargain EDGEs
      idlM: 28.26, // Carter $22.26 + DT2 $6.0
      lbM: 22.0, // Baun $17.5 + LB2 $4.5
      dbM: 60.54, // Mitchell $26.0 + overpaid FA CB2/S replacements $34.54
      deadMoneyItems: [
        { player: 'Saquon Cut / Void', amountM: 9.0, reason: 'Post-2028 RB exit void' },
        { player: 'Lane Trailing / Voids', amountM: 23.0, reason: 'Restructure prorations' },
      ],
      rookieCoreBillM: 48.26, // Carter 22.26 + Mitchell 26.0
    }),
    vetsMovedOn: ['Saquon finally cut in 2029 ($9M dead); zero edge rush behind Carter'],
    rookieBillSummary: 'Carter $22.26M + Mitchell $26.0M = $48.26M (atop Hurts $53.5M + Mailata/Dickerson/DeVonta!)',
    scheme: 'CONV_11',
    useRead3: false,
    usesTwoQbHybrid3rdDown: false,
    plays: ['DAGGER', 'MESH', 'FOUR_VERTS', 'PA_FLOOD', 'QUICK_SLANT', 'INSIDE_ZONE', 'OUTSIDE_ZONE', 'DUO'],
    qb1Label: 'Jalen Hurts ($53.5M, Age 31 Static Pocket)',
    qb2Label: 'Pocket Backup ($3.5M)',
    qb1: { speed: 84, accel: 85, power: 84, finesse: 86, awareness: 85 },
    qb2: { speed: 74, accel: 76, power: 78, finesse: 76, awareness: 76 },
    ol: { speed: 74, accel: 79, power: 83, finesse: 82, awareness: 83 },
    olBlock: 82,
    wr1: { speed: 91, accel: 91, power: 70, finesse: 92, awareness: 91 },
    wr2: { speed: 91, accel: 91, power: 72, finesse: 89, awareness: 88 },
    sl: { speed: 88, accel: 89, power: 68, finesse: 85, awareness: 85 },
    te: { speed: 82, accel: 83, power: 79, finesse: 83, awareness: 83 },
    teBlock: 79,
    rb: { speed: 89, accel: 90, power: 81, finesse: 85, awareness: 85 },
    rbBlock: 70,
    defRatings: {
      EDGE: { speed: 83, accel: 84, power: 82, finesse: 82, awareness: 82 },
      IDL: { speed: 76, accel: 80, power: 91, finesse: 89, awareness: 88 },
      LB: { speed: 85, accel: 86, power: 83, finesse: 83, awareness: 85 },
      DB: { speed: 88, accel: 89, power: 74, finesse: 84, awareness: 84 },
    },
    keyMoves: [
      '2029 bill hits hard: Hurts ($53.5M) + Mailata ($24M) + Dickerson ($23M) + DeVonta ($25M) + Carter ($22.3M) + Mitchell ($26M) = $174M in 6 players',
      'Defense decays into 82 EDGE / 84 DB behind Carter; static Conv-11 offense continues stalling',
    ],
    backupCliffPpg: 5.5,
  },

  // ==========================================================================
  // BRANCH 2: PURGE VETS -> KEEP HURTS + EXTEND CARTER, MITCHELL & DEJEAN
  // ==========================================================================
  {
    branchId: 'B2_PURGE_VETS_KEEP_HURTS_AND_DBS',
    branchName: 'Branch 2 · Purge Vets -> Keep Hurts + Mitchell & DeJean',
    shortLabel: 'B2 Purge+DBs',
    year: 2027,
    nflCapM: 325,
    cap: makeLedger({
      nflCapM: 325,
      qbM: 47.1, // Hurts $42.1 + Fast Mobile QB2 $5.0
      olM: 44.5, // Mailata $18.3 + Dickerson $13.7 + Kendall/Steen $8.0 + 2027 1st #1 RT $4.5
      wrM: 22.3, // DeVonta $14.8 + bargain speed WR2/3 $7.5
      teM: 4.7, // 2027 2nd Inline/Seam TE $2.2 + TE2 $2.5
      rbM: 12.9, // Saquon Yr3 $12.9
      edgeM: 22.7, // 2027 1st #2 (JAX) Alpha EDGE1 $4.0 + Nolan 5th-yr $13.7 + EDGE3 $5.0
      idlM: 20.0, // Carter $9.5 + FA NT $10.5
      lbM: 15.4, // Baun $11.9 + LB2 $3.5
      dbM: 22.0, // Mitchell $4.4 + DeJean $2.9 + cheap S/CB depth $14.7
      deadMoneyItems: [
        { player: 'A.J. Brown (pJ1 Trade)', amountM: 24.0, reason: 'Prior NE trade dead cap' },
        { player: 'Davis / Jurgens / Voids', amountM: 18.0, reason: 'Trailing dead cap' },
        { player: 'Lane Johnson (pJ1 Ret)', amountM: 12.0, reason: 'Move on from Lane in 2027 (+ saves $13M net!)' },
        { player: 'Dallas Goedert (Cut/Void)', amountM: 8.0, reason: 'Move on -> 2027 2nd Rd TE Heir' },
      ],
      rookieCoreBillM: 30.5,
    }),
    vetsMovedOn: ['Lane Johnson (pJ1 retirement)', 'Dallas Goedert (replaced by 2027 2nd TE)'],
    rookieBillSummary: 'Carter $9.5M + Nolan $13.7M + Mitchell $4.4M + DeJean $2.9M = $30.5M ($33.4M cap rollover!)',
    scheme: 'SHANAHAN_12',
    useRead3: true,
    usesTwoQbHybrid3rdDown: true,
    plays: ['PA_UC_BOOT', 'PA_FLOOD', 'QUICK_SLANT', 'DAGGER', 'MESH', 'OUTSIDE_ZONE', 'DUO', 'PIN_PULL'],
    qb1Label: 'Jalen Hurts ($42.1M, Shan-12 Read-3)',
    qb2Label: 'Mobile QB2 ($5.0M, 3rd-Down Chiral Package)',
    qb1: { speed: 88, accel: 89, power: 86, finesse: 86, awareness: 85 },
    qb2: { speed: 89, accel: 90, power: 84, finesse: 83, awareness: 82 },
    ol: { speed: 81, accel: 87, power: 93, finesse: 92, awareness: 92 },
    olBlock: 93,
    wr1: { speed: 92, accel: 93, power: 70, finesse: 92, awareness: 91 },
    wr2: { speed: 88, accel: 89, power: 69, finesse: 85, awareness: 84 },
    sl: { speed: 88, accel: 88, power: 68, finesse: 85, awareness: 85 },
    te: { speed: 88, accel: 89, power: 88, finesse: 89, awareness: 89 },
    teBlock: 89,
    rb: { speed: 91, accel: 92, power: 85, finesse: 88, awareness: 87 },
    rbBlock: 73,
    defRatings: {
      EDGE: { speed: 90, accel: 91, power: 93, finesse: 93, awareness: 91 },
      IDL: { speed: 78, accel: 82, power: 94, finesse: 92, awareness: 91 },
      LB: { speed: 87, accel: 88, power: 85, finesse: 86, awareness: 89 },
      DB: { speed: 93, accel: 94, power: 76, finesse: 92, awareness: 91 },
    },
    keyMoves: [
      'Rip off the Band-Aid in 2027: move on from Lane + Goedert ($20M dead), bank $33.4M rollover, draft RT + Alpha EDGE + Inline TE',
      'Install Shanahan-12 Read-3 + 1-Roster 3rd-Down Chiral 2-QB Hybrid ($5M QB2)',
    ],
    backupCliffPpg: 1.4,
  },
  {
    branchId: 'B2_PURGE_VETS_KEEP_HURTS_AND_DBS',
    branchName: 'Branch 2 · Purge Vets -> Keep Hurts + Mitchell & DeJean',
    shortLabel: 'B2 Purge+DBs',
    year: 2028,
    nflCapM: 345,
    cap: makeLedger({
      nflCapM: 345,
      qbM: 52.5, // Hurts $47.5 + Mobile QB2 $5.0
      olM: 37.9, // Mailata $19.7 + 2028 1st LG (Dickerson walks!) $3.8 + Yr2 RT $5.4 + Kendall/Steen $9.0
      wrM: 28.1, // DeVonta $20.1 + cheap WR2/3 $8.0
      teM: 4.6, // Yr2 2nd-rd TE $2.8 + TE2 $1.8
      rbM: 3.8, // 2028 2nd RB $2.0 + RB2 $1.8
      edgeM: 20.3, // Yr2 Alpha EDGE1 $4.8 + Vet EDGE2/3 $15.5 (Nolan walks!)
      idlM: 27.04, // Carter $15.54 + Vet NT $11.5
      lbM: 8.5, // Cheap LB duo (Baun walks!) $8.5
      dbM: 36.0, // Extended Mitchell $12.0 + Extended DeJean $10.5 + S depth $13.5
      deadMoneyItems: [
        { player: 'Lane Johnson (Tr2 Void)', amountM: 15.0, reason: 'Yr2 retirement proration' },
        { player: 'Saquon Barkley (pJ1 Cut)', amountM: 6.3, reason: 'Cut saves $11.0M -> 2028 2nd RB' },
        { player: 'Dickerson + Baun + Voids', amountM: 28.5, reason: 'Let Dickerson ($11M) & Baun ($9.5M) walk -> pay DBs' },
      ],
      rookieCoreBillM: 38.04, // Carter 15.54 + Mitchell 12.0 + DeJean 10.5
    }),
    vetsMovedOn: ['Saquon (pJ1 cut)', 'Zack Baun (UFA)', 'Nolan Smith (UFA)', 'Landon Dickerson (UFA -> 1st Rd LG)'],
    rookieBillSummary: 'Carter $15.5M + Ext Mitchell $12.0M + Ext DeJean $10.5M = $38.0M ($49.8M dead cap absorbed!)',
    scheme: 'SHANAHAN_12',
    useRead3: true,
    usesTwoQbHybrid3rdDown: true,
    plays: ['PA_UC_BOOT', 'PA_FLOOD', 'QUICK_SLANT', 'DAGGER', 'MESH', 'OUTSIDE_ZONE', 'DUO', 'PIN_PULL'],
    qb1Label: 'Jalen Hurts ($47.5M, Shan-12 Read-3)',
    qb2Label: 'Mobile QB2 ($5.0M, 3rd-Down Chiral)',
    qb1: { speed: 87, accel: 88, power: 86, finesse: 86, awareness: 86 },
    qb2: { speed: 89, accel: 90, power: 85, finesse: 84, awareness: 83 },
    ol: { speed: 80, accel: 86, power: 92, finesse: 91, awareness: 91 }, // 2028 1st LG replaces Dickerson
    olBlock: 92,
    wr1: { speed: 92, accel: 93, power: 70, finesse: 92, awareness: 91 },
    wr2: { speed: 88, accel: 89, power: 69, finesse: 85, awareness: 84 },
    sl: { speed: 88, accel: 88, power: 68, finesse: 85, awareness: 85 },
    te: { speed: 89, accel: 89, power: 89, finesse: 90, awareness: 90 },
    teBlock: 90,
    rb: { speed: 92, accel: 93, power: 85, finesse: 88, awareness: 86 },
    rbBlock: 74,
    defRatings: {
      EDGE: { speed: 89, accel: 90, power: 92, finesse: 92, awareness: 90 },
      IDL: { speed: 78, accel: 82, power: 94, finesse: 92, awareness: 91 },
      LB: { speed: 84, accel: 85, power: 82, finesse: 82, awareness: 84 }, // Cheap post-Baun LBs
      DB: { speed: 93, accel: 94, power: 77, finesse: 93, awareness: 92 }, // Both All-Pro DBs extended!
    },
    keyMoves: [
      '4 veterans exit at once (Saquon pJ1 cut, Baun, Nolan, Dickerson UFA = $49.8M dead), replaced by 2028 1st LG + 2028 2nd RB',
      'Frees cap to backload-extend BOTH Quinyon Mitchell ($12M Yr1) AND Cooper DeJean ($10.5M Yr1) next to Carter',
    ],
    backupCliffPpg: 1.4,
  },
  {
    branchId: 'B2_PURGE_VETS_KEEP_HURTS_AND_DBS',
    branchName: 'Branch 2 · Purge Vets -> Keep Hurts + Mitchell & DeJean',
    shortLabel: 'B2 Purge+DBs',
    year: 2029,
    nflCapM: 368,
    cap: makeLedger({
      nflCapM: 368,
      qbM: 59.0, // Hurts $53.5 + QB2 $5.5
      olM: 45.6, // Re-signed Mailata $24.0 + Yr2 LG $4.6 + Yr3 RT $6.5 + Kendall/Steen $10.5
      wrM: 36.5, // Re-signed DeVonta $25.0 + Day-3 WR2/3 (cap-squeezed!) $11.5
      teM: 7.0, // Yr3 2nd-rd TE $3.5 + TE2 $3.5
      rbM: 7.2, // Yr2 RB $2.5 + Vet/RB2 $4.7
      edgeM: 22.3, // Yr3 Alpha EDGE1 $5.8 + 2029 1st/Vet EDGE2 $16.5
      idlM: 36.76, // Carter $22.26 + Vet NT/DT2 $14.5
      lbM: 11.0, // Cheap LB duo $11.0
      dbM: 67.0, // Mitchell $26.0 + DeJean $21.5 + S depth $19.5 (NO-FLY ZONE BILL!)
      deadMoneyItems: [
        { player: 'Trailing Restructure Voids', amountM: 22.0, reason: '2029 void carryovers' },
      ],
      rookieCoreBillM: 69.76, // Carter 22.26 + Mitchell 26.0 + DeJean 21.5 -> $69.8M IN 3 DEFENDERS!
    }),
    vetsMovedOn: ['WR2/WR3, LB, and DT depth squeezed to rookie minimums as 2029 extension bill peaks'],
    rookieBillSummary: 'Carter $22.3M + Mitchell $26.0M + DeJean $21.5M = $69.8M (+ Hurts $53.5M + Mailata $24M + DeVonta $25M!)',
    scheme: 'SHANAHAN_12',
    useRead3: true,
    usesTwoQbHybrid3rdDown: true,
    plays: ['PA_UC_BOOT', 'PA_FLOOD', 'QUICK_SLANT', 'DAGGER', 'MESH', 'OUTSIDE_ZONE', 'DUO', 'PIN_PULL'],
    qb1Label: 'Jalen Hurts ($53.5M, Yr3 Shan-12 Read-3)',
    qb2Label: 'Mobile QB2 ($5.5M, 3rd-Down Chiral)',
    qb1: { speed: 86, accel: 87, power: 85, finesse: 86, awareness: 86 },
    qb2: { speed: 89, accel: 90, power: 85, finesse: 84, awareness: 83 },
    ol: { speed: 80, accel: 86, power: 92, finesse: 91, awareness: 91 },
    olBlock: 92,
    wr1: { speed: 91, accel: 91, power: 70, finesse: 92, awareness: 91 }, // Re-signed DeVonta
    wr2: { speed: 87, accel: 88, power: 68, finesse: 84, awareness: 84 }, // Squeezed WR2
    sl: { speed: 87, accel: 88, power: 67, finesse: 84, awareness: 84 },
    te: { speed: 89, accel: 89, power: 89, finesse: 90, awareness: 90 },
    teBlock: 90,
    rb: { speed: 92, accel: 93, power: 85, finesse: 88, awareness: 86 },
    rbBlock: 74,
    defRatings: {
      EDGE: { speed: 89, accel: 90, power: 91, finesse: 91, awareness: 90 },
      IDL: { speed: 78, accel: 82, power: 93, finesse: 91, awareness: 90 },
      LB: { speed: 84, accel: 85, power: 82, finesse: 82, awareness: 83 },
      DB: { speed: 93, accel: 94, power: 77, finesse: 93, awareness: 92 }, // Elite No-Fly Trio intact
    },
    keyMoves: [
      'The 2029 Reality: Carter ($22.3M) + Mitchell ($26M) + DeJean ($21.5M) + Hurts ($53.5M) consume $123.3M for 4 players',
      'Survives strictly because 2027-28 veteran purge cleared dead weight early, leaving $35.6M cushion despite $70M D-core bill',
    ],
    backupCliffPpg: 1.4,
  },

  // ==========================================================================
  // BRANCH 3: PURGE VETS + TRADE DEJEAN (2028) -> KEEP DICKERSON + ALPHA WR + DT2
  // ==========================================================================
  {
    branchId: 'B3_PURGE_VETS_AND_TRADE_DEJEAN_MONEYBALL',
    branchName: 'Branch 3 · Purge Vets + Trade DeJean -> OL + Alpha WR + Super-DL',
    shortLabel: 'B3 Trade DeJean',
    year: 2027,
    nflCapM: 325,
    cap: makeLedger({
      nflCapM: 325,
      qbM: 47.1,
      olM: 44.5,
      wrM: 22.3,
      teM: 4.7,
      rbM: 12.9,
      edgeM: 22.7,
      idlM: 20.0,
      lbM: 15.4,
      dbM: 22.0,
      deadMoneyItems: [
        { player: 'A.J. Brown (pJ1 Trade)', amountM: 24.0, reason: 'Prior NE trade dead cap' },
        { player: 'Davis / Jurgens / Voids', amountM: 18.0, reason: 'Trailing dead cap' },
        { player: 'Lane Johnson (pJ1 Ret)', amountM: 12.0, reason: 'Move on from Lane in 2027' },
        { player: 'Dallas Goedert (Cut/Void)', amountM: 8.0, reason: 'Replaced by 2027 2nd Rd TE' },
      ],
      rookieCoreBillM: 30.5,
    }),
    vetsMovedOn: ['Lane Johnson (pJ1)', 'Dallas Goedert (replaced by 2nd Rd TE)'],
    rookieBillSummary: 'Carter $9.5M + Nolan $13.7M + Mitchell $4.4M + DeJean $2.9M = $30.5M (Identical 2027 launchpad!)',
    scheme: 'SHANAHAN_12',
    useRead3: true,
    usesTwoQbHybrid3rdDown: true,
    plays: ['PA_UC_BOOT', 'PA_FLOOD', 'QUICK_SLANT', 'DAGGER', 'MESH', 'OUTSIDE_ZONE', 'DUO', 'PIN_PULL'],
    qb1Label: 'Jalen Hurts ($42.1M, Shan-12 Read-3)',
    qb2Label: 'Mobile QB2 ($5.0M, 3rd-Down Chiral Package)',
    qb1: { speed: 88, accel: 89, power: 86, finesse: 86, awareness: 85 },
    qb2: { speed: 89, accel: 90, power: 84, finesse: 83, awareness: 82 },
    ol: { speed: 81, accel: 87, power: 93, finesse: 92, awareness: 92 },
    olBlock: 93,
    wr1: { speed: 92, accel: 93, power: 70, finesse: 92, awareness: 91 },
    wr2: { speed: 88, accel: 89, power: 69, finesse: 85, awareness: 84 },
    sl: { speed: 88, accel: 88, power: 68, finesse: 85, awareness: 85 },
    te: { speed: 88, accel: 89, power: 88, finesse: 89, awareness: 89 },
    teBlock: 89,
    rb: { speed: 91, accel: 92, power: 85, finesse: 88, awareness: 87 },
    rbBlock: 73,
    defRatings: {
      EDGE: { speed: 90, accel: 91, power: 93, finesse: 93, awareness: 91 },
      IDL: { speed: 78, accel: 82, power: 94, finesse: 92, awareness: 91 },
      LB: { speed: 87, accel: 88, power: 85, finesse: 86, awareness: 89 },
      DB: { speed: 93, accel: 94, power: 76, finesse: 92, awareness: 91 },
    },
    keyMoves: [
      'Identical 2027 Window as B2: ride Mitchell ($4.4M) + DeJean ($2.9M) final cheap year together while prepping 2028 fork',
    ],
    backupCliffPpg: 1.4,
  },
  {
    branchId: 'B3_PURGE_VETS_AND_TRADE_DEJEAN_MONEYBALL',
    branchName: 'Branch 3 · Purge Vets + Trade DeJean -> OL + Alpha WR + Super-DL',
    shortLabel: 'B3 Trade DeJean',
    year: 2028,
    nflCapM: 345,
    cap: makeLedger({
      nflCapM: 345,
      qbM: 52.5, // Hurts $47.5 + Mobile QB2 $5.0
      olM: 52.1, // Mailata $19.7 + RE-SIGNED DICKERSON $18.0 + Yr2 RT $5.4 + Kendall/Steen $9.0
      wrM: 27.8, // DeVonta $20.1 + 2028 1st #1 ALPHA X-WR $4.2 + WR3 $3.5
      teM: 5.4, // Yr2 TE $2.8 + TE2 $2.6
      rbM: 4.0, // 2028 2nd RB $2.0 + RB2 $2.0
      edgeM: 21.3, // Yr2 Alpha EDGE1 $4.8 + EDGE2/3 (Nolan walks) $16.5
      idlM: 27.94, // Carter $15.54 + 2028 1st #2 (DeJean Trade!) DT2 $3.9 + NT $8.5
      lbM: 8.5, // Cheap LBs (Baun walks)
      dbM: 36.8, // Mitchell Ext Yr1 $12.0 + Day-2/Vet DBs (no DeJean $23M AAV!) $24.8
      deadMoneyItems: [
        { player: 'Lane Johnson (Tr2 Void)', amountM: 15.0, reason: 'Yr2 retirement proration' },
        { player: 'Saquon (pJ1 Cut)', amountM: 6.3, reason: 'Replaced by 2028 2nd RB' },
        { player: 'Baun + DeJean Trade + Voids', amountM: 20.5, reason: 'DeJean tag/trade voids + Baun $9.5M + legacy' },
      ],
      rookieCoreBillM: 27.54, // Carter 15.54 + Mitchell 12.0 (DeJean traded for 1st Rd pick + cap relief!)
    }),
    vetsMovedOn: ['Saquon (pJ1)', 'Baun & Nolan (UFA)', 'Trade Cooper DeJean (for 2028 1st -> avoid paying 2 top DBs)'],
    rookieBillSummary: 'Carter $15.5M + Mitchell $12.0M = $27.5M (DeJean traded at peak value for Alpha DT2 pick + OL/WR cap!)',
    scheme: 'SHANAHAN_12',
    useRead3: true,
    usesTwoQbHybrid3rdDown: true,
    plays: ['FOUR_VERTS', 'DAGGER', 'PA_FLOOD', 'PA_UC_BOOT', 'QUICK_SLANT', 'MESH', 'PIN_PULL', 'OUTSIDE_ZONE'],
    qb1Label: 'Jalen Hurts ($47.5M, Shan-12 + Deep DPI Shots)',
    qb2Label: 'Mobile QB2 ($5.0M, 3rd-Down Chiral)',
    qb1: { speed: 87, accel: 88, power: 86, finesse: 86, awareness: 86 },
    qb2: { speed: 89, accel: 90, power: 85, finesse: 84, awareness: 83 },
    ol: { speed: 81, accel: 87, power: 94, finesse: 93, awareness: 93 }, // Mailata + Dickerson + Yr2 RT = 94 OL!
    olBlock: 94,
    wr1: { speed: 95, accel: 95, power: 76, finesse: 96, awareness: 95 }, // 2028 1st Alpha X-WR!
    wr2: { speed: 92, accel: 93, power: 70, finesse: 93, awareness: 92 }, // DeVonta as WR2!
    sl: { speed: 90, accel: 91, power: 68, finesse: 88, awareness: 87 },
    te: { speed: 89, accel: 89, power: 89, finesse: 90, awareness: 90 },
    teBlock: 90,
    rb: { speed: 92, accel: 93, power: 85, finesse: 88, awareness: 86 },
    rbBlock: 74,
    defRatings: {
      EDGE: { speed: 89, accel: 90, power: 92, finesse: 92, awareness: 90 },
      IDL: { speed: 79, accel: 83, power: 95, finesse: 94, awareness: 93 }, // Carter + 2028 1st DT2!
      LB: { speed: 84, accel: 85, power: 82, finesse: 82, awareness: 84 },
      DB: { speed: 91, accel: 92, power: 75, finesse: 89, awareness: 89 }, // Mitchell + Day-2 slot (no DeJean)
    },
    keyMoves: [
      'Pure Simulator Moneyball: tag-and-trade Cooper DeJean for a 2028 1st -> turns 1 DB contract into DT2 + Dickerson + Alpha X-WR!',
      'Keeps Hurts ($47.5M) behind 94 OL throwing H6 Spot-Foul DPI bombs to 95 Alpha WR1 + DeVonta',
    ],
    backupCliffPpg: 1.4,
  },
  {
    branchId: 'B3_PURGE_VETS_AND_TRADE_DEJEAN_MONEYBALL',
    branchName: 'Branch 3 · Purge Vets + Trade DeJean -> OL + Alpha WR + Super-DL',
    shortLabel: 'B3 Trade DeJean',
    year: 2029,
    nflCapM: 368,
    cap: makeLedger({
      nflCapM: 368,
      qbM: 59.0, // Hurts $53.5 + QB2 $5.5
      olM: 64.0, // Mailata $24.0 + Dickerson $23.0 + Yr3 RT $6.5 + Kendall/Steen $10.5
      wrM: 33.6, // DeVonta $25.0 + Yr2 Alpha X-WR $5.1 + WR3 $3.5
      teM: 5.0, // Yr3 TE + TE2 $5.0
      rbM: 3.8, // Yr2 RB + depth $3.8
      edgeM: 26.3, // Yr3 Alpha EDGE1 $5.8 + EDGE2/3 $20.5
      idlM: 38.06, // Carter $22.26 + Yr2 DT2 $4.8 + NT $11.0
      lbM: 13.0, // LBs $13.0
      dbM: 48.8, // Mitchell $26.0 + Day-2/Vet DBs $22.8
      deadMoneyItems: [
        { player: 'Trailing Restructure Voids', amountM: 20.0, reason: 'Cleanest 2029 dead ledger!' },
      ],
      rookieCoreBillM: 48.26, // Carter 22.26 + Mitchell 26.0 (Zero $21.5M DeJean squeeze -> $38.4M cap space!)
    }),
    vetsMovedOn: ['Single All-Pro DB model (Mitchell kept, DeJean traded) keeps 2029 OL (94) & DL (94/95) intact'],
    rookieBillSummary: 'Carter $22.26M + Mitchell $26.0M = $48.26M ($38.4M remaining 2029 space + Yr2 Alpha X-WR at $5.1M!)',
    scheme: 'SHANAHAN_12',
    useRead3: true,
    usesTwoQbHybrid3rdDown: true,
    plays: ['FOUR_VERTS', 'DAGGER', 'PA_FLOOD', 'PA_UC_BOOT', 'QUICK_SLANT', 'MESH', 'PIN_PULL', 'OUTSIDE_ZONE'],
    qb1Label: 'Jalen Hurts ($53.5M, Yr3 94 OL + 95 WRs)',
    qb2Label: 'Mobile QB2 ($5.5M, 3rd-Down Chiral)',
    qb1: { speed: 86, accel: 87, power: 85, finesse: 86, awareness: 86 },
    qb2: { speed: 89, accel: 90, power: 85, finesse: 84, awareness: 83 },
    ol: { speed: 81, accel: 87, power: 94, finesse: 93, awareness: 93 },
    olBlock: 94,
    wr1: { speed: 95, accel: 95, power: 76, finesse: 96, awareness: 95 },
    wr2: { speed: 91, accel: 92, power: 70, finesse: 93, awareness: 92 },
    sl: { speed: 90, accel: 91, power: 68, finesse: 88, awareness: 87 },
    te: { speed: 89, accel: 89, power: 89, finesse: 90, awareness: 90 },
    teBlock: 90,
    rb: { speed: 92, accel: 93, power: 85, finesse: 88, awareness: 86 },
    rbBlock: 74,
    defRatings: {
      EDGE: { speed: 90, accel: 91, power: 93, finesse: 93, awareness: 91 },
      IDL: { speed: 79, accel: 83, power: 95, finesse: 94, awareness: 93 },
      LB: { speed: 85, accel: 86, power: 83, finesse: 83, awareness: 85 },
      DB: { speed: 91, accel: 92, power: 76, finesse: 89, awareness: 89 },
    },
    keyMoves: [
      'Because DeJean was converted to picks, Philly keeps BOTH 94 OL (Mailata+Dickerson+RT) AND 94/95 Super-DL AND 95 Alpha WRs in 2029!',
    ],
    backupCliffPpg: 1.4,
  },

  // ==========================================================================
  // BRANCH 4: POST-HURTS RESET EATING THE REAL $32M ('28) + $48M ('29) DEAD-CAP BOMB
  // ==========================================================================
  {
    branchId: 'B4_HURTS_EXIT_DEAD_CAP_REALITY',
    branchName: 'Branch 4 · Post-Hurts Reset ($32M+$48M Dead Cap Reality)',
    shortLabel: 'B4 Hurts Dead$',
    year: 2027,
    nflCapM: 325,
    cap: makeLedger({
      nflCapM: 325,
      qbM: 45.0, // Hurts $42.1 + 2027 2nd-Rd Dual-Threat QB2 $2.9
      olM: 44.5, // Mailata + Dickerson + Kendall/Steen + 1st #1 RT
      wrM: 22.3,
      teM: 6.5, // FA Inline TE + TE2
      rbM: 12.9, // Saquon Yr3
      edgeM: 22.7, // 1st #2 (JAX) Alpha EDGE1 + Nolan 5th-yr
      idlM: 20.0, // Carter + NT
      lbM: 15.4,
      dbM: 22.0,
      deadMoneyItems: [
        { player: 'A.J. Brown (pJ1 Trade)', amountM: 24.0, reason: 'Prior NE trade dead cap' },
        { player: 'Davis / Jurgens / Voids', amountM: 18.0, reason: 'Trailing dead cap' },
        { player: 'Lane Johnson (pJ1 Ret)', amountM: 12.0, reason: 'Post-June 1 retirement' },
        { player: 'Goedert Exit Void', amountM: 8.0, reason: 'Veteran TE transition' },
      ],
      rookieCoreBillM: 30.5,
    }),
    vetsMovedOn: ['Lane Johnson (pJ1)', 'Dallas Goedert'],
    rookieBillSummary: 'Carter $9.5M + Nolan $13.7M + Mitchell $4.4M + DeJean $2.9M + 2nd-Rd QB2 ($2.9M groomed for 2028!)',
    scheme: 'SHANAHAN_12',
    useRead3: true,
    usesTwoQbHybrid3rdDown: true,
    plays: ['PA_UC_BOOT', 'PA_FLOOD', 'QUICK_SLANT', 'DAGGER', 'MESH', 'OUTSIDE_ZONE', 'DUO', 'PIN_PULL'],
    qb1Label: 'Jalen Hurts ($42.1M, 2027 Bridge Starter)',
    qb2Label: '2027 2nd-Rd Dual QB2 ($2.9M, 3rd-Down Chiral)',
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
      'Same 2027 purge as B2/B3, EXCEPT 2027 2nd round drafts Dual-Threat QB2 (grooms behind Hurts all 2027)',
    ],
    backupCliffPpg: 1.2,
  },
  {
    branchId: 'B4_HURTS_EXIT_DEAD_CAP_REALITY',
    branchName: 'Branch 4 · Post-Hurts Reset ($32M+$48M Dead Cap Reality)',
    shortLabel: 'B4 Hurts Dead$',
    year: 2028,
    nflCapM: 345,
    cap: makeLedger({
      nflCapM: 345,
      qbM: 12.0, // Yr2 2nd-rd QB1 $3.5 + Mobile QB2 $8.5
      olM: 40.1, // Mailata $19.7 + 2nd/FA LG $6.0 + Yr2 RT $5.4 + Kendall/Steen $9.0
      wrM: 24.3, // DeVonta $20.1 + 2028 1st #1 (Hurts trade!) Alpha X-WR $4.2
      teM: 3.5, // Cheap blocking/seam TE
      rbM: 2.0, // Rookie RB
      edgeM: 18.3, // Yr2 Alpha EDGE1 $4.8 + EDGE2/3 $13.5
      idlM: 26.44, // Carter $15.54 + 2028 1st #2 DT2 $3.9 + NT $7.0
      lbM: 8.5, // Cheap LBs
      dbM: 38.6, // Mitchell 5th-Yr/Ext $12.0 + Day-2/Vet DBs (DeJean forced to walk!) $26.6
      deadMoneyItems: [
        { player: 'Jalen Hurts (pJ1 Trade Yr1)', amountM: 32.0, reason: 'REAL OverTheCap Hurts Year-1 acceleration!' },
        { player: 'Lane Johnson (Tr2 Void)', amountM: 15.0, reason: 'Yr2 retirement proration' },
        { player: 'Saquon Barkley (pJ1 Cut)', amountM: 6.3, reason: 'Post-June 1 release' },
        { player: 'Dickerson + Baun + DeJean + Voids', amountM: 18.5, reason: 'ALL veteran UFAs must walk to eat Hurts dead cap' },
      ],
      rookieCoreBillM: 27.54, // Carter 15.54 + Mitchell 12.0 (DeJean & Dickerson sacrificed!)
    }),
    vetsMovedOn: ['Jalen Hurts (pJ1 trade -> $32M dead)', 'Saquon, Baun, Nolan, Dickerson, AND DeJean all exit!'],
    rookieBillSummary: '$71.8M Total Dead Money! Hurts pJ1 frees $15.5M in 2028 ($47.5M->$32M dead) at cost of DeJean + Dickerson',
    scheme: 'SHANAHAN_12',
    useRead3: true,
    usesTwoQbHybrid3rdDown: true,
    plays: ['FOUR_VERTS', 'DAGGER', 'PA_FLOOD', 'PA_UC_BOOT', 'QUICK_SLANT', 'MESH', 'PIN_PULL', 'OUTSIDE_ZONE'],
    qb1Label: 'Yr2 2nd-Rd Dual QB1 ($3.5M) + $8.5M QB2 = $12M Room',
    qb2Label: 'Mobile QB2 ($8.5M, 3rd-Down Chiral + Zero Dropoff)',
    qb1: { speed: 90, accel: 91, power: 85, finesse: 85, awareness: 84 },
    qb2: { speed: 89, accel: 90, power: 85, finesse: 84, awareness: 83 },
    ol: { speed: 79, accel: 85, power: 91, finesse: 90, awareness: 90 }, // Good 90-91 OL (lost Dickerson)
    olBlock: 91,
    wr1: { speed: 95, accel: 95, power: 76, finesse: 96, awareness: 95 }, // Hurts-trade 1st Alpha X-WR!
    wr2: { speed: 92, accel: 93, power: 70, finesse: 93, awareness: 92 }, // DeVonta
    sl: { speed: 90, accel: 91, power: 68, finesse: 88, awareness: 87 },
    te: { speed: 86, accel: 87, power: 86, finesse: 87, awareness: 87 },
    teBlock: 86,
    rb: { speed: 92, accel: 93, power: 84, finesse: 87, awareness: 85 },
    rbBlock: 73,
    defRatings: {
      EDGE: { speed: 89, accel: 90, power: 92, finesse: 92, awareness: 90 },
      IDL: { speed: 79, accel: 83, power: 95, finesse: 94, awareness: 93 }, // Carter + '28 1st DT2
      LB: { speed: 84, accel: 85, power: 82, finesse: 82, awareness: 84 },
      DB: { speed: 91, accel: 92, power: 75, finesse: 89, awareness: 89 }, // Mitchell + cheap replacements
    },
    keyMoves: [
      'Post-June 1 Hurts trade creates $71.8M dead cap ($32M Hurts alone), forcing Dickerson & DeJean to walk alongside Saquon/Baun',
      'Yet 2028 1sts (incl. Hurts return) fund Alpha X-WR + DT2 next to Carter behind $12M 2-QB room',
    ],
    backupCliffPpg: 0.6,
  },
  {
    branchId: 'B4_HURTS_EXIT_DEAD_CAP_REALITY',
    branchName: 'Branch 4 · Post-Hurts Reset ($32M+$48M Dead Cap Reality)',
    shortLabel: 'B4 Hurts Dead$',
    year: 2029,
    nflCapM: 368,
    cap: makeLedger({
      nflCapM: 368,
      qbM: 14.2, // Yr3 2nd-rd QB1 $4.2 + Mobile QB2 $10.0
      olM: 48.5, // Re-signed Mailata $24.0 + Yr2 LG $7.5 + Yr3 RT $6.5 + Kendall/Steen $10.5
      wrM: 33.6, // Re-signed DeVonta $25.0 + Yr2 Alpha X-WR $5.1 + WR3 $3.5
      teM: 7.5, // TE + TE2 $7.5
      rbM: 5.3, // RB $5.3
      edgeM: 24.3, // Yr3 Alpha EDGE1 $5.8 + EDGE2/3 $18.5
      idlM: 38.06, // Carter $22.26 + Yr2 DT2 $4.8 + NT $11.0
      lbM: 12.0, // Cheap LBs $12.0
      dbM: 44.1, // Mitchell $26.0 + Day-2/Vet DBs $18.1
      deadMoneyItems: [
        { player: 'Jalen Hurts (pJ1 Trade Yr2)', amountM: 48.0, reason: 'THE BILL COMES DUE: $48M Hurts Year-2 acceleration!' },
        { player: 'Trailing Restructure Voids', amountM: 22.0, reason: 'Legacy proration' },
      ],
      rookieCoreBillM: 48.26, // Carter 22.26 + Mitchell 26.0
    }),
    vetsMovedOn: ['Absorbs $70.0M Total Dead Cap ($48M Hurts + $22M voids) while Mailata & DeVonta ext hit $49M'],
    rookieBillSummary: 'Carter $22.3M + Mitchell $26.0M + $48.0M HURTS DEAD CAP = $96.3M locked before 1 QB snap!',
    scheme: 'SHANAHAN_12',
    useRead3: true,
    usesTwoQbHybrid3rdDown: true,
    plays: ['FOUR_VERTS', 'DAGGER', 'PA_FLOOD', 'PA_UC_BOOT', 'QUICK_SLANT', 'MESH', 'PIN_PULL', 'OUTSIDE_ZONE'],
    qb1Label: 'Yr3 Dual QB1 ($4.2M) + $10M QB2 = $14.2M Room',
    qb2Label: 'Mobile QB2 ($10.0M, 3rd-Down Chiral)',
    qb1: { speed: 90, accel: 91, power: 86, finesse: 86, awareness: 85 },
    qb2: { speed: 89, accel: 90, power: 85, finesse: 84, awareness: 83 },
    ol: { speed: 80, accel: 86, power: 92, finesse: 91, awareness: 91 }, // 91 OL (no Dickerson)
    olBlock: 92,
    wr1: { speed: 95, accel: 95, power: 76, finesse: 96, awareness: 95 },
    wr2: { speed: 91, accel: 92, power: 70, finesse: 93, awareness: 92 },
    sl: { speed: 90, accel: 91, power: 68, finesse: 88, awareness: 87 },
    te: { speed: 87, accel: 88, power: 87, finesse: 88, awareness: 88 },
    teBlock: 87,
    rb: { speed: 92, accel: 93, power: 84, finesse: 87, awareness: 85 },
    rbBlock: 73,
    defRatings: {
      EDGE: { speed: 90, accel: 91, power: 92, finesse: 92, awareness: 91 },
      IDL: { speed: 79, accel: 83, power: 95, finesse: 94, awareness: 93 },
      LB: { speed: 84, accel: 85, power: 82, finesse: 82, awareness: 84 },
      DB: { speed: 91, accel: 92, power: 75, finesse: 89, awareness: 89 },
    },
    keyMoves: [
      '2029 Crunch Test: Hurts $48M Year-2 dead cap hits right as Carter ($22.3M) + Mitchell ($26M) + Mailata ($24M) + DeVonta ($25M) spike',
      'Even after eating $70M total dead money, purging Lane/Saquon/Goedert/Baun/Dickerson/DeJean keeps $52.4M cap space compliant!',
    ],
    backupCliffPpg: 0.6,
  },
];

// Reference defenses & offenses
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

function evalStatefulDrives(engine: All22KinematicEngine, spec: EaglesTeamSeasonSpec, drives = 85, seedOffset = 0) {
  const rng = createRng(88000 + seedOffset * 107);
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

      // Real NFL Spot-Foul DPI + Automatic 1st Down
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

  return {
    vsAvg: runVs(avgProf, 86),
    vsPlayoffAlpha: runVs(playoffAlphaProf, 90),
  };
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
    const rounds = wins >= 13 ? 3 : 4;
    let alive = true;
    const qbHealthyPo = rng() >= missProbPerGame * 1.15;
    for (let r = 0; r < rounds; r++) {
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

function summarizeYearMc(results: Array<ReturnType<typeof runSingleYearMc>>, ptsPerDrive: number, playoffNashEpa: number) {
  const n = results.length;
  return {
    avgWins: +(results.reduce((s, r) => s + r.wins, 0) / n).toFixed(2),
    playoffPct: +((results.filter((r) => r.madePlayoffs).length / n) * 100).toFixed(1),
    sbPct: +((results.filter((r) => r.wonSb).length / n) * 100).toFixed(1),
    pfG: +(results.reduce((s, r) => s + r.pfG, 0) / n).toFixed(1),
    paG: +(results.reduce((s, r) => s + r.paG, 0) / n).toFixed(1),
    diffG: +(results.reduce((s, r) => s + (r.pfG - r.paG), 0) / n).toFixed(1),
    qb1HealthyG: +(results.reduce((s, r) => s + r.qb1HealthyG, 0) / n).toFixed(1),
    ptsPerDrive,
    playoffNashEpa,
  };
}

function main(): void {
  const engine = new All22KinematicEngine();
  const REPS = 7;
  const DRIVES = 85;
  const SEASONS = 500;

  console.log('================================================================================');
  console.log('REAL OVER-THE-CAP 2027-2029 EAGLES ROSTER & VETERAN-PURGE SIMULATION');
  console.log('================================================================================');

  const seasonReports: Array<any> = [];

  for (let idx = 0; idx < TEAM_SEASONS.length; idx++) {
    const ts = TEAM_SEASONS[idx];
    const regOff = evalOffenseSuite(engine, ts, REF_BALANCED_DEF_RATINGS, REPS);
    const playoffOff = evalOffenseSuite(engine, ts, REF_PLAYOFF_SUPERDL_RATINGS, REPS);
    const drives = evalStatefulDrives(engine, ts, DRIVES, idx + 1);
    const defEval = evalEaglesDefense(engine, ts.defRatings, REPS);

    const blendedDefEpa = defEval.vsAvg.meanAllowed * 0.65 + defEval.vsPlayoffAlpha.meanAllowed * 0.35;
    const pfHealthy = +clamp(16.0, 32.5, 22.8 + (regOff.nashEpa - 0.25) * 14.0 + (drives.ptsPerDrive - 3.30) * 2.6).toFixed(2);
    const paHealthy = +clamp(17.5, 29.0, 22.0 + (blendedDefEpa - 0.16) * 26.0 + (defEval.vsPlayoffAlpha.dpiYdsPer100Db - 24.0) * 0.025).toFixed(2);
    const playoffOffCliffPpg = +clamp(-0.5, 6.5, (regOff.nashEpa - playoffOff.nashEpa) * 15.0).toFixed(2);
    const playoffDefBoostPpg = +clamp(-2.5, 3.0, (0.24 - defEval.vsPlayoffAlpha.meanAllowed) * 12.0).toFixed(2);

    const rec = {
      branchId: ts.branchId,
      branchName: ts.branchName,
      shortLabel: ts.shortLabel,
      year: ts.year,
      nflCapM: ts.nflCapM,
      cap: ts.cap,
      vetsMovedOn: ts.vetsMovedOn,
      rookieBillSummary: ts.rookieBillSummary,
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
      `${ts.branchId.padEnd(36)} ${ts.year} | CapSp=$${ts.cap.capSpaceM}M Dead=$${ts.cap.deadMoneyTotalM}M RkBill=$${ts.cap.rookieCoreBillM}M | Reg=${regOff.nashEpa >= 0 ? '+' : ''}${regOff.nashEpa.toFixed(3)} PO=${playoffOff.nashEpa >= 0 ? '+' : ''}${playoffOff.nashEpa.toFixed(3)} Drv=${drives.ptsPerDrive.toFixed(2)} Def=${defEval.vsAvg.meanAllowed >= 0 ? '+' : ''}${defEval.vsAvg.meanAllowed.toFixed(3)} | ${pfHealthy}/${paHealthy}`
    );
  }

  const branchOrder: BranchId[] = [
    'B1_KEEP_VETS_CAP_CRUNCH',
    'B2_PURGE_VETS_KEEP_HURTS_AND_DBS',
    'B3_PURGE_VETS_AND_TRADE_DEJEAN_MONEYBALL',
    'B4_HURTS_EXIT_DEAD_CAP_REALITY',
  ];

  const dynastySummaries = branchOrder.map((bid, bIdx) => {
    const y27 = seasonReports.find((r) => r.branchId === bid && r.year === 2027)!;
    const y28 = seasonReports.find((r) => r.branchId === bid && r.year === 2028)!;
    const y29 = seasonReports.find((r) => r.branchId === bid && r.year === 2029)!;
    const rng = createRng(606000 + bIdx * 113);

    const res27: Array<ReturnType<typeof runSingleYearMc>> = [];
    const res28: Array<ReturnType<typeof runSingleYearMc>> = [];
    const res29: Array<ReturnType<typeof runSingleYearMc>> = [];

    for (let s = 0; s < SEASONS; s++) {
      res27.push(
        runSingleYearMc(
          y27.monteCarloParams.pfHealthy,
          y27.monteCarloParams.paHealthy,
          y27.monteCarloParams.playoffOffCliffPpg,
          y27.monteCarloParams.playoffDefBoostPpg,
          y27.statefulDrives.qb1Hits17G,
          y27.monteCarloParams.backupCliffPpg,
          rng
        )
      );
      res28.push(
        runSingleYearMc(
          y28.monteCarloParams.pfHealthy,
          y28.monteCarloParams.paHealthy,
          y28.monteCarloParams.playoffOffCliffPpg,
          y28.monteCarloParams.playoffDefBoostPpg,
          y28.statefulDrives.qb1Hits17G,
          y28.monteCarloParams.backupCliffPpg,
          rng
        )
      );
      res29.push(
        runSingleYearMc(
          y29.monteCarloParams.pfHealthy,
          y29.monteCarloParams.paHealthy,
          y29.monteCarloParams.playoffOffCliffPpg,
          y29.monteCarloParams.playoffDefBoostPpg,
          y29.statefulDrives.qb1Hits17G,
          y29.monteCarloParams.backupCliffPpg,
          rng
        )
      );
    }

    const s27 = summarizeYearMc(res27, y27.statefulDrives.ptsPerDrive, y27.offensePlayoffGauntlet.nashEpa);
    const s28 = summarizeYearMc(res28, y28.statefulDrives.ptsPerDrive, y28.offensePlayoffGauntlet.nashEpa);
    const s29 = summarizeYearMc(res29, y29.statefulDrives.ptsPerDrive, y29.offensePlayoffGauntlet.nashEpa);

    let sbIn2Yr = 0;
    let b2b2Yr = 0;
    let sbIn3Yr = 0;
    let twoPlusIn3Yr = 0;
    for (let s = 0; s < SEASONS; s++) {
      const c2 = (res27[s].wonSb ? 1 : 0) + (res28[s].wonSb ? 1 : 0);
      const c3 = c2 + (res29[s].wonSb ? 1 : 0);
      if (c2 >= 1) sbIn2Yr++;
      if (c2 === 2) b2b2Yr++;
      if (c3 >= 1) sbIn3Yr++;
      if (c3 >= 2) twoPlusIn3Yr++;
    }

    return {
      branchId: bid,
      branchName: y27.branchName,
      shortLabel: y27.shortLabel,
      yr2027: { ...s27, deadMoneyM: y27.cap.deadMoneyTotalM, rookieCoreBillM: y27.cap.rookieCoreBillM, capSpaceM: y27.cap.capSpaceM },
      yr2028: { ...s28, deadMoneyM: y28.cap.deadMoneyTotalM, rookieCoreBillM: y28.cap.rookieCoreBillM, capSpaceM: y28.cap.capSpaceM },
      yr2029: { ...s29, deadMoneyM: y29.cap.deadMoneyTotalM, rookieCoreBillM: y29.cap.rookieCoreBillM, capSpaceM: y29.cap.capSpaceM },
      window2Yr2027To2028: {
        avgAnnualWins: +((s27.avgWins + s28.avgWins) / 2).toFixed(2),
        total2YrWins: +(s27.avgWins + s28.avgWins).toFixed(2),
        atLeastOneSbPct: +((sbIn2Yr / SEASONS) * 100).toFixed(1),
        backToBackSbPct: +((b2b2Yr / SEASONS) * 100).toFixed(1),
      },
      window3Yr2027To2029: {
        total3YrWins: +(s27.avgWins + s28.avgWins + s29.avgWins).toFixed(2),
        atLeastOneSbPct: +((sbIn3Yr / SEASONS) * 100).toFixed(1),
        twoPlusSbPct: +((twoPlusIn3Yr / SEASONS) * 100).toFixed(1),
        yr2029CliffDeltaWins: +(s29.avgWins - ((s27.avgWins + s28.avgWins) / 2)).toFixed(2),
        cumulativeDeadMoney3YrM: +(y27.cap.deadMoneyTotalM + y28.cap.deadMoneyTotalM + y29.cap.deadMoneyTotalM).toFixed(1),
      },
    };
  });

  console.log('\n--- 500-CAMPAIGN REAL OVER-THE-CAP 2027-2029 EAGLES DYNASTY SUMMARY ---');
  for (const d of dynastySummaries) {
    console.log(
      `${d.shortLabel.padEnd(16)} | '27:${d.yr2027.avgWins}W (${d.yr2027.sbPct}%) | '28:${d.yr2028.avgWins}W (${d.yr2028.sbPct}%) | '29:${d.yr2029.avgWins}W (${d.yr2029.sbPct}%) | 2Yr>=1SB=${d.window2Yr2027To2028.atLeastOneSbPct}% | 3Yr>=1SB=${d.window3Yr2027To2029.atLeastOneSbPct}% | 3YrDead=$${d.window3Yr2027To2029.cumulativeDeadMoney3YrM}M`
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
        overTheCapLedgerAnchors: {
          capsProjectedM: { y2027: 325, y2028: 345, y2029: 368 },
          hurtsCapHitsM: { y2027: 42.1, y2028: 47.5, y2029: 53.5, postJune1TradeDead2028: 32.0, postJune1TradeDead2029: 48.0 },
          carterExtensionM: { deal: '4yr/$152M ($106M gtd)', y2027: 9.50, y2028: 15.54, y2029: 22.26 },
          mitchellContractM: { y2027: 4.4, y2028ExtYr1: 12.0, y2028FifthYrOption: 19.5, y2029ExtYr2: 26.0 },
          dejeanContractM: { draftRd: '2nd (no 5th-yr option)', y2027: 2.9, y2028UfaExtYr1: 10.5, y2029ExtYr2: 21.5 },
          vetMainstaysM: {
            mailata: { y2027: 18.3, y2028: 19.7, y2029Ext: 24.0 },
            dickerson: { y2027: 13.7, y2028: 'UFA (void $11M or $18M ext)', y2029: 23.0 },
            devontaSmith: { y2027: 14.8, y2028: 20.1, y2029Ext: 25.0 },
            saquonBarkley: { y2027: 12.9, y2028: '17.3 (pJ1 saves $11.0M, $6.3M dead)' },
            laneJohnson: { y2027: '25.0 or pJ1 ret ($12M+\$15M dead)' },
            zackBaun: { y2027: 11.9, y2028: 'Void/UFA ($9.5M void)' },
            nolanSmith: { y2027FifthYr: 13.7, y2028: 'UFA' },
          },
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
