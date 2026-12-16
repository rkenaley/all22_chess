export type BlockRoleType =
  | 'PASS_SET'
  | 'MAN_BLOCK'
  | 'GAP_ZONE'
  | 'COMBO_CLIMB'
  | 'PULL_LEAD'
  | 'PULL_TRAP'
  | 'CHIP_RELEASE'
  | 'MAX_PROTECT_SCAN'
  | 'ROUTE'
  | 'BALL_CARRIER'
  | 'QB_DROP';

export type GapOrSetCode =
  | 'VERTICAL_DEEP'
  | 'ANGLE_45'
  | 'JUMP_SET'
  | 'A_LEFT'
  | 'A_RIGHT'
  | 'B_LEFT'
  | 'B_RIGHT'
  | 'C_LEFT'
  | 'C_RIGHT'
  | 'D_ALLEY';

export type LeverageBias = 'INSIDE_OUT' | 'NEUTRAL' | 'OUTSIDE_IN';

export interface Waypoint2D {
  x: number; // Lateral field coordinate in yards (-26.67 to +26.67)
  y: number; // Depth relative to LOS in yards (+ downfield, - backfield)
}

export interface PlayActionConfig {
  enabled: boolean;
  meshDurationSec: number;       // Fake handoff duration (e.g. 1.15 to 1.30s)
  fakeCarrierId: string;         // e.g. 'RB'
  fakeGap?: GapOrSetCode;        // e.g. 'A_LEFT' or 'C_LEFT'
  isBootleg?: boolean;           // QB rolls out opposite the run fake
  bootDirection?: 'LEFT' | 'RIGHT' | 'POCKET';
}

export interface BackwardTossConfig {
  enabled: boolean;
  tossTimeSec: number;           // Seconds post-snap to pitch backward (e.g. 0.25s jet touch-toss, 0.50s lateral screen)
  recipientId: string;           // Target back/motion WR behind passer
  postTossRole?: BlockRoleType;  // Role passer adopts after pitching (e.g. 'MAN_BLOCK', 'PULL_LEAD', 'ROUTE')
  postTossWaypoints?: Waypoint2D[];
  executed?: boolean;
}

export interface OptionPassConfig {
  enabled: boolean;
  throwerRating: number;          // Passing accuracy/touch (40-99) for converted-QB WR or Pony QB2
  decisionWindowStartSec: number; // Start of run-or-pass read window behind LOS
  decisionWindowEndSec: number;   // End of read window (tucks & runs if no receiver open)
  primaryReceiverId: string;      // Primary conflict receiver
  secondaryReceiverId?: string;   // Optional 2nd progression for QB2
  separationThresholdYds: number; // Required DB separation (yds) to trigger pass; otherwise tuck & run
  decidedRun?: boolean;
}

export interface LateralConfig {
  enabled: boolean;
  pitchTargetId: string;          // Trailing pitch option teammate ID
  gatherDelaySec?: number;        // Seconds after catch/possession before pitch allowed (default 0.15s)
  defenderCollapseRadius?: number;// Max dist of defender converging on carrier to trigger pitch (default 4.4y)
  maxPitchDist?: number;          // Maximum safe lateral toss distance (default 9.0y)
  minTargetSeparation?: number;   // Minimum open space around trailing teammate (default 2.3y)
  executed?: boolean;
}

export interface DesignedScrambleReadConfig {
  enabled: boolean;
  afterReadOrder?: number;           // Evaluate grass void after reads <= this order (default 2)
  minDecisionTimeSec: number;        // Earliest time (s) to execute IF/THEN void check
  voidCorridorCenterX: number;       // Target engineered grass corridor X center (yards)
  voidCorridorHalfWidthX: number;    // Lateral corridor half-width (yards)
  voidCorridorMaxY: number;          // Downfield depth of void scan (yards)
  maxDefendersInVoid?: number;       // Max unblocked defenders inside void to trigger scramble (default 0)
  fallbackReceiverId?: string;       // Read #4 outlet if void is plugged by Spy/LB (ELSE branch)
  scrambleWaypoints: Waypoint2D[];   // Designed scramble burst path through the engineered void
  evaluated?: boolean;               // Runtime flag (reset per snap)
  voidPlugged?: boolean;             // Runtime flag when void is plugged -> triggers Read #4 fallback pass
}

export type FakeActionFamily =
  | 'PERIMETER_PITCH_TOSS'
  | 'SPLIT_GUN_EXCHANGE'
  | 'INSIDE_MESH_FAKE'
  | 'JET_ORBIT_SWEEP';

export interface FakeActionConfig {
  enabled: boolean;
  family: FakeActionFamily;
  fakeTargetId: string;
  fakeStartSec: number;
  fakeDurationSec: number;
  fakeDirectionX?: number;
  fakeDirectionY?: number;
  affectsSpy?: boolean; // True only for authentic 2-QB split-gun exchanges where decoy.pos === 'QB'
  triggered?: boolean;
}

export interface DefensiveMemoryContext {
  familyPriming?: Partial<Record<FakeActionFamily, number>>;        // [-1.0 burned .. 0.0 cold .. +1.0 primed]
  realPlayAnticipation?: Partial<Record<FakeActionFamily, number>>; // [0.0 fresh .. 1.0 spammed real play]
}

export type DefRoleType =
  | 'RUSH_GAP'
  | 'CONTAIN_EDGE'
  | 'BLITZ_A'
  | 'BLITZ_EDGE'
  | 'BLITZ_RUN_GAP'
  | 'CROSS_DOG'
  | 'BLITZ_EDGE_CRASH'
  | 'SPILL'
  | 'FORCE_ALLEY'
  | 'READ_RUN_PASS'
  | 'DEEP_ZONE'
  | 'CURL_FLAT'
  | 'HOOK_CURL'
  | 'DEEP_HALF'
  | 'DEEP_THIRD'
  | 'QUARTERS_MATCH'
  | 'ROBBER'
  | 'MAN_COV'
  | 'QB_SPY'
  | 'BRACKET_TOP';

export interface DefResponsibilityOption {
  role: DefRoleType;
  weight: number;
  targetX?: number;
  targetY?: number;
  gap?: GapOrSetCode;
  stuntCrossTargetX?: number;
  manTargetId?: string;
  disguiseLabel?: string;
}

export interface SimFieldContext {
  down?: 1 | 2 | 3 | 4;           // Current down (default: 1)
  distance?: number;              // Yards to first down (default: 10)
  yardLineToGoal?: number;        // Yards from LOS to opponent goal line (e.g. 4 on Goal Line, 75 at own 25)
  sidelineObjective?: 'NORMAL' | 'STOP_CLOCK_OOB' | 'STAY_INBOUNDS';
  extendedMaxTicks?: number;      // Optional tick cap override for multi-phase downfield plays
  cappedYacSweep?: boolean;       // Symmetric capped open-field YAC cap for sweeps/runs in NO_FC mode
  instantYacResolution?: boolean; // Optional escape hatch to force legacy instant-YAC formula instead of live physics YAC
  defensiveMemory?: DefensiveMemoryContext;
  offenseActionFamily?: FakeActionFamily;
  /**
   * Strictly opt-in (default 0 = zero change to calibrated baseline engine) sensitivity hook
   * for auditing WR-vs-DB press-release lag, tight-window contested-catch/PBU skill differential,
   * and elusive WR open-field YAC tackle breaking.
   */
  alphaWrDbPhysicsScale?: number;
  /**
   * Opt-in (default false = zero change to baseline calibration) NFL Deep-Ball WR Tracking & Spot-Foul DPI module:
   * - Shifts deep-ball (>=14y) accuracy weight toward WR ball-tracking/adjustment vs DB ball skills
   * - Enables empirically calibrated NFL Spot-Foul DPI + Automatic 1st Down on tight/trailing downfield passes
   * - Allows QBs to target 1-on-1 isolated alpha deep WRs without artificial deep-throw aversion
   */
  enableDeepWrDpi?: boolean;
}

export interface SimRunOptions {
  recordHistory?: boolean;        // Default true; false records only pre-snap & terminal snapshots for fast Monte Carlo
  stopOnTermination?: boolean;    // Default false when recordHistory=true (preserves post-whistle decel), true when recordHistory=false
  postWhistleTicks?: number;      // Optional short deceleration tail after termination when stopOnTermination=true
}

export interface PlayFastOutcome {
  ticks: number;
  timeSec: number;
  down: 1 | 2 | 3 | 4;
  distance: number;
  yardLineToGoal: number;
  yards: number;
  airYards: number | null;
  yacYards: number | null;
  epBefore: number;
  epAfter: number;
  epa: number;
  isSuccessfulPlay: boolean;      // Official NFL down-distance success (40%/60%/100% + TD/1st down)
  isEpaSuccess: boolean;          // EPA > 0
  isFirstDown: boolean;
  terminationReason: PlayTickSnapshot['terminationReason'];
  completed: boolean;
  intercepted: boolean;
  dpi: boolean;
  sack: boolean;
  scrambled: boolean;
  touchdown: boolean;
  pressured: boolean;
  timeToThrowSec: number | null;
  timeToPressureSec: number | null;
  ballFlightDurationSec: number | null;
  minPocketIntegrity: number;
  separationAtThrowYds: number | null;
  separationAtArrivalYds: number | null;
  preSnapCushionYds: number | null;
  rushYardsToFirstContact: number | null;
  olEngagedRate: number;
  exoticEvent: PlayTickSnapshot['exoticEvent'];
  appliedDefDisguise: string | null;
}

export interface PlaySuccessEvaluation {
  down: 1 | 2 | 3 | 4;
  distance: number;
  yardLineToGoal: number;
  epBefore: number;
  epAfter: number;
  epa: number;
  isSuccessfulPlay: boolean;
  isEpaSuccess: boolean;
  isFirstDown: boolean;
  isTouchdown: boolean;
}

/**
 * Empirically calibrated nflfastR-aligned Expected Points (EP) surface
 * continuous across yardLineToGoal (1..99), down (1..4), and distance (1..30).
 */
export function computeBase1stAnd10Ep(yardLineToGoal: number): number {
  const y = Math.max(1, Math.min(99, yardLineToGoal));
  const knots: Array<[number, number]> = [
    [1, 6.15],
    [5, 5.58],
    [10, 5.05],
    [20, 4.32],
    [35, 3.30],
    [50, 2.36],
    [65, 1.48],
    [75, 0.96],
    [80, 0.70],
    [90, 0.10],
    [99, -1.20],
  ];
  for (let i = 0; i < knots.length - 1; i++) {
    const [y0, e0] = knots[i];
    const [y1, e1] = knots[i + 1];
    if (y >= y0 && y <= y1) {
      const t = (y - y0) / (y1 - y0);
      return e0 + (e1 - e0) * t;
    }
  }
  return 0.96;
}

export function computeExpectedPoints(
  down: number,
  distance: number,
  yardLineToGoal: number
): number {
  const y2g = Math.max(1, Math.min(99, yardLineToGoal));
  const effDist = Math.max(1, Math.min(distance, y2g));
  const base10 = computeBase1stAnd10Ep(y2g);

  if (down <= 1) {
    const distAdj = effDist <= 10 ? (10 - effDist) * 0.035 : -(effDist - 10) * 0.062;
    return base10 + distAdj;
  }

  if (down === 2) {
    const distAdj = effDist <= 10 ? (10 - effDist) * 0.074 : -(effDist - 10) * 0.068;
    return base10 - 0.50 + distAdj;
  }

  if (down === 3) {
    const distAdj =
      effDist <= 10
        ? (10 - effDist) * 0.125 + Math.max(0, 4 - effDist) * 0.09
        : -(effDist - 10) * 0.065;
    return base10 - 1.36 + distAdj;
  }

  // 4th down optimal special-teams / go-for-it value
  const oppPuntY2g = Math.min(80, Math.max(20, 100 - y2g + 42));
  const epPunt = -computeBase1stAnd10Ep(oppPuntY2g);

  let epFg = -9.0;
  if (y2g <= 43) {
    const kickDist = y2g + 17;
    const pMake =
      kickDist <= 29
        ? 0.985
        : kickDist <= 39
        ? 0.935
        : kickDist <= 44
        ? 0.875
        : kickDist <= 49
        ? 0.815
        : kickDist <= 54
        ? 0.725
        : kickDist <= 58
        ? 0.56
        : 0.36;
    const missOppY2g = Math.min(80, Math.max(20, 100 - (y2g + 7)));
    epFg = pMake * 3.0 - (1 - pMake) * computeBase1stAnd10Ep(missOppY2g);
  }

  const pConv = Math.max(0.12, Math.min(0.76, 0.74 - (effDist - 1) * 0.082));
  const convEp =
    y2g - effDist <= 0 ? 6.95 : computeBase1stAnd10Ep(Math.max(1, y2g - effDist));
  const failOppY2g = Math.max(1, Math.min(99, 100 - y2g));
  const epGo = pConv * convEp - (1 - pConv) * computeBase1stAnd10Ep(failOppY2g);

  return Math.max(epPunt, epFg, epGo);
}

/**
 * Computes situational EPA and official NFL Scrimmage Success Rate:
 * - 1st down: gain >= 40% of distance (or 1st down / TD)
 * - 2nd down: gain >= 60% of distance (or 1st down / TD)
 * - 3rd / 4th down: gain >= 100% of distance (1st down / TD)
 * - Turnovers, sacks, and incompletions are never successful plays.
 */
export function evaluatePlaySuccess(
  gain: number,
  termReason: PlayTickSnapshot['terminationReason'],
  fieldContext?: SimFieldContext,
  turnoverSpotYards?: number | null
): PlaySuccessEvaluation {
  const down: 1 | 2 | 3 | 4 = fieldContext?.down ?? 1;
  const yardLineToGoal = Math.max(1, Math.min(99, fieldContext?.yardLineToGoal ?? 75));
  const distance = Math.max(1, Math.min(fieldContext?.distance ?? 10, yardLineToGoal));
  const epBefore = computeExpectedPoints(down, distance, yardLineToGoal);

  if (termReason === 'INTERCEPTION' || termReason === 'FUMBLE_LOST') {
    const spotGain = turnoverSpotYards ?? gain;
    const spotY2g = yardLineToGoal - spotGain;
    // End-zone interception -> opponent touchback at own 20 (oppY2g = 80); otherwise opponent takes over at spot
    const oppY2g =
      spotY2g <= 0
        ? 80
        : Math.max(1, Math.min(99, 100 - spotY2g));
    const retBonus = termReason === 'INTERCEPTION' ? 0.55 : 0.35; // Avg defensive return value on turnovers
    const epAfter = -(computeBase1stAnd10Ep(Math.max(1, oppY2g - 5)) + retBonus);
    const epa = +(epAfter - epBefore).toFixed(2);
    return {
      down,
      distance,
      yardLineToGoal,
      epBefore: +epBefore.toFixed(2),
      epAfter: +epAfter.toFixed(2),
      epa,
      isSuccessfulPlay: false,
      isEpaSuccess: false,
      isFirstDown: false,
      isTouchdown: false,
    };
  }

  const isTouchdown = termReason === 'TOUCHDOWN' || (gain >= yardLineToGoal && termReason !== 'INCOMPLETE' && termReason !== 'SACK');
  if (isTouchdown) {
    const epAfter = 6.95;
    const epa = +(epAfter - epBefore).toFixed(2);
    return {
      down,
      distance,
      yardLineToGoal,
      epBefore: +epBefore.toFixed(2),
      epAfter: +epAfter.toFixed(2),
      epa,
      isSuccessfulPlay: true,
      isEpaSuccess: epa > 0,
      isFirstDown: true,
      isTouchdown: true,
    };
  }

  const effGain =
    termReason === 'INCOMPLETE'
      ? 0
      : termReason === 'DPI'
      ? Math.min(Math.max(1, yardLineToGoal - 1), Math.max(1, gain))
      : gain;
  const newY2g = yardLineToGoal - effGain;
  if (newY2g >= 100) {
    // Safety
    const epAfter = -(2.0 + computeBase1stAnd10Ep(65));
    const epa = +(epAfter - epBefore).toFixed(2);
    return {
      down,
      distance,
      yardLineToGoal,
      epBefore: +epBefore.toFixed(2),
      epAfter: +epAfter.toFixed(2),
      epa,
      isSuccessfulPlay: false,
      isEpaSuccess: false,
      isFirstDown: false,
      isTouchdown: false,
    };
  }

  const isFirstDown =
    termReason === 'DPI' || (termReason !== 'INCOMPLETE' && termReason !== 'SACK' && effGain >= distance);
  let epAfter: number;
  if (isFirstDown) {
    epAfter = computeExpectedPoints(1, Math.min(10, newY2g), newY2g);
  } else if (down < 4) {
    const nextDist = Math.max(1, distance - effGain);
    epAfter = computeExpectedPoints(down + 1, nextDist, newY2g);
  } else {
    // Turnover on downs
    const oppY2g = Math.max(1, Math.min(99, 100 - newY2g));
    epAfter = -computeBase1stAnd10Ep(oppY2g);
  }

  const epa = +(epAfter - epBefore).toFixed(2);
  const reqGain =
    down === 1 ? distance * 0.40 : down === 2 ? distance * 0.60 : distance;
  const isNegativeEvent =
    termReason === 'INCOMPLETE' ||
    termReason === 'SACK' ||
    termReason === 'FUMBLE_RECOVERED';
  const isSuccessfulPlay = !isNegativeEvent && (isFirstDown || effGain >= reqGain);

  return {
    down,
    distance,
    yardLineToGoal,
    epBefore: +epBefore.toFixed(2),
    epAfter: +epAfter.toFixed(2),
    epa,
    isSuccessfulPlay,
    isEpaSuccess: epa > 0,
    isFirstDown,
    isTouchdown: false,
  };
}

export interface BlockerAssignment {
  role: BlockRoleType;
  primaryTargetId: string | null;   // Down-lineman / Edge target (e.g., 'LDE', 'NT', '3T')
  secondaryTargetId: string | null; // Second-level LB/DB climb target (e.g., 'MIKE', 'WILL')
  gapOrSet: GapOrSetCode;
  leverage: LeverageBias;
  climbOrChipDelaySec: number;      // Duration before detaching to LB or releasing to route
  waypoints: Waypoint2D[];          // Used for PULL_LEAD, PULL_TRAP, ROUTE, or BALL_CARRIER
}

export interface PreSnapMotionConfig {
  enabled: boolean;
  type: 'JET_RIGHT' | 'JET_LEFT' | 'ORBIT';
  speed: number;       // Lateral sprint speed in yd/s (NFL jet motion baseline 5.5 - 6.2 yd/s)
  dirX: number;        // Direction: +1 for Left-to-Right, -1 for Right-to-Left
  dirY: number;        // Depth angle (0 for parallel to LOS, -0.1 to +0.2)
  originX: number;     // Starting pre-snap alignment coordinate
  originY: number;     // Starting pre-snap depth
  snapX: number;       // Position at the exact instant of the snap
  snapY: number;       // Depth at the snap
}

export interface SimAgent {
  id: string;
  label: string;
  name?: string;
  jersey?: number;
  side: 'OFF' | 'DEF';
  pos: string;
  startX: number;
  startY: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  fx: number; // Net trench contact force X
  fy: number; // Net trench contact force Y
  engagedWithId: string | null;
  leverageScore: number; // [-1.0 defender winning .. +1.0 blocker winning]
  ratings: {
    speed: number;      // 40-99
    accel: number;      // 40-99
    power: number;      // Ballcarrier leg drive or trench block power
    finesse: number;    // Footwork / hand usage / pass-rush move
    awareness: number;  // Scan & combo timing
  };
  blockRating?: number; // Explicit contact/trench blocking skill & mass leverage (40-99), separated from ballcarrier power
  weightLbs?: number; // Physical player mass in pounds (defaults to BDB 2027 positional mean if omitted)
  armLengthIn?: number; // Arm reach in inches (defaults to Combine positional mean if omitted)
  assignment: BlockerAssignment;
  defAssignment?: {
    role: DefRoleType;
    targetX: number;
    targetY: number;
    gap?: GapOrSetCode;
    stuntCrossTargetX?: number;
    manTargetId?: string;
    probabilityWeights?: DefResponsibilityOption[];
    disguiseLabel?: string;
  };
  // Pre-snap motion and protection declarations
  preSnapMotion?: PreSnapMotionConfig;
  playAction?: PlayActionConfig;
  backwardToss?: BackwardTossConfig;
  optionPass?: OptionPassConfig;
  lateralConfig?: LateralConfig;
  designedScrambleRead?: DesignedScrambleReadConfig;
  fakeAction?: FakeActionConfig;
  actionFamily?: FakeActionFamily;
  isSnapRecipient?: boolean; // Explicit direct/directional shotgun snap recipient (enables 2-QB split-gun)
  designatedMikeId?: string | null;
  // Dynamic runtime telemetry
  readOrder?: number;
  facingAngle?: number;
  engagedDuration?: number;
  shedCooldown?: number;
  recoveryDelay?: number;
  tackleContactTicks?: number;
  stallTicks?: number;
  isShedding?: boolean;
  repBonus?: number; // Snap-level execution / jump-timing modifier
  leverageNoiseState?: number; // Persistent OU/AR(1) hand-fighting micro-fluctuation state
  rushProgress?: number; // Continuous cumulative pass-rush / run-shed progress meter [0..1+]
  chosenLaneOffset?: number; // Ball carrier hysteresis lane offset
  caughtAtTimeSec?: number;
  waypointOriginX?: number;
  waypointOriginY?: number;
  waypointResetTimeSec?: number;
}

export interface BallState {
  x: number;
  y: number;
  z: number; // Height above turf in yards
  state: 'HELD' | 'IN_FLIGHT' | 'CAUGHT' | 'INCOMPLETE' | 'DEAD';
  carrierId: string | null;
  targetReceiverId: string | null;
  launchX?: number;
  launchY?: number;
  targetX?: number;
  targetY?: number;
  throwTimeSec?: number;
  flightDurationSec?: number;
  isLateral?: boolean;
  forwardPassThrown?: boolean;
  completedPass?: boolean;
  catchY?: number;
  passerId?: string | null;
  lateralCount?: number;
  throwerSkill?: number;
  pressuredAtRelease?: boolean;
}

export interface PlayTickSnapshot {
  tick: number;
  timeSec: number;
  agents: SimAgent[];
  pocketIntegrity: number; // 0..100%
  trenchNetYards: number;
  expectedEpa: number;
  epBefore?: number;
  epAfter?: number;
  isSuccessfulPlay?: boolean; // Official NFL down-distance scrimmage success
  isEpaSuccess?: boolean;     // expectedEpa > 0
  isFirstDown?: boolean;
  down?: 1 | 2 | 3 | 4;
  distance?: number;
  yardLineToGoal?: number;
  phase: 'PRE-SNAP' | 'TRENCH_INIT' | 'POCKET_CLIMB' | 'CONCEPT_RESOLUTION' | 'PLAY_ACTION_MESH';
  playOver?: boolean;
  terminationReason?:
    | 'SACK'
    | 'TACKLED'
    | 'COMPLETE'
    | 'INCOMPLETE'
    | 'INTERCEPTION'
    | 'DPI'
    | 'TOUCHDOWN'
    | 'OUT_OF_BOUNDS'
    | 'FUMBLE_LOST'
    | 'FUMBLE_RECOVERED'
    | 'WHISTLE'
    | null;
  carrierTackledYards?: number | null;
  ball?: BallState;
  targetedReceiverId?: string | null;
  timeToThrowOrGapSec?: number | null;
  completionProbability?: number | null;
  exoticEvent?:
    | 'OPTION_PASS'
    | 'OPTION_RUN_KEEP'
    | 'HOOK_AND_LATERAL'
    | 'BACKWARD_TOSS'
    | 'QB_SCRAMBLE'
    | 'DESIGNED_SCRAMBLE_READ3'
    | 'DESIGNED_SCRAMBLE_FALLBACK_PASS'
    | 'DIRECTIONAL_SNAP_LEFT'
    | 'DIRECTIONAL_SNAP_RIGHT'
    | 'FAKE_PITCH_EXCHANGE'
    | string
    | null;
  appliedDefDisguise?: string | null;
}

export const GAP_X_COORDS: Record<GapOrSetCode, { dx: number; dy: number }> = {
  VERTICAL_DEEP: { dx: 0.0, dy: -2.2 },
  ANGLE_45: { dx: -0.6, dy: -1.4 },
  JUMP_SET: { dx: 0.0, dy: 0.35 },
  A_LEFT: { dx: -0.9, dy: 0.6 },
  A_RIGHT: { dx: 0.9, dy: 0.6 },
  B_LEFT: { dx: -2.3, dy: 0.6 },
  B_RIGHT: { dx: 2.3, dy: 0.6 },
  C_LEFT: { dx: -3.9, dy: 0.6 },
  C_RIGHT: { dx: 3.9, dy: 0.6 },
  D_ALLEY: { dx: 5.5, dy: 1.2 },
};

export class All22KinematicEngine {
  public readonly dt = 0.05; // 20 Hz explicit integration step (50ms)
  public readonly maxTicks = 120; // 6.0 seconds (calibrated to BDB 2027 play durations)

  // Biomechanical turf cleat friction & acceleration limits
  private readonly maxLateralGs = 0.88; // ~8.6 m/s^2 = 9.4 yds/s^2 (matching 10 Hz active-play p99)
  private readonly maxTurnRateRadSec = 4.6; // maximum high-speed angular velocity on turf

  /**
   * Resolves player physical mass (lbs) and arm length (inches) from explicit scouting metadata
   * or empirical BDB 2027 / NFL Combine positional averages.
   */
  private getAgentPhysicalTraits(agent: SimAgent): { weightLbs: number; armLengthIn: number } {
    const pos = agent.pos.toUpperCase();
    let defaultWt = 210;
    let defaultArm = 31.8;
    if (['LT', 'RT', 'OT', 'T'].includes(pos)) {
      defaultWt = 318;
      defaultArm = 34.2;
    } else if (['LG', 'RG', 'OG', 'G', 'OL'].includes(pos)) {
      defaultWt = 316;
      defaultArm = 33.3;
    } else if (['C', 'OC'].includes(pos)) {
      defaultWt = 306;
      defaultArm = 32.6;
    } else if (['NT', '0T'].includes(pos)) {
      defaultWt = 326;
      defaultArm = 33.4;
    } else if (['DT', 'DT1', 'DT2', '3T', '4I'].includes(pos)) {
      defaultWt = 308;
      defaultArm = 33.3;
    } else if (['DE', 'LDE', 'RDE', 'EDGE', 'EDGE1', 'EDGE2', 'LOLB', 'ROLB'].includes(pos)) {
      defaultWt = 264;
      defaultArm = 33.8;
    } else if (['TE', 'FB'].includes(pos)) {
      defaultWt = 250;
      defaultArm = 33.0;
    } else if (['LB', 'ILB', 'MLB', 'WLB', 'SLB', 'WILL', 'MIKE', 'SAM', 'OLB'].includes(pos)) {
      defaultWt = 236;
      defaultArm = 32.3;
    } else if (pos === 'QB') {
      defaultWt = 220;
      defaultArm = 32.0;
    } else if (pos === 'RB') {
      defaultWt = 216;
      defaultArm = 31.4;
    } else if (['SS', 'FS', 'S'].includes(pos)) {
      defaultWt = 205;
      defaultArm = 31.6;
    } else if (['CB', 'CB1', 'CB2', 'NI', 'NCB', 'DB', 'WR', 'WR1', 'WR2', 'SL', 'SLOT'].includes(pos)) {
      defaultWt = 191;
      defaultArm = 31.5;
    }
    return {
      weightLbs: agent.weightLbs ?? defaultWt,
      armLengthIn: agent.armLengthIn ?? defaultArm,
    };
  }

  /**
   * Maps player position mass tier + speed/accel ratings to empirical NFL Combine / BDB 2027 10 Hz
   * peak sprint speed (yd/s) and burst acceleration (yd/s^2).
   */
  private getPositionalKinematics(agent: SimAgent): {
    maxSpeedYps: number;
    maxLinearAccelYps2: number;
    footworkAccelYps2: number;
  } {
    const pos = agent.pos.toUpperCase();
    const isHeavyTrench = [
      'LT', 'LG', 'C', 'RG', 'RT', 'OL', 'OT', 'OG', 'DT', 'NT', 'DT1', 'DT2',
    ].includes(pos);
    if (isHeavyTrench) {
      return {
        maxSpeedYps: 4.9 + (agent.ratings.speed / 100) * 2.0,
        maxLinearAccelYps2: 3.8 + (agent.ratings.accel / 100) * 1.9,
        footworkAccelYps2: 5.4,
      };
    }

    const isMediumHybrid = [
      'DE', 'LDE', 'RDE', 'EDGE', 'EDGE1', 'EDGE2', 'OLB', 'LOLB', 'ROLB',
      'LB', 'ILB', 'MLB', 'WLB', 'SLB', 'WILL', 'MIKE', 'SAM', 'TE', 'FB', 'QB',
    ].includes(pos);
    if (isMediumHybrid) {
      return {
        maxSpeedYps: 4.6 + (agent.ratings.speed / 100) * 4.4,
        maxLinearAccelYps2: 4.7 + (agent.ratings.accel / 100) * 2.2,
        footworkAccelYps2: 6.6,
      };
    }

    return {
      maxSpeedYps: 4.5 + (agent.ratings.speed / 100) * 5.65,
      maxLinearAccelYps2: 5.3 + (agent.ratings.accel / 100) * 2.7,
      footworkAccelYps2: 7.6,
    };
  }

  private gaussianRandom(): number {
    const u1 = Math.max(1e-6, Math.random());
    const u2 = Math.random();
    return Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
  }

  private cloneAgentsForSnapshot(agents: SimAgent[]): SimAgent[] {
    const out = new Array<SimAgent>(agents.length);
    for (let i = 0; i < agents.length; i++) {
      const a = agents[i];
      out[i] = {
        ...a,
        ratings: { ...a.ratings },
        assignment: {
          ...a.assignment,
          waypoints: a.assignment.waypoints.length > 0 ? a.assignment.waypoints.map((w) => ({ x: w.x, y: w.y })) : [],
        },
        defAssignment: a.defAssignment ? { ...a.defAssignment } : undefined,
      };
    }
    return out;
  }

  public simulatePlay(
    initialAgents: SimAgent[],
    stochasticNoise = 0.0,
    fieldContext?: SimFieldContext,
    runOptions?: SimRunOptions
  ): PlayTickSnapshot[] {
    const recordHistory = runOptions?.recordHistory ?? true;
    const stopOnTermination = runOptions?.stopOnTermination ?? !recordHistory;
    const postWhistleTicks = runOptions?.postWhistleTicks ?? 0;
    const effectiveMaxTicks = fieldContext?.extendedMaxTicks ?? this.maxTicks;
    const maxFieldY = fieldContext?.yardLineToGoal
      ? Math.max(35.0, fieldContext.yardLineToGoal + 5.0)
      : 65.0;

    let readCounter = 1;
    const agents: SimAgent[] = initialAgents.map((a) => {
      const isRoute = a.side === 'OFF' && (a.assignment.role === 'ROUTE' || a.assignment.role === 'CHIP_RELEASE');
      const assignedRead = a.readOrder ?? (isRoute ? readCounter++ : undefined);
      // Coherent snap-level rep execution modifier (jump timing, hand placement, pad level)
      const repBonus = stochasticNoise > 0 ? this.gaussianRandom() * 7.5 * stochasticNoise : 0;

      // Pre-snap motion resolution & entering momentum
      let initX = a.startX;
      let initY = a.startY;
      let initVx = a.vx ?? 0;
      let initVy = a.vy ?? 0;

      if (a.preSnapMotion?.enabled) {
        initX = a.preSnapMotion.snapX;
        initY = a.preSnapMotion.snapY;
        initVx = a.preSnapMotion.speed * a.preSnapMotion.dirX;
        initVy = a.preSnapMotion.speed * (a.preSnapMotion.dirY ?? 0);
      } else if (a.side === 'DEF' && a.defAssignment?.role === 'BRACKET_TOP') {
        // Safety rolling over-the-top to double-cover an elite X-WR ("Calvin Johnson Bracket")
        const targetId = a.defAssignment.manTargetId;
        const explicitTarget = targetId ? initialAgents.find((o) => o.side === 'OFF' && o.id === targetId) : undefined;
        const autoStar =
          explicitTarget ??
          initialAgents
            .filter((o) => o.side === 'OFF' && ['WR', 'SL', 'TE'].includes(o.pos))
            .sort((u, v) => v.ratings.finesse + v.ratings.speed - (u.ratings.finesse + u.ratings.speed))[0];
        if (autoStar) {
          initX = Math.max(-18.5, Math.min(18.5, autoStar.startX * 0.62));
          initY = Math.max(10.5, a.startY);
        }
      } else if (a.side === 'DEF' && a.defAssignment?.manTargetId) {
        // Align man-coverage defender to his assigned eligible receiver pre-snap (both motion trail & static formation flips)
        const assignedTarget = initialAgents.find((o) => o.id === a.defAssignment!.manTargetId);
        if (assignedTarget?.preSnapMotion?.enabled) {
          const m = assignedTarget.preSnapMotion;
          initX = a.startX + (m.snapX - assignedTarget.startX) * 0.65;
          initY = Math.max(1.8, a.startY);
          initVx = m.speed * m.dirX * 0.70; // Trailing velocity at snap
        } else if (
          assignedTarget &&
          a.defAssignment.role === 'MAN_COV' &&
          Math.abs(a.startX - assignedTarget.startX) > 3.5
        ) {
          // If the offense aligned the assigned receiver on the opposite side of the formation, slide across pre-snap
          const insideShade = assignedTarget.startX >= 0 ? -0.65 : 0.65;
          initX = Math.max(-24.5, Math.min(24.5, assignedTarget.startX + insideShade));
        }
      }

      return {
        ...a,
        x: initX,
        y: initY,
        vx: initVx,
        vy: initVy,
        fx: 0,
        fy: 0,
        engagedWithId: null,
        leverageScore: 0,
        readOrder: assignedRead,
        facingAngle: a.side === 'OFF' ? Math.PI / 2 : -Math.PI / 2,
        engagedDuration: 0,
        shedCooldown: 0,
        recoveryDelay: 0,
        tackleContactTicks: 0,
        stallTicks: 0,
        isShedding: false,
        repBonus,
        leverageNoiseState: 0,
        rushProgress: 0,
        chosenLaneOffset: 0,
        caughtAtTimeSec: undefined,
        waypointOriginX: undefined,
        waypointOriginY: undefined,
        waypointResetTimeSec: undefined,
        ratings: { ...a.ratings },
        preSnapMotion: a.preSnapMotion ? { ...a.preSnapMotion } : undefined,
        playAction: a.playAction ? { ...a.playAction } : undefined,
        backwardToss: a.backwardToss
          ? {
              ...a.backwardToss,
              postTossWaypoints: a.backwardToss.postTossWaypoints
                ? a.backwardToss.postTossWaypoints.map((w) => ({ ...w }))
                : undefined,
              executed: false,
            }
          : undefined,
        optionPass: a.optionPass ? { ...a.optionPass, decidedRun: false } : undefined,
        lateralConfig: a.lateralConfig ? { ...a.lateralConfig, executed: false } : undefined,
        designedScrambleRead: a.designedScrambleRead
          ? {
              ...a.designedScrambleRead,
              scrambleWaypoints: a.designedScrambleRead.scrambleWaypoints.map((w) => ({ ...w })),
              evaluated: false,
              voidPlugged: false,
            }
          : undefined,
        fakeAction: a.fakeAction ? { ...a.fakeAction, triggered: false } : undefined,
        actionFamily: a.actionFamily,
        isSnapRecipient: a.isSnapRecipient,
        designatedMikeId: a.designatedMikeId,
        assignment: {
          ...a.assignment,
          waypoints: Array.isArray(a.assignment.waypoints)
            ? a.assignment.waypoints.map((w) => ({ ...w }))
            : [],
        },
        defAssignment: a.defAssignment
          ? {
              ...a.defAssignment,
              probabilityWeights: a.defAssignment.probabilityWeights
                ? a.defAssignment.probabilityWeights.map((opt) => ({ ...opt }))
                : undefined,
            }
          : undefined,
      };
    });

    const appliedDefDisguise = this.applyDefensivePsychologyAndTendencies(
      agents,
      stochasticNoise,
      fieldContext
    );

    const history: PlayTickSnapshot[] = [];
    let playTerminated = false;
    let termReason: PlayTickSnapshot['terminationReason'] = null;
    let finalTackledYards: number | null = null;
    let timeToThrowOrGapSec: number | null = null;
    let lastCompProb: number | null = null;
    let releasePocketIntegrity: number | null = null;
    let lastExoticEvent: PlayTickSnapshot['exoticEvent'] = null;

    const snapRecipientInit = agents.find((a) => a.side === 'OFF' && a.isSnapRecipient);
    const qbInit =
      snapRecipientInit ??
      agents.find((a) => a.side === 'OFF' && a.assignment.role === 'QB_DROP') ??
      agents.find((a) => a.side === 'OFF' && a.pos === 'QB');
    const rbCarrierInit =
      snapRecipientInit && snapRecipientInit.assignment.role === 'BALL_CARRIER'
        ? snapRecipientInit
        : agents.find((a) => a.side === 'OFF' && a.assignment.role === 'BALL_CARRIER');

    if (snapRecipientInit && Math.abs(snapRecipientInit.startX) > 0.85) {
      lastExoticEvent =
        snapRecipientInit.startX < 0 ? 'DIRECTIONAL_SNAP_LEFT' : 'DIRECTIONAL_SNAP_RIGHT';
    }

    const ballState: BallState = {
      x: rbCarrierInit ? rbCarrierInit.x : qbInit ? qbInit.x : 0,
      y: rbCarrierInit ? rbCarrierInit.y : qbInit ? qbInit.y : -4.5,
      z: 1.8,
      state: 'HELD',
      carrierId: rbCarrierInit ? rbCarrierInit.id : qbInit ? qbInit.id : null,
      targetReceiverId: null,
      isLateral: false,
      forwardPassThrown: false,
      completedPass: false,
      passerId: null,
      lateralCount: 0,
    };

    const hardTickCap = effectiveMaxTicks + 40;
    let postTermCounter = 0;
    for (let tick = 0; tick <= hardTickCap; tick++) {
      const timeSec = +(tick * this.dt).toFixed(2);
      // Honest off-axis directional shotgun snap handling risk (only applies when |startX| > 1.20y)
      if (
        tick === 1 &&
        !playTerminated &&
        stochasticNoise > 0 &&
        snapRecipientInit &&
        Math.abs(snapRecipientInit.startX) > 1.20
      ) {
        const offAxisExcess = Math.abs(snapRecipientInit.startX) - 0.85;
        const steepWideRisk = Math.max(0, offAxisExcess - 3.15) * 0.015;
        const badSnapProb = Math.min(0.06, Math.max(0, offAxisExcess - 0.35) * 0.0045 + steepWideRisk);
        if (badSnapProb > 0 && Math.random() < badSnapProb) {
          const defRec = Math.random() < 0.32;
          playTerminated = true;
          termReason = defRec ? 'FUMBLE_LOST' : 'FUMBLE_RECOVERED';
          finalTackledYards = +(snapRecipientInit.startY - 3.2).toFixed(2);
          ballState.state = 'DEAD';
          ballState.carrierId = null;
        }
      }
      if (tick >= effectiveMaxTicks && !playTerminated && ballState.state === 'HELD') {
        const activeCarrier = agents.find(
          (a) =>
            a.side === 'OFF' &&
            (a.id === ballState.carrierId || a.assignment.role === 'BALL_CARRIER')
        );
        if (activeCarrier && activeCarrier.assignment.role === 'BALL_CARRIER') {
          playTerminated = true;
          termReason = ballState.completedPass ? 'COMPLETE' : 'TACKLED';
          finalTackledYards = +activeCarrier.y.toFixed(2);
        }
      }

      const shouldStopNow =
        (stopOnTermination && playTerminated && postTermCounter >= postWhistleTicks) ||
        (tick >= effectiveMaxTicks && (playTerminated || ballState.state !== 'IN_FLIGHT')) ||
        tick >= hardTickCap;

      const shouldRecordTick = recordHistory || tick === 0 || shouldStopNow;

      if (shouldRecordTick || (ballState.state === 'HELD' && !ballState.completedPass)) {
        const metrics = this.evaluateFrameMetrics(
          agents,
          timeSec,
          playTerminated,
          termReason,
          finalTackledYards,
          ballState,
          releasePocketIntegrity,
          fieldContext
        );
        if (ballState.state === 'HELD' && !ballState.completedPass) {
          releasePocketIntegrity = metrics.pocketIntegrity;
        }

        if (shouldRecordTick) {
          history.push({
            tick,
            timeSec,
            agents: this.cloneAgentsForSnapshot(agents),
            pocketIntegrity: metrics.pocketIntegrity,
            trenchNetYards: metrics.trenchNetYards,
            expectedEpa: metrics.expectedEpa,
            epBefore: metrics.epBefore,
            epAfter: metrics.epAfter,
            isSuccessfulPlay: metrics.isSuccessfulPlay,
            isEpaSuccess: metrics.isEpaSuccess,
            isFirstDown: metrics.isFirstDown,
            down: metrics.down,
            distance: metrics.distance,
            yardLineToGoal: metrics.yardLineToGoal,
            playOver: playTerminated,
            terminationReason: termReason,
            carrierTackledYards: finalTackledYards,
            ball: { ...ballState },
            targetedReceiverId: ballState.targetReceiverId,
            timeToThrowOrGapSec,
            completionProbability: lastCompProb,
            exoticEvent: lastExoticEvent,
            appliedDefDisguise,
            phase:
              tick === 0
                ? 'PRE-SNAP'
                : (qbInit?.playAction?.enabled && timeSec < (qbInit.playAction.meshDurationSec ?? 1.25))
                ? 'PLAY_ACTION_MESH'
                : timeSec < 0.75
                ? 'TRENCH_INIT'
                : timeSec < 1.85
                ? 'POCKET_CLIMB'
                : 'CONCEPT_RESOLUTION',
          });
        }
      }

      if (shouldStopNow) {
        break;
      }

      if (tick < hardTickCap) {
        if (!playTerminated) {
          const stepResult = this.stepPhysics(
            agents,
            timeSec,
            stochasticNoise,
            ballState,
            fieldContext,
            maxFieldY
          );
          if (stepResult.timeToEventSec !== undefined && timeToThrowOrGapSec === null) {
            timeToThrowOrGapSec = stepResult.timeToEventSec;
          }
          if (stepResult.compProb !== undefined && stepResult.compProb !== null) {
            lastCompProb = stepResult.compProb;
          }
          if (stepResult.exoticEvent) {
            lastExoticEvent = stepResult.exoticEvent;
          }
          if (stepResult.terminated) {
            playTerminated = true;
            termReason = stepResult.reason;
            finalTackledYards = stepResult.tackledYards;
          }
        } else {
          postTermCounter++;
          // Play terminated early (Sack, Tackle, Complete, or Incomplete): physically decelerate players to halt
          for (const a of agents) {
            a.engagedWithId = null;
            a.isShedding = false;
            const spd = Math.hypot(a.vx, a.vy);
            if (spd > 0.05) {
              const brakeDv = Math.min(spd, 14.0 * this.dt);
              a.vx -= (a.vx / spd) * brakeDv;
              a.vy -= (a.vy / spd) * brakeDv;
              a.x = Math.max(-26.2, Math.min(26.2, a.x + a.vx * this.dt));
              a.y = Math.max(-12.0, Math.min(maxFieldY, a.y + a.vy * this.dt));
            } else {
              a.vx = 0;
              a.vy = 0;
            }
            a.fx = 0;
            a.fy = 0;
          }
          this.separateShoulderCylinders(agents, maxFieldY, null, false);
        }
      }
    }

    return history;
  }

  /**
   * High-throughput headless play simulation for Monte Carlo sweeps, evolutionary optimization,
   * and season simulation. Runs the exact same 20 Hz physics without allocating per-tick snapshot history
   * and exits immediately upon play termination.
   */
  public simulatePlayFast(
    initialAgents: SimAgent[],
    stochasticNoise = 0.0,
    fieldContext?: SimFieldContext
  ): PlayFastOutcome {
    const effectiveMaxTicks = fieldContext?.extendedMaxTicks ?? this.maxTicks;
    const maxFieldY = fieldContext?.yardLineToGoal
      ? Math.max(35.0, fieldContext.yardLineToGoal + 5.0)
      : 65.0;

    let readCounter = 1;
    const agents: SimAgent[] = initialAgents.map((a) => {
      const isRoute = a.side === 'OFF' && (a.assignment.role === 'ROUTE' || a.assignment.role === 'CHIP_RELEASE');
      const assignedRead = a.readOrder ?? (isRoute ? readCounter++ : undefined);
      const repBonus = stochasticNoise > 0 ? this.gaussianRandom() * 7.5 * stochasticNoise : 0;

      let initX = a.startX;
      let initY = a.startY;
      let initVx = a.vx ?? 0;
      let initVy = a.vy ?? 0;

      if (a.preSnapMotion?.enabled) {
        initX = a.preSnapMotion.snapX;
        initY = a.preSnapMotion.snapY;
        initVx = a.preSnapMotion.speed * a.preSnapMotion.dirX;
        initVy = a.preSnapMotion.speed * (a.preSnapMotion.dirY ?? 0);
      } else if (a.side === 'DEF' && a.defAssignment?.role === 'BRACKET_TOP') {
        const targetId = a.defAssignment.manTargetId;
        const explicitTarget = targetId ? initialAgents.find((o) => o.side === 'OFF' && o.id === targetId) : undefined;
        const autoStar =
          explicitTarget ??
          initialAgents
            .filter((o) => o.side === 'OFF' && ['WR', 'SL', 'TE'].includes(o.pos))
            .sort((u, v) => v.ratings.finesse + v.ratings.speed - (u.ratings.finesse + u.ratings.speed))[0];
        if (autoStar) {
          initX = Math.max(-18.5, Math.min(18.5, autoStar.startX * 0.62));
          initY = Math.max(10.5, a.startY);
        }
      } else if (a.side === 'DEF' && a.defAssignment?.manTargetId) {
        const assignedTarget = initialAgents.find((o) => o.id === a.defAssignment!.manTargetId);
        if (assignedTarget?.preSnapMotion?.enabled) {
          const m = assignedTarget.preSnapMotion;
          initX = a.startX + (m.snapX - assignedTarget.startX) * 0.65;
          initY = Math.max(1.8, a.startY);
          initVx = m.speed * m.dirX * 0.70;
        } else if (
          assignedTarget &&
          a.defAssignment.role === 'MAN_COV' &&
          Math.abs(a.startX - assignedTarget.startX) > 3.5
        ) {
          const insideShade = assignedTarget.startX >= 0 ? -0.65 : 0.65;
          initX = Math.max(-24.5, Math.min(24.5, assignedTarget.startX + insideShade));
        }
      }

      return {
        ...a,
        x: initX,
        y: initY,
        vx: initVx,
        vy: initVy,
        fx: 0,
        fy: 0,
        engagedWithId: null,
        leverageScore: 0,
        readOrder: assignedRead,
        facingAngle: a.side === 'OFF' ? Math.PI / 2 : -Math.PI / 2,
        engagedDuration: 0,
        shedCooldown: 0,
        recoveryDelay: 0,
        tackleContactTicks: 0,
        stallTicks: 0,
        isShedding: false,
        repBonus,
        leverageNoiseState: 0,
        rushProgress: 0,
        chosenLaneOffset: 0,
        caughtAtTimeSec: undefined,
        waypointOriginX: undefined,
        waypointOriginY: undefined,
        waypointResetTimeSec: undefined,
        ratings: { ...a.ratings },
        preSnapMotion: a.preSnapMotion ? { ...a.preSnapMotion } : undefined,
        playAction: a.playAction ? { ...a.playAction } : undefined,
        backwardToss: a.backwardToss
          ? {
              ...a.backwardToss,
              postTossWaypoints: a.backwardToss.postTossWaypoints
                ? a.backwardToss.postTossWaypoints.map((w) => ({ ...w }))
                : undefined,
              executed: false,
            }
          : undefined,
        optionPass: a.optionPass ? { ...a.optionPass, decidedRun: false } : undefined,
        lateralConfig: a.lateralConfig ? { ...a.lateralConfig, executed: false } : undefined,
        designedScrambleRead: a.designedScrambleRead
          ? {
              ...a.designedScrambleRead,
              scrambleWaypoints: a.designedScrambleRead.scrambleWaypoints.map((w) => ({ ...w })),
              evaluated: false,
              voidPlugged: false,
            }
          : undefined,
        fakeAction: a.fakeAction ? { ...a.fakeAction, triggered: false } : undefined,
        assignment: {
          ...a.assignment,
          waypoints: Array.isArray(a.assignment.waypoints)
            ? a.assignment.waypoints.map((w) => ({ ...w }))
            : [],
        },
        defAssignment: a.defAssignment
          ? {
              ...a.defAssignment,
              probabilityWeights: a.defAssignment.probabilityWeights
                ? a.defAssignment.probabilityWeights.map((opt) => ({ ...opt }))
                : undefined,
            }
          : undefined,
      };
    });

    const appliedDefDisguise = this.applyDefensivePsychologyAndTendencies(
      agents,
      stochasticNoise,
      fieldContext
    );

    const olPosSet = new Set(['LT', 'LG', 'C', 'RG', 'RT']);
    const wrPosSet = new Set(['WR', 'WR1', 'WR2', 'SL', 'SLOT']);
    const dbPosSet = new Set(['CB', 'CB1', 'CB2', 'NCB', 'NI', 'NB', 'FS', 'SS', 'DB']);

    let cushionSum = 0;
    let cushionN = 0;
    for (const r of agents) {
      if (r.side !== 'OFF' || !wrPosSet.has(r.pos.toUpperCase())) continue;
      if (r.assignment.role !== 'ROUTE' && r.assignment.role !== 'CHIP_RELEASE') continue;
      let minAlignedD = 99;
      let minAnyDbD = 99;
      for (const d of agents) {
        if (d.side !== 'DEF' || !dbPosSet.has(d.pos.toUpperCase()) || d.y <= r.y) continue;
        const dist = Math.hypot(d.x - r.x, d.y - r.y);
        if (dist < minAnyDbD) minAnyDbD = dist;
        if (Math.abs(d.x - r.x) <= 5.5 && dist < minAlignedD) minAlignedD = dist;
      }
      const c = minAlignedD < 99 ? minAlignedD : minAnyDbD;
      if (c < 99) {
        cushionSum += c;
        cushionN++;
      }
    }
    const preSnapCushionYds = cushionN > 0 ? +(cushionSum / cushionN).toFixed(3) : null;

    const snapRecipientInit = agents.find((a) => a.side === 'OFF' && a.isSnapRecipient);
    const qbInit =
      snapRecipientInit ??
      agents.find((a) => a.side === 'OFF' && a.assignment.role === 'QB_DROP') ??
      agents.find((a) => a.side === 'OFF' && a.pos === 'QB');
    const rbCarrierInit =
      snapRecipientInit && snapRecipientInit.assignment.role === 'BALL_CARRIER'
        ? snapRecipientInit
        : agents.find((a) => a.side === 'OFF' && a.assignment.role === 'BALL_CARRIER');
    const isRunInit = Boolean(rbCarrierInit) && !qbInit?.playAction?.enabled;

    let lastExoticEvent: PlayTickSnapshot['exoticEvent'] = null;
    if (snapRecipientInit && Math.abs(snapRecipientInit.startX) > 0.85) {
      lastExoticEvent =
        snapRecipientInit.startX < 0 ? 'DIRECTIONAL_SNAP_LEFT' : 'DIRECTIONAL_SNAP_RIGHT';
    }

    const ballState: BallState = {
      x: rbCarrierInit ? rbCarrierInit.x : qbInit ? qbInit.x : 0,
      y: rbCarrierInit ? rbCarrierInit.y : qbInit ? qbInit.y : -4.5,
      z: 1.8,
      state: 'HELD',
      carrierId: rbCarrierInit ? rbCarrierInit.id : qbInit ? qbInit.id : null,
      targetReceiverId: null,
      isLateral: false,
      forwardPassThrown: false,
      completedPass: false,
      passerId: null,
      lateralCount: 0,
    };

    let playTerminated = false;
    let termReason: PlayTickSnapshot['terminationReason'] = null;
    let finalTackledYards: number | null = null;
    let releasePocketIntegrity: number | null = null;
    let minPocketIntegrity = 100;
    let timeToPressureSec: number | null = null;
    let timeToThrowSec: number | null = null;
    let ballFlightDurationSec: number | null = null;
    let airYards: number | null = null;
    let separationAtThrowYds: number | null = null;
    let separationAtArrivalYds: number | null = null;
    let pressuredAtRelease = false;
    let scrambled = false;
    let rushYardsToFirstContact: number | null = null;
    let olEngagedTicks = 0;
    let olTotalTicks = 0;
    let passLaunched = false;
    let passArrived = false;
    let finalTick = 0;
    let finalTimeSec = 0;

    const hardTickCap = effectiveMaxTicks + 40;
    for (let tick = 0; tick <= hardTickCap; tick++) {
      const timeSec = +(tick * this.dt).toFixed(2);
      finalTick = tick;
      finalTimeSec = timeSec;

      if (
        tick === 1 &&
        !playTerminated &&
        stochasticNoise > 0 &&
        snapRecipientInit &&
        Math.abs(snapRecipientInit.startX) > 1.20
      ) {
        const offAxisExcess = Math.abs(snapRecipientInit.startX) - 0.85;
        const steepWideRisk = Math.max(0, offAxisExcess - 3.15) * 0.015;
        const badSnapProb = Math.min(0.06, Math.max(0, offAxisExcess - 0.35) * 0.0045 + steepWideRisk);
        if (badSnapProb > 0 && Math.random() < badSnapProb) {
          const defRec = Math.random() < 0.32;
          playTerminated = true;
          termReason = defRec ? 'FUMBLE_LOST' : 'FUMBLE_RECOVERED';
          finalTackledYards = +(snapRecipientInit.startY - 3.2).toFixed(2);
          ballState.state = 'DEAD';
          ballState.carrierId = null;
        }
      }

      if (tick >= effectiveMaxTicks && !playTerminated && ballState.state === 'HELD') {
        const activeCarrier = agents.find(
          (a) =>
            a.side === 'OFF' &&
            (a.id === ballState.carrierId || a.assignment.role === 'BALL_CARRIER')
        );
        if (activeCarrier && activeCarrier.assignment.role === 'BALL_CARRIER') {
          playTerminated = true;
          termReason = ballState.completedPass ? 'COMPLETE' : 'TACKLED';
          finalTackledYards = +activeCarrier.y.toFixed(2);
        }
      }

      if (ballState.state === 'HELD' && !ballState.completedPass && !isRunInit) {
        const m = this.evaluateFrameMetrics(
          agents,
          timeSec,
          playTerminated,
          termReason,
          finalTackledYards,
          ballState,
          releasePocketIntegrity,
          fieldContext
        );
        releasePocketIntegrity = m.pocketIntegrity;
        if (m.pocketIntegrity < minPocketIntegrity) minPocketIntegrity = m.pocketIntegrity;
        if (timeToPressureSec === null && timeSec >= 0.65 && (m.pocketIntegrity < 52 || termReason === 'SACK')) {
          timeToPressureSec = timeSec;
        }
      }

      if (timeSec <= 2.4 && !passLaunched) {
        for (const a of agents) {
          if (a.side === 'OFF' && olPosSet.has(a.pos)) {
            olTotalTicks++;
            if (a.engagedWithId) olEngagedTicks++;
          }
        }
      }

      if (isRunInit && rushYardsToFirstContact === null && ballState.carrierId) {
        const carrier = agents.find((a) => a.id === ballState.carrierId);
        if (carrier) {
          for (const d of agents) {
            if (d.side !== 'DEF') continue;
            if (Math.hypot(d.x - carrier.x, d.y - carrier.y) <= 1.4) {
              rushYardsToFirstContact = +carrier.y.toFixed(2);
              break;
            }
          }
        }
      }

      if (playTerminated || (tick >= effectiveMaxTicks && ballState.state !== 'IN_FLIGHT') || tick >= hardTickCap) {
        break;
      }

      const prevBallState = ballState.state;
      const stepResult = this.stepPhysics(
        agents,
        timeSec,
        stochasticNoise,
        ballState,
        fieldContext,
        maxFieldY
      );

      if (stepResult.exoticEvent) {
        lastExoticEvent = stepResult.exoticEvent;
        if (stepResult.exoticEvent === 'QB_SCRAMBLE' || stepResult.exoticEvent === 'DESIGNED_SCRAMBLE_READ3') {
          scrambled = true;
        }
      }

      if (!passLaunched && ballState.state === 'IN_FLIGHT' && !ballState.isLateral && prevBallState !== 'IN_FLIGHT') {
        passLaunched = true;
        timeToThrowSec = +(timeSec + this.dt).toFixed(2);
        ballFlightDurationSec = ballState.flightDurationSec ?? null;
        pressuredAtRelease = Boolean(ballState.pressuredAtRelease);
        const rec = agents.find((a) => a.id === ballState.targetReceiverId);
        airYards = ballState.targetY ?? (rec ? rec.y : null);
        if (rec) {
          let distAtThrow = 99;
          for (const d of agents) {
            if (d.side !== 'DEF') continue;
            const dist = Math.hypot(d.x - rec.x, d.y - rec.y);
            if (dist < distAtThrow) distAtThrow = dist;
          }
          if (distAtThrow < 99) separationAtThrowYds = +distAtThrow.toFixed(3);
        }
      }

      if (passLaunched && !passArrived && ballState.state !== 'IN_FLIGHT') {
        passArrived = true;
        const recArr = agents.find((a) => a.id === ballState.targetReceiverId);
        if (recArr) {
          let distAtArrival = 99;
          for (const d of agents) {
            if (d.side !== 'DEF') continue;
            const dist = Math.hypot(d.x - recArr.x, d.y - recArr.y);
            if (dist < distAtArrival) distAtArrival = dist;
          }
          if (distAtArrival < 99) separationAtArrivalYds = +distAtArrival.toFixed(3);
        }
      }

      if (stepResult.terminated) {
        playTerminated = true;
        termReason = stepResult.reason;
        finalTackledYards = stepResult.tackledYards;
        if (termReason === 'SACK') {
          minPocketIntegrity = 0;
          if (timeToPressureSec === null) timeToPressureSec = +(timeSec + this.dt).toFixed(2);
          if (timeToThrowSec === null) timeToThrowSec = +(timeSec + this.dt).toFixed(2);
        }
      }
    }

    const fallbackCarrier = agents.find(
      (a) => a.side === 'OFF' && (a.id === ballState.carrierId || a.assignment.role === 'BALL_CARRIER')
    );
    const yards =
      finalTackledYards ??
      (ballState.state === 'HELD' && fallbackCarrier ? +fallbackCarrier.y.toFixed(2) : 0);

    const metrics = this.evaluateFrameMetrics(
      agents,
      finalTimeSec,
      playTerminated,
      termReason,
      yards,
      ballState,
      releasePocketIntegrity,
      fieldContext
    );

    const sack = termReason === 'SACK';
    const intercepted = termReason === 'INTERCEPTION';
    const dpi = termReason === 'DPI';
    const completed =
      !scrambled &&
      !dpi &&
      (Boolean(ballState.completedPass) ||
        termReason === 'COMPLETE' ||
        ballState.state === 'CAUGHT') &&
      !intercepted &&
      !sack;
    const touchdown = termReason === 'TOUCHDOWN';
    const pressured = sack || minPocketIntegrity < 48 || pressuredAtRelease;
    const refAir = ballState.catchY ?? airYards;
    const yacYards = completed && refAir !== null ? +Math.max(0, yards - refAir).toFixed(2) : null;

    return {
      ticks: finalTick,
      timeSec: finalTimeSec,
      down: metrics.down,
      distance: metrics.distance,
      yardLineToGoal: metrics.yardLineToGoal,
      yards,
      airYards: airYards !== null ? +airYards.toFixed(2) : null,
      yacYards,
      epBefore: metrics.epBefore,
      epAfter: metrics.epAfter,
      epa: metrics.expectedEpa,
      isSuccessfulPlay: metrics.isSuccessfulPlay,
      isEpaSuccess: metrics.isEpaSuccess,
      isFirstDown: metrics.isFirstDown,
      terminationReason: termReason,
      completed,
      intercepted,
      dpi,
      sack,
      scrambled,
      touchdown,
      pressured,
      timeToThrowSec,
      timeToPressureSec,
      ballFlightDurationSec,
      minPocketIntegrity: +minPocketIntegrity.toFixed(1),
      separationAtThrowYds,
      separationAtArrivalYds,
      preSnapCushionYds,
      rushYardsToFirstContact,
      olEngagedRate: olTotalTicks > 0 ? +(olEngagedTicks / olTotalTicks).toFixed(4) : 0,
      exoticEvent: lastExoticEvent,
      appliedDefDisguise,
    };
  }

  /**
   * Pre-snap and post-snap defensive responsibility distributions, strength checks,
   * motion banjo/rock responses, safety shell disguise rotations, and simulated pressures.
   * Only randomizes when noiseAmp > 0 so deterministic single-frame probes stay repeatable.
   */
  private applyDefensivePsychologyAndTendencies(
    agents: SimAgent[],
    noiseAmp: number,
    fieldContext?: SimFieldContext
  ): string | null {
    if (noiseAmp <= 0) return null;

    const defs = agents.filter((a) => a.side === 'DEF');
    const offs = agents.filter((a) => a.side === 'OFF');
    const noiseScale = Math.min(1.0, noiseAmp);
    const tags: string[] = [];

    // 1. Sample explicit per-defender probabilityWeights if provided
    const motionAgent = offs.find((o) => o.preSnapMotion?.enabled);
    for (const def of defs) {
      const opts = def.defAssignment?.probabilityWeights;
      if (!opts || opts.length === 0) continue;
      const totalW = opts.reduce((s, o) => s + Math.max(0, o.weight), 0);
      if (totalW <= 0) continue;
      let pick = Math.random() * totalW;
      let chosen = opts[opts.length - 1];
      for (const o of opts) {
        pick -= Math.max(0, o.weight);
        if (pick <= 0) {
          chosen = o;
          break;
        }
      }
      def.defAssignment = {
        ...def.defAssignment!,
        role: chosen.role,
        targetX: chosen.targetX ?? def.defAssignment!.targetX,
        targetY: chosen.targetY ?? def.defAssignment!.targetY,
        gap: chosen.gap ?? def.defAssignment!.gap,
        stuntCrossTargetX: chosen.stuntCrossTargetX ?? def.defAssignment!.stuntCrossTargetX,
        manTargetId: chosen.manTargetId ?? def.defAssignment!.manTargetId,
      };
      if (chosen.role === 'MAN_COV' && chosen.manTargetId && motionAgent?.id === chosen.manTargetId) {
        const m = motionAgent.preSnapMotion!;
        def.x = def.startX + (m.snapX - motionAgent.startX) * 0.65;
        def.y = Math.max(1.8, def.startY);
        def.vx = m.speed * m.dirX * 0.70;
      }
    }

    // 2. Reactive Strength / Heavy-Surface Box Adjustment
    const isShortGoalLine =
      (fieldContext?.yardLineToGoal !== undefined && fieldContext.yardLineToGoal <= 7.0) ||
      defs.filter((d) => d.startY <= 2.2).length >= 7;

    let leftHeavy = 0;
    let rightHeavy = 0;
    for (const o of offs) {
      if (['TE', 'FB'].includes(o.pos) || (['LT', 'LG', 'RG', 'RT', 'T', 'G'].includes(o.pos) && Math.abs(o.startX) >= 4.0)) {
        if (o.startX < -2.2) leftHeavy++;
        else if (o.startX > 2.2) rightHeavy++;
      }
    }
    const surfaceBias = Math.sign(rightHeavy - leftHeavy);
    if (surfaceBias !== 0 && !isShortGoalLine) {
      for (const def of defs) {
        const da = def.defAssignment;
        if (!da || da.role === 'MAN_COV') continue;
        if (['MIKE', 'WILL', 'SAM', 'MLB', 'ILB', 'OLB'].includes(def.pos) || (def.pos === 'SS' && def.startY <= 6.5)) {
          const shiftX = surfaceBias * 0.45;
          def.x = Math.max(-10.0, Math.min(10.0, def.x + shiftX));
          if (['HOOK_CURL', 'READ_RUN_PASS', 'ROBBER'].includes(da.role)) {
            da.targetX += shiftX;
          }
        }
      }
    }

    // 3. Pre-Snap Motion Uncertainty (72% Trail vs 28% Man Banjo-Swap; 22% Zone Rock-and-Roll Buzz)
    if (motionAgent?.preSnapMotion?.enabled) {
      const m = motionAgent.preSnapMotion;
      const manFollower = defs.find((d) => d.defAssignment?.manTargetId === motionAgent.id);
      if (manFollower && Math.random() < 0.28 * noiseScale) {
        manFollower.x = manFollower.startX;
        manFollower.y = manFollower.startY;
        manFollower.vx = 0;
        manFollower.defAssignment = {
          ...manFollower.defAssignment!,
          role: 'CURL_FLAT',
          manTargetId: undefined,
          targetX: manFollower.startX,
          targetY: Math.max(4.5, manFollower.startY),
        };
        const swapHelper = defs.find(
          (d) =>
            d.id !== manFollower.id &&
            ['SS', 'FS', 'NI', 'CB1', 'CB2'].includes(d.pos) &&
            Math.sign(d.startX || 1) === Math.sign(m.snapX || -m.dirX || 1)
        );
        if (swapHelper?.defAssignment) {
          swapHelper.defAssignment.role = 'MAN_COV';
          swapHelper.defAssignment.manTargetId = motionAgent.id;
        }
        tags.push('MOTION_BANJO_SWAP');
      } else if (!manFollower && Math.random() < 0.22 * noiseScale) {
        const zoneSpinner = defs.find(
          (d) =>
            ['NI', 'SS', 'FS', 'OLB', 'WILL'].includes(d.pos) &&
            d.startY >= 2.0 &&
            d.startY <= 11.0 &&
            d.defAssignment &&
            !['BLITZ_A', 'CROSS_DOG', 'BLITZ_RUN_GAP'].includes(d.defAssignment.role)
        );
        if (zoneSpinner) {
          zoneSpinner.x = zoneSpinner.startX + (m.snapX - m.originX) * 0.45;
          zoneSpinner.vx = m.speed * m.dirX * 0.40;
          if (zoneSpinner.defAssignment) {
            zoneSpinner.defAssignment.targetX += Math.sign(m.dirX) * 4.5;
          }
          tags.push('ZONE_ROCK_MOTION');
        }
      }
    }

    // 4. Safety Shell Disguise & Post-Snap Rotation (keeps pre-snap tick-0 alignment disguised!)
    if (!isShortGoalLine) {
      const deepSafeties = defs.filter(
        (d) =>
          d.startY >= 7.0 &&
          d.defAssignment &&
          ['DEEP_HALF', 'QUARTERS_MATCH', 'DEEP_THIRD', 'DEEP_ZONE'].includes(d.defAssignment.role)
      );
      if (deepSafeties.length >= 2 && Math.random() < 0.26 * noiseScale) {
        const dropIdx = Math.random() < 0.5 ? 0 : 1;
        const dropper = deepSafeties[dropIdx];
        const postSafety = deepSafeties[1 - dropIdx];
        if (dropper.defAssignment && postSafety.defAssignment) {
          dropper.defAssignment.role = surfaceBias !== 0 && Math.sign(dropper.startX) === surfaceBias ? 'FORCE_ALLEY' : 'ROBBER';
          dropper.defAssignment.targetX = Math.max(-7.5, Math.min(7.5, dropper.startX * 0.65));
          dropper.defAssignment.targetY = dropper.defAssignment.role === 'FORCE_ALLEY' ? 3.5 : 5.5;
          postSafety.defAssignment.role = 'DEEP_THIRD';
          postSafety.defAssignment.targetX = 0.0;
          postSafety.defAssignment.targetY = 16.5;
          tags.push('2HIGH_SPIN_1HIGH');
        }
      } else if (deepSafeties.length === 1 && Math.random() < 0.22 * noiseScale) {
        const postSafety = deepSafeties[0];
        const offSafety = defs.find(
          (d) =>
            d.id !== postSafety.id &&
            ['SS', 'FS', 'NI'].includes(d.pos) &&
            d.startY >= 3.0 &&
            d.startY < 7.0 &&
            d.defAssignment &&
            !['BLITZ_EDGE_CRASH', 'BLITZ_A', 'CROSS_DOG'].includes(d.defAssignment.role)
        );
        if (offSafety?.defAssignment && postSafety.defAssignment) {
          const postSide = offSafety.startX >= 0 ? -1 : 1;
          postSafety.defAssignment.role = 'DEEP_HALF';
          postSafety.defAssignment.targetX = postSide * 9.5;
          postSafety.defAssignment.targetY = 13.5;
          offSafety.defAssignment.role = 'DEEP_HALF';
          offSafety.defAssignment.targetX = -postSide * 9.5;
          offSafety.defAssignment.targetY = 13.5;
          tags.push('1HIGH_INVERT_2HIGH');
        }
      }

      // 5. Simulated Pressure / Mug-and-Drop Creeper Exchange & Edge Spill vs Contain Distribution
      const boxBlitzers = defs.filter(
        (d) =>
          d.defAssignment &&
          ['BLITZ_A', 'CROSS_DOG', 'BLITZ_RUN_GAP'].includes(d.defAssignment.role) &&
          ['MIKE', 'WILL', 'SAM', 'MLB', 'ILB', 'OLB', 'NI'].includes(d.pos)
      );
      const hookLbs = defs.filter(
        (d) =>
          d.defAssignment &&
          ['HOOK_CURL', 'READ_RUN_PASS', 'CURL_FLAT'].includes(d.defAssignment.role) &&
          ['MIKE', 'WILL', 'SAM', 'MLB', 'ILB', 'OLB'].includes(d.pos)
      );
      if (boxBlitzers.length >= 1 && Math.random() < 0.16 * noiseScale) {
        const bailer = boxBlitzers[Math.floor(Math.random() * boxBlitzers.length)];
        if (bailer.defAssignment) {
          bailer.defAssignment.role = 'HOOK_CURL';
          bailer.defAssignment.stuntCrossTargetX = undefined;
          bailer.defAssignment.targetX = bailer.startX * 1.15;
          bailer.defAssignment.targetY = 5.2;
          if (hookLbs.length > 0 && hookLbs[0].defAssignment) {
            hookLbs[0].defAssignment.role = Math.random() < 0.5 ? 'BLITZ_A' : 'BLITZ_RUN_GAP';
            hookLbs[0].defAssignment.targetX = hookLbs[0].startX * 0.4;
            hookLbs[0].defAssignment.targetY = -4.0;
          }
          tags.push('SIM_PRESSURE_CREEPER');
        }
      } else if (boxBlitzers.length === 0 && hookLbs.length >= 2 && Math.random() < 0.07 * noiseScale) {
        const adder = hookLbs[Math.floor(Math.random() * hookLbs.length)];
        if (adder.defAssignment) {
          adder.defAssignment.role = Math.random() < 0.5 ? 'BLITZ_A' : 'BLITZ_RUN_GAP';
          adder.defAssignment.targetX = adder.startX >= 0 ? 0.9 : -0.9;
          adder.defAssignment.targetY = -4.2;
          tags.push('LATE_LB_PRESSURE');
        }
      }

      for (const edge of defs) {
        if (
          edge.defAssignment &&
          (edge.defAssignment.role === 'CONTAIN_EDGE' || edge.defAssignment.role === 'SPILL') &&
          Math.random() < 0.20 * noiseScale
        ) {
          edge.defAssignment.role =
            edge.defAssignment.role === 'CONTAIN_EDGE' ? 'SPILL' : 'CONTAIN_EDGE';
        }
      }
    }

    return tags.length > 0 ? tags.join('|') : null;
  }

  private stepPhysics(
    agents: SimAgent[],
    timeSec: number,
    noiseAmp: number,
    ballState: BallState,
    fieldContext?: SimFieldContext,
    maxFieldY = 35.0
  ): {
    terminated: boolean;
    reason: PlayTickSnapshot['terminationReason'];
    tackledYards: number | null;
    timeToEventSec?: number;
    compProb?: number | null;
    exoticEvent?: PlayTickSnapshot['exoticEvent'];
  } {
    // Record pre-tick engagement & velocities so EVERY unengaged frame (including early returns) obeys <= 1.46G
    const prevEngagedMap = new Map<string, string | null>();
    const preTickVelMap = new Map<string, { vx: number; vy: number }>();
    for (const a of agents) {
      prevEngagedMap.set(a.id, a.engagedWithId);
      preTickVelMap.set(a.id, { vx: a.vx, vy: a.vy });
    }
    const fakeTriggerCandidate = agents.find(
      (a) =>
        a.side === 'OFF' &&
        a.fakeAction?.enabled &&
        !a.fakeAction.triggered &&
        timeSec >= a.fakeAction.fakeStartSec &&
        (a.assignment.role === 'BALL_CARRIER' || a.assignment.role === 'QB_DROP' || a.isSnapRecipient)
    );
    const res = this.stepPhysicsCore(
      agents,
      timeSec,
      noiseAmp,
      ballState,
      prevEngagedMap,
      fieldContext,
      maxFieldY
    );
    this.clampUnengagedBiomechanics(agents, preTickVelMap, prevEngagedMap);
    if (fakeTriggerCandidate?.fakeAction) {
      fakeTriggerCandidate.fakeAction.triggered = true;
      if (!res.exoticEvent) {
        return { ...res, exoticEvent: 'FAKE_PITCH_EXCHANGE' };
      }
    }
    return res;
  }

  private separateShoulderCylinders(
    agents: SimAgent[],
    maxFieldY: number,
    ballCarrier: SimAgent | null | undefined,
    deflectCarrier = true
  ): void {
    // Multi-pass shoulder-cylinder relaxation guarantees zero body-stacking across active and post-whistle ticks
    for (let pass = 0; pass < 3; pass++) {
      for (let i = 0; i < agents.length; i++) {
        for (let j = i + 1; j < agents.length; j++) {
          const a = agents[i];
          const b = agents[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const d = Math.hypot(dx, dy);
          const mutuallyEngaged = a.engagedWithId === b.id || b.engagedWithId === a.id;
          // BDB 2027 10 Hz: engaged opposing OL-DL torsos overlap down to ~0.50y (p10=0.496y) on dip/rip bends
          const minSep = a.side === b.side ? 0.68 : mutuallyEngaged ? 0.50 : 0.62;
          if (d < minSep) {
            const overlap = (minSep - d) * 0.52;
            const ux = d > 1e-4 ? dx / d : i % 2 === 0 ? 1 : -1;
            const uy = d > 1e-4 ? dy / d : 0;
            a.x = Math.max(-26.2, Math.min(26.2, a.x - ux * overlap));
            a.y = Math.max(-12.0, Math.min(maxFieldY, a.y - uy * overlap));
            b.x = Math.max(-26.2, Math.min(26.2, b.x + ux * overlap));
            b.y = Math.max(-12.0, Math.min(maxFieldY, b.y + uy * overlap));

            if (deflectCarrier && pass === 0 && ballCarrier && (a.id === ballCarrier.id || b.id === ballCarrier.id)) {
              const other = a.id === ballCarrier.id ? b : a;
              const pushSign = a.id === ballCarrier.id ? -1 : 1;
              const targetBcVx = ballCarrier.vx * 0.85 + pushSign * ux * 0.8;
              const targetBcVy =
                other.side === 'DEF'
                  ? ballCarrier.vy * 0.85 + pushSign * uy * 0.7
                  : ballCarrier.vy;
              this.applyVelocityImpulse(ballCarrier, targetBcVx, targetBcVy, 14.5);
            }
          }
        }
      }
    }
  }

  private clampUnengagedBiomechanics(
    agents: SimAgent[],
    preTickVelMap: Map<string, { vx: number; vy: number }>,
    prevEngagedMap: Map<string, string | null>
  ): void {
    const maxUnengagedDv = 15.6 * this.dt; // <= 1.455G (strictly < 1.60G audit threshold)
    for (const a of agents) {
      if (a.engagedWithId || prevEngagedMap.get(a.id)) continue;
      const pre = preTickVelMap.get(a.id);
      if (!pre) continue;
      const dvx = a.vx - pre.vx;
      const dvy = a.vy - pre.vy;
      const dv = Math.hypot(dvx, dvy);
      if (dv > maxUnengagedDv) {
        const scale = maxUnengagedDv / dv;
        a.vx = pre.vx + dvx * scale;
        a.vy = pre.vy + dvy * scale;
      }
    }
  }

  private stepPhysicsCore(
    agents: SimAgent[],
    timeSec: number,
    noiseAmp: number,
    ballState: BallState,
    prevEngagedMap: Map<string, string | null>,
    fieldContext?: SimFieldContext,
    maxFieldY = 35.0
  ): {
    terminated: boolean;
    reason: PlayTickSnapshot['terminationReason'];
    tackledYards: number | null;
    timeToEventSec?: number;
    compProb?: number | null;
    exoticEvent?: PlayTickSnapshot['exoticEvent'];
  } {
    const offAgents = agents.filter((a) => a.side === 'OFF');
    const defAgents = agents.filter((a) => a.side === 'DEF');
    const qb =
      (ballState.carrierId
        ? offAgents.find((a) => a.id === ballState.carrierId && a.assignment.role === 'QB_DROP')
        : undefined) ??
      offAgents.find((a) => a.assignment.role === 'QB_DROP') ??
      offAgents.find((a) => a.isSnapRecipient) ??
      offAgents.find((a) => a.pos === 'QB');
    const ballCarrier = offAgents.find((a) => a.assignment.role === 'BALL_CARRIER');

    // Resolve active fake action (fake pitch/exchange/sweep) & defensive memory priming/anticipation state
    const fakeActor =
      (ballCarrier?.fakeAction?.enabled ? ballCarrier : undefined) ??
      (qb?.fakeAction?.enabled ? qb : undefined);
    const fakeCfg = fakeActor?.fakeAction;
    const fakeDecoy = fakeCfg ? offAgents.find((o) => o.id === fakeCfg.fakeTargetId) : undefined;
    const rawPrime = fakeCfg
      ? fieldContext?.defensiveMemory?.familyPriming?.[fakeCfg.family] ?? 0
      : 0;
    const prime = Math.max(-1.0, Math.min(1.0, rawPrime));
    const primeScale =
      prime >= 0 ? 0.78 + prime * 0.67 : Math.max(0.15, 0.78 + prime * 0.75);
    const activeFamily =
      fieldContext?.offenseActionFamily ??
      fakeActor?.actionFamily ??
      ballCarrier?.actionFamily ??
      qb?.actionFamily;
    const realAnticipation =
      !fakeCfg && activeFamily
        ? Math.max(0, Math.min(1, fieldContext?.defensiveMemory?.realPlayAnticipation?.[activeFamily] ?? 0))
        : 0;

    for (const a of agents) {
      // Clear active engagement flags at start of tick (re-established only if physical contact persists)
      a.engagedWithId = null;
      a.leverageScore *= 0.65;
      a.fx = 0;
      a.fy = 0;
      a.isShedding = false;
      if (a.shedCooldown && a.shedCooldown > 0) {
        a.shedCooldown = Math.max(0, a.shedCooldown - this.dt);
      }
      if (a.recoveryDelay && a.recoveryDelay > 0) {
        a.recoveryDelay = Math.max(0, a.recoveryDelay - this.dt);
      }
    }

    // Identify combo-climb partners sharing the same primary target so only ONE climbs and ONE overtakes
    const comboClimberDesignated = new Set<string>();
    const comboGroups = new Map<string, SimAgent[]>();
    for (const off of offAgents) {
      if (off.assignment.role === 'COMBO_CLIMB') {
        const tgt = this.resolveRunBlockTarget(off, defAgents, 'PRIMARY');
        if (tgt) {
          const grp = comboGroups.get(tgt.id) || [];
          grp.push(off);
          comboGroups.set(tgt.id, grp);
        }
      }
    }
    for (const [, grp] of comboGroups.entries()) {
      if (grp.length >= 2) {
        // Choose the blocker closer to the secondary LB target to be the climber; the other overtakes the DL
        const secTgt = this.resolveRunBlockTarget(grp[0], defAgents, 'SECONDARY');
        if (secTgt) {
          grp.sort(
            (a, b) =>
              Math.hypot(a.x - secTgt.x, a.y - secTgt.y) -
              Math.hypot(b.x - secTgt.x, b.y - secTgt.y)
          );
        }
        comboClimberDesignated.add(grp[0].id);
      } else if (grp.length === 1) {
        // Solo combo assignment ONLY climbs if no 1st-level down lineman is in his face (never abandon an unpartnered DT/3T!)
        const soloPrimary = this.resolveRunBlockTarget(grp[0], defAgents, 'PRIMARY');
        if (!soloPrimary || soloPrimary.startY > 2.2) {
          comboClimberDesignated.add(grp[0].id);
        }
      }
    }

    // 1. Compute desired velocity vector for each Offensive player based on Assignment
    for (const off of offAgents) {
      const asg = off.assignment;
      const { maxSpeedYps } = this.getPositionalKinematics(off);
      let goalX = off.x;
      let goalY = off.y;
      let locomotionMode: 'SPRINT' | 'FOOTWORK' = 'SPRINT';
      let speedCap = maxSpeedYps;

      switch (asg.role) {
        case 'QB_DROP': {
          locomotionMode = 'FOOTWORK';
          speedCap = Math.min(maxSpeedYps * 0.78, 6.0);
          const wp =
            asg.waypoints.length > 1 && !off.playAction?.enabled
              ? this.followWaypoints(off, timeSec, speedCap)
              : asg.waypoints[0] || { x: off.startX, y: -6.0 };
          goalX = wp.x;
          goalY = wp.y;

          if (off.playAction?.enabled && timeSec < off.playAction.meshDurationSec) {
            // QB rides mesh with the fake ball carrier behind center
            const fakeCarrier = offAgents.find((a) => a.id === off.playAction!.fakeCarrierId);
            if (fakeCarrier) {
              const fakeProgress = timeSec / Math.max(0.1, off.playAction.meshDurationSec);
              goalX = off.startX + (fakeCarrier.startX - off.startX) * 0.45 * fakeProgress;
              const meshGoalY = off.startY + (fakeCarrier.startY - off.startY) * 0.35 * fakeProgress;
              if (off.startY > -3.5) {
                // Under-center play-action rapidly reverses out to full mesh depth (~-4.5y) instead of stalling behind Center
                const ucDropProgress = Math.min(
                  1.0,
                  timeSec / Math.max(0.55, off.playAction.meshDurationSec * 0.65)
                );
                goalY = Math.min(meshGoalY, off.startY - 2.9 * ucDropProgress);
                locomotionMode = 'SPRINT';
                speedCap = maxSpeedYps * 0.85;
              } else {
                goalY = meshGoalY;
              }
            }
          } else if (off.playAction?.enabled && off.playAction.isBootleg) {
            // Bootleg rollout: sprint to final boot landmark outside after mesh
            locomotionMode = 'SPRINT';
            speedCap = maxSpeedYps * 0.95;
            const bootTarget = asg.waypoints[asg.waypoints.length - 1] || wp;
            goalX = bootTarget.x;
            goalY = bootTarget.y;
          } else if (!ballCarrier && timeSec >= 1.10) {
            let nearestThreat: SimAgent | null = null;
            let minThreatDist = 3.2;
            for (const d of defAgents) {
              if (d.y < 1.5) {
                const dist = Math.hypot(d.x - off.x, d.y - off.y);
                const effDist = prevEngagedMap.get(d.id) ? dist + 0.9 : dist;
                if (effDist < minThreatDist) {
                  minThreatDist = effDist;
                  nearestThreat = d;
                }
              }
            }
            if (nearestThreat) {
              // Slide away laterally and step up into clean pocket space if edge rush is behind QB
              const awayX = off.x >= nearestThreat.x ? 0.9 : -0.9;
              const stepUpY = nearestThreat.y <= off.y + 0.8 ? 0.8 : -0.2;
              goalX = Math.max(-4.5, Math.min(4.5, wp.x + awayX));
              goalY = Math.max(-8.0, Math.min(-3.2, wp.y + stepUpY));
            }
          }
          break;
        }

        case 'PASS_SET': {
          locomotionMode = 'FOOTWORK';
          const posUp = off.pos.toUpperCase();
          const isTackle = ['LT', 'RT', 'T', 'OT'].includes(posUp);
          const isGuard = ['LG', 'RG', 'G', 'OG'].includes(posUp);
          speedCap = Math.min(maxSpeedYps * (isTackle ? 0.78 : 0.68), isTackle ? 5.0 : 4.2);

          // On play-action plays, linemen punch low-hat briefly (0.25s) to sell the run without conceding pass-set anchor
          if (qb?.playAction?.enabled && timeSec < 0.25) {
            locomotionMode = 'SPRINT';
            speedCap = maxSpeedYps * 0.62;
            goalX = off.startX;
            goalY = off.startY + 0.14;
            break;
          }
          const offset = GAP_X_COORDS[asg.gapOrSet] || GAP_X_COORDS.VERTICAL_DEEP;
          const qbDepthRef = qb ? Math.min(-3.8, qb.y) : -4.8;
          // BDB 2027 unclamped pass-pro pocket horseshoe: OTs set deep (-4.8..-5.8y) to protect edge arc, IOL anchors compact early then yields smoothly
          const defaultSetDy =
            asg.gapOrSet === 'JUMP_SET'
              ? -1.25
              : isTackle
              ? Math.max(-5.8, Math.min(-4.4, qbDepthRef - 0.55 - off.startY))
              : isGuard
              ? Math.max(-4.1, Math.min(-3.1, qbDepthRef + 1.15 - off.startY))
              : Math.max(-3.9, Math.min(-3.0, qbDepthRef + 1.25 - off.startY));
          const setX = off.startX + offset.dx * (off.startX < 0 ? 1 : -1);
          const setY =
            off.startY +
            (asg.gapOrSet === 'VERTICAL_DEEP' || asg.gapOrSet === 'ANGLE_45' || asg.gapOrSet === 'JUMP_SET'
              ? defaultSetDy
              : offset.dy);

          const targetDef = this.resolveBlockerTarget(off, defAgents, prevEngagedMap);
          // Match BDB 2027 10 Hz early-to-late vertical kick curves:
          // T: -1.11y@1s, -3.40y@2s, -4.92y@3s | G: -0.66y@1s, -2.49y@2s, -3.85y@3s | C: -0.98y@1s, -2.64y@2s, -3.75y@3s
          const kickDepthRate = isTackle ? 1.38 : isGuard ? 0.86 : 1.02;
          const kickExp = isTackle ? 1.32 : isGuard ? 1.48 : 1.30;
          const desiredKickY = Math.max(setY, off.startY - kickDepthRate * Math.pow(Math.max(0, timeSec - 0.08), kickExp));
          if (targetDef && Math.hypot(targetDef.x - off.x, targetDef.y - off.y) < 7.2) {
            const biasShift =
              asg.leverage === 'INSIDE_OUT'
                ? -Math.sign(targetDef.x || 1) * 0.28
                : asg.leverage === 'OUTSIDE_IN'
                ? Math.sign(targetDef.x || 1) * 0.28
                : 0;
            // Mirror rusher laterally across realistic tackle arc width (+/-3.3y) or interior corridor (+/-2.4y)
            const maxMirrorSpan = isTackle ? 3.3 : 2.4;
            const lateralIntercept =
              targetDef.x > 0
                ? Math.min(targetDef.x + biasShift, off.startX + maxMirrorSpan)
                : Math.max(targetDef.x + biasShift, off.startX - maxMirrorSpan);
            goalX = lateralIntercept;
            const rusherLeadBuffer = isTackle ? 0.95 : 0.72;
            goalY =
              asg.gapOrSet === 'JUMP_SET'
                ? Math.min(off.startY + 0.10, Math.max(setY, targetDef.y - 0.78))
                : Math.min(off.startY - 0.12, Math.max(setY, Math.min(desiredKickY, targetDef.y - rusherLeadBuffer)));
          } else {
            goalX = setX;
            goalY = desiredKickY;
          }
          break;
        }

        case 'MAN_BLOCK': {
          const isPassOrPaMan = !ballCarrier || Boolean(qb?.playAction?.enabled);
          if (isPassOrPaMan) {
            locomotionMode = 'FOOTWORK';
            speedCap = Math.min(maxSpeedYps * 0.68, 4.8);
          }
          const targetDef = this.resolveRunBlockTarget(off, defAgents, 'PRIMARY');
          if (targetDef) {
            const biasShift =
              asg.leverage === 'INSIDE_OUT'
                ? -0.25
                : asg.leverage === 'OUTSIDE_IN'
                ? 0.25
                : 0;
            goalX = targetDef.x + biasShift;
            goalY = isPassOrPaMan ? Math.min(0.15, targetDef.y - 0.30) : targetDef.y - 0.30;
          }
          break;
        }

        case 'COMBO_CLIMB': {
          const primaryDef = this.resolveRunBlockTarget(off, defAgents, 'PRIMARY');
          const secondaryDef = this.resolveRunBlockTarget(off, defAgents, 'SECONDARY');
          const isDesignatedClimber = comboClimberDesignated.has(off.id);
          const partnerControlsPrimary = Boolean(
            primaryDef &&
              prevEngagedMap.get(primaryDef.id) &&
              prevEngagedMap.get(primaryDef.id) !== off.id
          );
          const climbTriggerSec = partnerControlsPrimary
            ? Math.max(0.32, asg.climbOrChipDelaySec * 0.68)
            : asg.climbOrChipDelaySec;
          const climbing =
            timeSec >= climbTriggerSec &&
            isDesignatedClimber &&
            secondaryDef !== null;

          const targetDef = climbing ? secondaryDef : primaryDef || secondaryDef;
          if (targetDef) {
            goalX = targetDef.x + targetDef.vx * (climbing ? 0.28 : 0.18);
            goalY = targetDef.y - (climbing ? 0.15 : 0.25);
          }
          break;
        }

        case 'GAP_ZONE': {
          const gapCoord = GAP_X_COORDS[asg.gapOrSet] || GAP_X_COORDS.B_RIGHT;
          const reachDir = Math.sign(gapCoord.dx - off.startX) || (asg.leverage === 'OUTSIDE_IN' ? -1 : 1);
          const isPlayActionHinge = Boolean(qb?.playAction?.enabled);
          if (timeSec < (isPlayActionHinge ? 0.30 : 0.48)) {
            // Authentic lateral zone bucket/reach step (BDB 2027 run |dx| ~1.2y@1s, ~2.1y@1.5s)
            goalX = off.startX + reachDir * (isPlayActionHinge ? 0.80 : 2.05);
            goalY = isPlayActionHinge ? Math.min(0.15, off.startY + 0.25) : off.startY + 0.55;
          } else {
            const nearestInSector = this.findNearestDefenderNear(
              defAgents,
              off.x + reachDir * 0.85,
              off.y + 0.70,
              3.0
            );
            if (isPlayActionHinge) {
              // Play-action hinge: anchor pass-pro wall strictly behind/at LOS (never illegal man downfield)
              if (nearestInSector) {
                goalX = nearestInSector.x + reachDir * 0.20;
                goalY = Math.min(0.45, nearestInSector.y - 0.25);
              } else {
                goalX = off.startX + reachDir * 0.45;
                goalY = Math.max(-1.05, off.startY - 0.35);
              }
            } else if (nearestInSector) {
              // Overtake play-side shoulder cleanly to create outside/cutback daylight lane (Outside Zone reach)
              goalX = nearestInSector.x + reachDir * 0.62;
              goalY = nearestInSector.y - 0.12;
            } else {
              goalX = off.x + reachDir * 1.4;
              goalY = off.y + 1.5;
            }
          }
          break;
        }

        case 'PULL_LEAD':
        case 'PULL_TRAP': {
          // Only cross-line pullers (lateral waypoint span >= 1.8y) execute open-step pull behind center;
          // short-kickout TE/FB trap blocks engage immediately on LOS!
          const isTruePull = asg.waypoints.some((w) => Math.abs(w.x - off.startX) >= 1.80);
          if (isTruePull && timeSec < 0.38) {
            locomotionMode = 'FOOTWORK';
            speedCap = Math.min(maxSpeedYps * 0.95, 6.2);
          }
          const wpTarget = this.followWaypoints(off, isTruePull ? timeSec + 0.14 : timeSec, maxSpeedYps * 0.98);
          // Only look to kick out / lead block once a true puller clears the center/guard exchange
          const clearedTrenchExchange = !isTruePull || (timeSec > 0.36 && Math.abs(off.x - off.startX) > 1.30);
          if (clearedTrenchExchange) {
            const explicitTgt = asg.primaryTargetId
              ? defAgents.find((d) => d.id === asg.primaryTargetId)
              : null;
            // Prioritize explicit target if near, or nearest UNBLOCKED defender in the alley/hole
            let kickTarget: SimAgent | null = null;
            if (explicitTgt && Math.hypot(explicitTgt.x - off.x, explicitTgt.y - off.y) < 3.4) {
              kickTarget = explicitTgt;
            } else {
              const unblockedDefs = defAgents.filter(
                (d) => !prevEngagedMap.get(d.id) && d.y >= -1.2 && d.y <= 5.0
              );
              kickTarget = this.findNearestDefenderNear(
                unblockedDefs,
                off.x,
                off.y + 0.6,
                asg.role === 'PULL_TRAP' ? 2.6 : 3.2
              );
            }
            if (kickTarget) {
              goalX = kickTarget.x + kickTarget.vx * 0.15;
              goalY = kickTarget.y - 0.20;
            } else {
              goalX = wpTarget.x;
              goalY = wpTarget.y;
            }
          } else {
            goalX = wpTarget.x;
            goalY = wpTarget.y;
          }
          break;
        }

        case 'CHIP_RELEASE': {
          if (
            ballState.state === 'IN_FLIGHT' &&
            ballState.targetReceiverId === off.id &&
            ballState.targetX !== undefined &&
            ballState.targetY !== undefined
          ) {
            goalX = ballState.targetX;
            goalY = ballState.targetY;
          } else if (timeSec < asg.climbOrChipDelaySec) {
            const chipDef =
              defAgents.find((d) => d.id === asg.primaryTargetId) ||
              this.findNearestDefenderNear(defAgents, off.x, 0.4, 3.2);
            if (chipDef) {
              goalX = chipDef.x;
              goalY = chipDef.y - 0.2;
            }
          } else {
            const wp = this.followWaypoints(
              off,
              timeSec - asg.climbOrChipDelaySec,
              maxSpeedYps
            );
            goalX = wp.x;
            goalY = wp.y;
          }
          break;
        }

        case 'MAX_PROTECT_SCAN': {
          locomotionMode = 'FOOTWORK';

          // On play-action plays where RB is fake carrier, execute mesh run track first
          if (qb?.playAction?.enabled && off.id === qb.playAction.fakeCarrierId && timeSec < (qb.playAction.meshDurationSec ?? 1.25) + 0.20 && asg.waypoints.length > 0) {
            locomotionMode = 'SPRINT';
            const wp = this.followWaypoints(off, timeSec, maxSpeedYps * 0.85);
            goalX = wp.x;
            goalY = wp.y;
            break;
          }

          const qbRef = qb || offAgents[0];
          const coverageRoles = [
            'HOOK_CURL',
            'CURL_FLAT',
            'DEEP_ZONE',
            'DEEP_THIRD',
            'DEEP_HALF',
            'QUARTERS_MATCH',
            'ROBBER',
          ];
          const designatedMike = asg.primaryTargetId || off.designatedMikeId || qbRef.designatedMikeId;
          // Scan for unblocked rushers or declared blitzers actively attacking the pocket
          const urgentThreats = defAgents
            .filter((d) => {
              if (d.defAssignment && coverageRoles.includes(d.defAssignment.role)) return false;
              if (d.defAssignment?.role === 'MAN_COV' && d.y > 1.2) return false;
              const isDeclared = d.id === designatedMike || d.id === asg.secondaryTargetId;
              const isActiveBlitzThreat =
                d.defAssignment &&
                ['BLITZ_A', 'BLITZ_EDGE', 'BLITZ_RUN_GAP', 'CROSS_DOG', 'BLITZ_EDGE_CRASH', 'RUSH_GAP', 'CONTAIN_EDGE'].includes(
                  d.defAssignment.role
                ) &&
                Math.abs(d.x - qbRef.x) <= 6.5;
              const maxScanDepth = isDeclared || isActiveBlitzThreat ? 4.8 : 2.2;
              if (d.y > maxScanDepth || d.y < -6.5) return false;
              const isHeld = prevEngagedMap.get(d.id) && d.leverageScore < 0.18;
              return !isHeld;
            })
            .sort((a, b) => {
              // Priority 0: Any genuinely UNBLOCKED active blitzer crashing the pocket (fixes SS edge blitz free-run!)
              const isUnblockedBlitz = (d: SimAgent) => {
                const r = d.defAssignment?.role ?? '';
                const blitzRole = ['BLITZ_A', 'BLITZ_EDGE', 'BLITZ_RUN_GAP', 'CROSS_DOG', 'BLITZ_EDGE_CRASH'].includes(r);
                return blitzRole && !prevEngagedMap.get(d.id);
              };
              const aUB = isUnblockedBlitz(a);
              const bUB = isUnblockedBlitz(b);
              if (aUB && !bUB) return -1;
              if (bUB && !aUB) return 1;
              // Priority 1: Declared Mike / Primary Target (if actually rushing & unblocked)
              if (designatedMike) {
                if (a.id === designatedMike) return -1;
                if (b.id === designatedMike) return 1;
              }
              // Priority 2: Secondary Dual-Read Target (e.g. Will / Overhang blitzer)
              const secTgt = asg.secondaryTargetId;
              if (secTgt) {
                if (a.id === secTgt) return -1;
                if (b.id === secTgt) return 1;
              }
              return (
                Math.hypot(a.x - qbRef.x, a.y - qbRef.y) -
                Math.hypot(b.x - qbRef.x, b.y - qbRef.y)
              );
            });

          if (
            ballState.state === 'IN_FLIGHT' &&
            ballState.targetReceiverId === off.id &&
            ballState.targetX !== undefined &&
            ballState.targetY !== undefined
          ) {
            locomotionMode = 'SPRINT';
            goalX = ballState.targetX;
            goalY = ballState.targetY;
          } else if (urgentThreats.length > 0) {
            const threat = urgentThreats[0];
            const distToThreat = Math.hypot(threat.x - off.x, threat.y - off.y);
            locomotionMode = distToThreat > 1.8 ? 'SPRINT' : 'FOOTWORK';
            speedCap = maxSpeedYps * 0.96;
            goalX = threat.x * 0.80 + qbRef.x * 0.20;
            goalY = Math.max(qbRef.y + 0.9, Math.min(-0.2, threat.y - 0.45));
          } else if (timeSec >= 1.65 && asg.waypoints.length > 0) {
            // Check-release to outlet route if no blitzers threaten the pocket
            locomotionMode = 'SPRINT';
            const wp = this.followWaypoints(off, timeSec - 1.65, maxSpeedYps);
            goalX = wp.x;
            goalY = wp.y;
          } else {
            // Hold scan depth in the pocket in front of QB without clogging the OL trench
            goalX = off.startX;
            goalY = Math.min(-2.6, qbRef.y + 1.6);
          }
          break;
        }

        case 'BALL_CARRIER': {
          // Multi-Lane Daylight Vision (Bang / Bend / Bounce) with Gap Awareness & Open-Field YAC Evasion
          const baseWp = this.followWaypoints(off, timeSec, maxSpeedYps);
          const isPostCatchYac = Boolean(ballState.completedPass);
          const sinceCatchSec =
            isPostCatchYac && off.caughtAtTimeSec !== undefined
              ? timeSec - off.caughtAtTimeSec
              : 99;
          if (isPostCatchYac) {
            if (sinceCatchSec < 0.42) {
              // Realistic catch-tuck & hip-turn transition before reaching full YAC sprint speed
              const isVerticalStride = off.vy >= 3.5;
              speedCap = isVerticalStride
                ? Math.min(maxSpeedYps * 0.62, 5.7)
                : Math.min(maxSpeedYps * 0.42, 3.9);
            } else {
              // Ball-carrying stride tax vs unencumbered sprint (allows pursuing DBs realistic open-field closing angles)
              speedCap = maxSpeedYps * 0.92;
            }
          }
          const isReadingOptionPass = Boolean(
            off.optionPass?.enabled &&
              !off.optionPass.decidedRun &&
              !ballState.forwardPassThrown &&
              off.y <= 0.0
          );
          const inDaylightZone = isReadingOptionPass
            ? false
            : isPostCatchYac
            ? sinceCatchSec >= 0.55 && off.y < maxFieldY - 2.0 && fieldContext?.sidelineObjective !== 'STOP_CLOCK_OOB'
            : off.y > -3.8 && off.y < 8.0;

          if (inDaylightZone) {
            const visionSkill = Math.max(0.65, Math.min(1.22, 0.72 + (off.ratings.awareness - 70) * 0.014));
            const agilitySkill = Math.max(0.70, Math.min(1.22, 0.78 + (off.ratings.finesse - 75) * 0.013));
            const candidateOffsets = isPostCatchYac
              ? [-2.4, -1.2, 0.0, 1.2, 2.4]
              : [-2.8, -1.8, -0.9, 0.0, 0.9, 1.8, 2.8];
            let bestOffset = off.chosenLaneOffset || 0;
            let bestLaneScore = -999;

            for (const candOffset of candidateOffsets) {
              const candX = Math.max(-23.5, Math.min(23.5, baseWp.x + candOffset));
              const probeY = off.y + (isPostCatchYac ? 2.2 : 1.75);
              let minUnblockedDist = 9.0;
              let minBlockedDist = 9.0;
              let sealedCreaseBonus = 0;

              for (const d of defAgents) {
                if (d.y < off.y - 0.5) continue; // Ignore defenders already beaten behind the runner
                const dist = Math.hypot((d.x - candX) * 1.15, d.y - probeY);
                const isPinned = Boolean(prevEngagedMap.get(d.id) && d.leverageScore < 0.16);
                if (isPinned) {
                  if (dist < minBlockedDist) minBlockedDist = dist;
                  // High-vision runners avoid plowing directly into a blocked defender's torso (<0.95y)
                  // and instead slice through the open crease (1.05..2.35y) beside the sealed hip!
                  if (!isPostCatchYac && dist < 0.95) {
                    sealedCreaseBonus -= 1.35 * visionSkill;
                  } else if (!isPostCatchYac && dist >= 1.05 && dist <= 2.35) {
                    sealedCreaseBonus += 0.24 * visionSkill;
                  }
                } else {
                  if (dist < minUnblockedDist) minUnblockedDist = dist;
                }
              }

              // Prefer open daylight away from unblocked defenders, with agility-scaled lane switching
              const designPenalty = Math.abs(candOffset) * (isPostCatchYac ? 0.24 : 0.22);
              const hysteresisPenalty =
                (Math.abs(candOffset - (off.chosenLaneOffset || 0)) * 0.40) / agilitySkill;
              const score =
                minUnblockedDist * (1.48 * visionSkill) +
                minBlockedDist * 0.28 +
                Math.min(0.45, sealedCreaseBonus) -
                designPenalty -
                hysteresisPenalty;

              if (score > bestLaneScore) {
                bestLaneScore = score;
                bestOffset = candOffset;
              }
            }

            const blendAlpha = Math.min(0.50, 0.35 * agilitySkill);
            off.chosenLaneOffset =
              (off.chosenLaneOffset || 0) * (1 - blendAlpha) + bestOffset * blendAlpha;
            goalX = Math.max(-24.5, Math.min(24.5, baseWp.x + off.chosenLaneOffset));
            goalY = Math.max(off.y + 1.6, baseWp.y);
          } else {
            goalX = baseWp.x;
            goalY = baseWp.y;
          }
          break;
        }

        case 'ROUTE': {
          // If ball is in flight toward this receiver, adjust to catch point
          if (
            ballState.state === 'IN_FLIGHT' &&
            ballState.targetReceiverId === off.id &&
            ballState.targetX !== undefined &&
            ballState.targetY !== undefined
          ) {
            goalX = ballState.targetX;
            goalY = ballState.targetY;
          } else {
            const wp = this.followWaypoints(off, timeSec, maxSpeedYps);
            goalX = wp.x;
            goalY = wp.y;
            const lastWp = asg.waypoints[asg.waypoints.length - 1];
            if (
              lastWp &&
              timeSec > 0.6 &&
              Math.hypot(wp.x - lastWp.x, wp.y - lastWp.y) < 1e-4 &&
              Math.hypot(off.x - lastWp.x, off.y - lastWp.y) <= 1.8
            ) {
              locomotionMode = 'FOOTWORK';
            }
          }
          break;
        }
      }

      // Enforce NFL 1-yard ineligible downfield buffer for OL while a run-pass option remains live
      const hasPendingOptionPass =
        !ballState.forwardPassThrown &&
        offAgents.some(
          (o) =>
            o.optionPass?.enabled &&
            !o.optionPass.decidedRun &&
            o.y <= 0.0 &&
            timeSec <= o.optionPass.decisionWindowEndSec
        );
      if (hasPendingOptionPass && ['LT', 'LG', 'C', 'RG', 'RT'].includes(off.pos)) {
        goalY = Math.min(0.85, goalY);
      }

      // Honest off-axis directional shotgun snap gather beat (0.05s at +/-1.9y, scales up to 0.15s for wider snaps)
      if (off.isSnapRecipient && Math.abs(off.startX) > 0.85) {
        const gatherSec = Math.min(0.15, (Math.abs(off.startX) - 0.85) * 0.05);
        if (timeSec < gatherSec) {
          locomotionMode = 'FOOTWORK';
          speedCap = Math.min(speedCap, 2.0);
          goalX = off.startX;
          goalY = off.startY;
        }
      }

      // Honest offensive fake-sell physical cost (carrier flashes hands/hips toward decoy for 0.22s before accelerating)
      if (
        off.fakeAction?.enabled &&
        fakeDecoy &&
        timeSec >= off.fakeAction.fakeStartSec &&
        timeSec < off.fakeAction.fakeStartSec + 0.22
      ) {
        locomotionMode = 'FOOTWORK';
        speedCap = Math.min(speedCap, 4.3);
        goalX = off.x * 0.75 + fakeDecoy.x * 0.25;
        goalY = off.y * 0.80 + fakeDecoy.y * 0.20;
      }

      // 4-Minute Drill clock discipline: runner steers inside the numbers/sideline buffer
      if (asg.role === 'BALL_CARRIER' && fieldContext?.sidelineObjective === 'STAY_INBOUNDS') {
        goalX = Math.max(-21.0, Math.min(21.0, goalX));
      }

      this.steerAgentToward(off, goalX, goalY, speedCap, locomotionMode, Math.PI / 2, timeSec);
    }

    // 2. Steer Defenders (Pass Rush, Edge Contain, Reactive Zone Match, Man Cov)
    const activeSkillReceivers = offAgents.filter(
      (o) => o.assignment.role === 'ROUTE' || (o.assignment.role === 'CHIP_RELEASE' && timeSec >= o.assignment.climbOrChipDelaySec)
    );
    const runnerCrossedLos = ballCarrier ? ballCarrier.y > -0.2 : false;
    const optionPassThreatActive = Boolean(
      ballCarrier?.optionPass?.enabled &&
        !ballCarrier.optionPass.decidedRun &&
        ballCarrier.y <= -0.10 &&
        !ballState.forwardPassThrown
    );

    // Voronoi-Complete Zone Responsibility Partitioning
    const isZoneCoverageRole = (role?: string) =>
      role === 'DEEP_ZONE' ||
      role === 'DEEP_THIRD' ||
      role === 'DEEP_HALF' ||
      role === 'QUARTERS_MATCH' ||
      role === 'CURL_FLAT' ||
      role === 'HOOK_CURL' ||
      role === 'ROBBER' ||
      role === 'READ_RUN_PASS';

    const activeZoneDefenders = defAgents.filter(
      (d) => d.defAssignment && isZoneCoverageRole(d.defAssignment.role)
    );

    const receiverVoronoiOwner = new Map<string, SimAgent>();
    if (activeZoneDefenders.length > 0) {
      for (const rec of activeSkillReceivers) {
        let bestDef: SimAgent | null = null;
        let bestDistSq = Infinity;
        for (const zd of activeZoneDefenders) {
          const da = zd.defAssignment!;
          const dx = rec.x - da.targetX;
          const dy = rec.y - da.targetY;
          const distSq = dx * dx + dy * dy;
          if (distSq < bestDistSq) {
            bestDistSq = distSq;
            bestDef = zd;
          }
        }
        if (bestDef) {
          receiverVoronoiOwner.set(rec.id, bestDef);
        }
      }
    }

    // Quarterback-half Quarters/Match key map (outside-in #1/#2 threats by hash side)
    const leftMatchRecs = activeSkillReceivers
      .filter((r) => r.x < 0)
      .sort((a, b) => a.startX - b.startX);
    const rightMatchRecs = activeSkillReceivers
      .filter((r) => r.x >= 0)
      .sort((a, b) => b.startX - a.startX);

    for (const def of defAgents) {
      const { maxSpeedYps } = this.getPositionalKinematics(def);
      const da = def.defAssignment;
      const rushCarrier = ballCarrier || qb;
      let goalX = def.x;
      let goalY = def.y;
      let defLocomotion: 'SPRINT' | 'FOOTWORK' = 'SPRINT';

      const awrMod = (86 - def.ratings.awareness) * 0.008;
      const defFakeDur = fakeCfg ? Math.max(0.10, fakeCfg.fakeDurationSec * primeScale + awrMod) : 0;
      const inFakeWindow = Boolean(
        fakeCfg && fakeDecoy && timeSec >= fakeCfg.fakeStartSec && timeSec < fakeCfg.fakeStartSec + defFakeDur
      );
      const fakeRecoveryDur = 0.22 + Math.max(0, prime) * 0.28;
      const inFakeRecovery = Boolean(
        fakeCfg &&
          fakeDecoy &&
          !inFakeWindow &&
          timeSec >= fakeCfg.fakeStartSec + defFakeDur &&
          timeSec < fakeCfg.fakeStartSec + defFakeDur + fakeRecoveryDur
      );
      const fakePtX = fakeCfg?.fakeDirectionX ?? fakeDecoy?.x ?? 0;
      const fakePtY = fakeCfg?.fakeDirectionY ?? fakeDecoy?.y ?? -2.5;

      // When forward pass is in the air, coverage defenders react after realistic key/vision latency
      const elapsedPassFlight =
        ballState.state === 'IN_FLIGHT' && !ballState.isLateral
          ? timeSec - (ballState.throwTimeSec ?? timeSec)
          : -1;
      const isManRole = da?.role === 'MAN_COV';
      // Zone defenders read QB eyes/shoulder turn immediately (~0.12s); man defenders react to receiver eyes/hands (~0.22s)
      const passReactDelaySec = (isManRole ? 0.22 : 0.12) + (100 - def.ratings.awareness) * 0.0018;
      if (
        ballState.state === 'IN_FLIGHT' &&
        !ballState.isLateral &&
        ballState.targetX !== undefined &&
        ballState.targetY !== undefined &&
        elapsedPassFlight >= passReactDelaySec &&
        da &&
        !['RUSH_GAP', 'CONTAIN_EDGE', 'BLITZ_A', 'BLITZ_EDGE', 'BLITZ_RUN_GAP', 'CROSS_DOG', 'BLITZ_EDGE_CRASH', 'SPILL', 'FORCE_ALLEY'].includes(da.role) &&
        Math.hypot(def.x - ballState.targetX, def.y - ballState.targetY) <= 18.0
      ) {
        goalX = ballState.targetX;
        goalY = ballState.targetY;
        this.steerAgentToward(def, goalX, goalY, maxSpeedYps, 'SPRINT', -Math.PI / 2, timeSec);
        continue;
      }

      // Live Post-Catch YAC Pursuit: once a forward pass is caught, ALL 11 defenders converge on the receiver
      // using authentic intercept-angle geometry (scaled by defender awareness & pursuit speed)
      if (ballState.completedPass && ballCarrier) {
        const dist = Math.hypot(ballCarrier.x - def.x, ballCarrier.y - def.y);
        const isAheadOrLevel = def.y >= ballCarrier.y - 2.0;
        const leadSec = isAheadOrLevel
          ? Math.min(0.45, Math.max(0.05, dist / Math.max(6.5, maxSpeedYps * 1.05)))
          : Math.min(0.28, dist / 10.5);
        const awrAngleErr = (88 - def.ratings.awareness) * 0.008;
        const interceptX = Math.max(
          -25.5,
          Math.min(25.5, ballCarrier.x + ballCarrier.vx * (leadSec + awrAngleErr))
        );
        const interceptY = Math.max(
          ballCarrier.y - 0.25,
          ballCarrier.y + Math.max(0, ballCarrier.vy) * leadSec * 0.92
        );
        this.steerAgentToward(
          def,
          interceptX,
          interceptY,
          maxSpeedYps,
          dist > 1.1 ? 'SPRINT' : 'FOOTWORK',
          -Math.PI / 2,
          timeSec
        );
        continue;
      }

      if (!da) {
        if (rushCarrier) {
          goalX = rushCarrier.x;
          goalY = rushCarrier.y;
        }
      } else if (da.role === 'RUSH_GAP' || da.role === 'BLITZ_A') {
        // True Gap-Attack Discipline + Play-Action Run-Key Hesitation + T/E Stunt Crasher Support
        const gapX = da.gap && GAP_X_COORDS[da.gap] ? GAP_X_COORDS[da.gap].dx : da.targetX;
        const isRunPlay = Boolean(ballCarrier);
        const paDlKeyDur =
          !isRunPlay && qb?.playAction?.enabled && da.role === 'RUSH_GAP'
            ? Math.max(0.24, Math.min(0.44, 0.36 + (86 - def.ratings.awareness) * 0.006))
            : 0;
        if (paDlKeyDur > 0 && timeSec < paDlKeyDur) {
          // Play-action DL read step: hold gap leverage against low-hat run fake before converting to pass rush
          defLocomotion = 'FOOTWORK';
          const fakeX = qb?.playAction?.fakeGap ? GAP_X_COORDS[qb.playAction.fakeGap]?.dx ?? def.startX : def.startX;
          goalX = def.startX * 0.78 + fakeX * 0.22;
          goalY = Math.max(0.25, def.startY - 0.35);
        } else if (!isRunPlay && da.stuntCrossTargetX !== undefined && timeSec < 0.72 && def.y > -1.4) {
          // T/E or Interior Stunt Crasher: hard cross-face pick into adjacent gap
          defLocomotion = 'SPRINT';
          goalX = da.stuntCrossTargetX;
          goalY = -1.2;
        } else if (
          def.y > (isRunPlay ? -0.85 : -0.25) &&
          timeSec < (isRunPlay ? 0.58 : 0.34)
        ) {
          defLocomotion = 'SPRINT';
          goalX = gapX;
          goalY = isRunPlay ? -1.75 : -0.55;
        } else if (rushCarrier) {
          goalX = rushCarrier.x;
          goalY = rushCarrier.y;
        }
      } else if (da.role === 'BLITZ_RUN_GAP') {
        // Dedicated gap-shooting run blitz (e.g. Brian Flores A/B gap knife)
        // Sprints straight through the designated gap at 100% speed, completely ignoring run/pass fakes
        defLocomotion = 'SPRINT';
        if (def.y > -0.6) {
          goalX = da.targetX;
          goalY = da.targetY || -1.5;
        } else if (rushCarrier) {
          goalX = rushCarrier.x;
          goalY = rushCarrier.y;
        }
      } else if (da.role === 'CROSS_DOG') {
        // Brian Flores Double A-Gap Cross-Dog Stunt
        defLocomotion = 'SPRINT';
        const isLooper = da.stuntCrossTargetX !== undefined;
        if (isLooper && timeSec < 0.20) {
          defLocomotion = 'FOOTWORK';
          goalX = def.startX;
          goalY = def.startY;
        } else if (isLooper && def.y > -0.6) {
          goalX = da.stuntCrossTargetX ?? (da.targetX > 0 ? -0.8 : 0.8);
          goalY = -1.5;
        } else if (def.y > -0.6) {
          goalX = da.targetX;
          goalY = -1.5;
        } else if (rushCarrier) {
          goalX = rushCarrier.x;
          goalY = rushCarrier.y;
        }
      } else if (da.role === 'BLITZ_EDGE_CRASH') {
        // Edge blitzer / creeping safety crash (attack landmark first before flattening)
        defLocomotion = 'SPRINT';
        if (def.y > 0.0 && timeSec < 0.40) {
          goalX = da.targetX;
          goalY = Math.min(-0.8, da.targetY);
        } else if (rushCarrier) {
          goalX = rushCarrier.x;
          goalY = rushCarrier.y;
        }
      } else if (da.role === 'SPILL') {
        // Attack inside shoulder of pulling blocker/tight end to spill runs to perimeter
        defLocomotion = 'SPRINT';
        if (ballCarrier) {
          goalX = def.startX > 0 ? ballCarrier.x + 0.65 : ballCarrier.x - 0.65;
          goalY = Math.max(-0.6, ballCarrier.y + 0.15);
        } else if (rushCarrier) {
          goalX = rushCarrier.x;
          goalY = rushCarrier.y;
        }
      } else if (da.role === 'FORCE_ALLEY') {
        // Overhang / boundary safety playing outside-in force with closing pursuit angle on corner turns
        if (
          inFakeWindow &&
          (Math.sign(fakePtX || 1) === Math.sign(def.startX || 1) || Math.abs(fakePtX - def.x) <= 9.5)
        ) {
          defLocomotion = prime >= 0.15 ? 'SPRINT' : 'FOOTWORK';
          const sideSign = def.startX < 0 ? -1 : 1;
          goalX = fakePtX + sideSign * 1.1;
          goalY = Math.max(0.1, fakePtY + 1.0);
        } else if (ballCarrier) {
          if (inFakeRecovery) defLocomotion = 'FOOTWORK';
          const dist = Math.hypot(ballCarrier.x - def.x, ballCarrier.y - def.y);
          const leadSec = Math.min(0.55, dist / 9.5 + 0.12 * realAnticipation);
          const projX = ballCarrier.x + ballCarrier.vx * leadSec;
          const projY = ballCarrier.y + Math.max(0, ballCarrier.vy * leadSec * 0.75);
          const isLeftSide = def.startX < 0;
          const turningCorner = ballCarrier.vy > 2.0 && Math.abs(ballCarrier.x - def.x) < 2.6;
          if (turningCorner || ballCarrier.y > def.y - 0.5) {
            goalX = projX;
            goalY = projY;
          } else {
            const margin = ballCarrier.y > 1.5 ? 1.0 : 1.7;
            goalX = isLeftSide ? projX - margin : projX + margin;
            goalY = Math.max(-0.5, projY);
          }
        } else {
          if (inFakeRecovery) defLocomotion = 'FOOTWORK';
          goalX = da.targetX;
          goalY = da.targetY;
        }
      } else if (da.role === 'CONTAIN_EDGE' || da.role === 'BLITZ_EDGE') {
        const paEdgeKeyDur =
          !ballCarrier && qb?.playAction?.enabled
            ? Math.max(0.28, Math.min(0.50, (da.role === 'BLITZ_EDGE' ? 0.36 : 0.42) + (86 - def.ratings.awareness) * 0.006))
            : 0;
        const isEdgePauseOnPA = paEdgeKeyDur > 0 && timeSec < paEdgeKeyDur && def.y > 0.1;
        const isStuntLooper = !ballCarrier && da.stuntCrossTargetX !== undefined;
        if (isEdgePauseOnPA) {
          defLocomotion = 'FOOTWORK';
          goalX = def.startX * 0.94;
          goalY = Math.max(0.15, def.startY - 0.55);
        } else if (
          inFakeWindow &&
          fakeDecoy &&
          Math.sign(fakePtX || fakeDecoy.vx || 1) === Math.sign(def.startX || 1)
        ) {
          defLocomotion = prime >= 0.15 ? 'SPRINT' : 'FOOTWORK';
          goalX = def.startX + Math.sign(def.startX || 1) * (1.2 + Math.max(0, prime) * 1.5);
          goalY = Math.max(-0.4, fakePtY + 0.8);
        } else if (inFakeWindow && fakeDecoy) {
          // Backside contain edge honors fake toss/exchange: when PRIMED, squeezes slightly inside along the heel line
          // (letting OT wash him down on counter); when BURNED, holds firm outside contain!
          defLocomotion = 'FOOTWORK';
          const squeezeFrac = prime > 0 ? 0.16 * prime : 0.0;
          goalX = def.startX * (1 - squeezeFrac);
          goalY = Math.max(0.35, def.startY - (prime > 0 ? 0.20 : 0.65));
        } else if (isStuntLooper && timeSec < 0.24) {
          // T/E Twist Looper: one-beat outside hesitation to widen OT before looping inside crasher
          defLocomotion = 'FOOTWORK';
          goalX = def.startX + Math.sign(def.startX || 1) * 0.45;
          goalY = Math.max(0.1, def.startY - 0.5);
        } else if (isStuntLooper && def.y > -1.4 && timeSec < 1.15) {
          defLocomotion = 'SPRINT';
          goalX = da.stuntCrossTargetX!;
          goalY = -2.2;
        } else if (ballCarrier && ballCarrier.y < -0.5 && timeSec < 0.72) {
          if (inFakeRecovery) defLocomotion = 'FOOTWORK';
          // Read RB mesh at LOS: penetrate aggressively into C-gap backfield (-1.35y, matching BDB EDGE -0.96y@1s!)
          // while fighting across outside shoulder against wide perimeter sweeps/pin-pulls!
          const isSweepOutside =
            (def.startX > 0 && ballCarrier.vx > 2.0) || (def.startX < 0 && ballCarrier.vx < -2.0);
          if (isSweepOutside && timeSec >= 0.20 * (1 - 0.70 * realAnticipation)) {
            defLocomotion = inFakeRecovery ? 'FOOTWORK' : 'SPRINT';
            goalX =
              def.startX +
              Math.sign(def.startX) * (realAnticipation > 0.25 ? 2.1 + 1.2 * realAnticipation : 2.1);
            goalY = -0.35;
          } else {
            defLocomotion = inFakeRecovery ? 'FOOTWORK' : 'SPRINT';
            goalX = def.startX * 0.88;
            goalY = -1.45;
          }
        } else if (rushCarrier) {
          if (inFakeRecovery) defLocomotion = 'FOOTWORK';
          const isLeftSide = def.startX < 0;
          const sideSign = isLeftSide ? -1 : 1;
          // True NFL Edge Speed-Rush Arc (BDB 2027 EDGE: -1.78y@1s, -4.68y@2s, -6.13y@3s, |dx| 2.1-3.3y):
          // Anchor arc width to the tackle box when QB is inside pocket; compress to contain leverage on outside rollouts!
          const qbInPocket = Math.abs(rushCarrier.x) <= 2.4;
          const arcOriginX = qbInPocket ? rushCarrier.x : Math.sign(rushCarrier.x) * 2.4;
          const arcWidth = Math.max(2.9, Math.min(4.45, Math.abs(def.startX) * 0.92));
          if (!ballCarrier && qbInPocket && def.y > rushCarrier.y + 1.55) {
            goalX = arcOriginX + sideSign * arcWidth;
            goalY = rushCarrier.y - 0.85;
          } else if (!ballCarrier && !qbInPocket && def.y > rushCarrier.y + 0.85) {
            // QB rolled outside pocket: maintain disciplined outside-shoulder contain without running out to sideline
            goalX = rushCarrier.x + sideSign * 1.45;
            goalY = rushCarrier.y - 0.45;
          } else if (ballCarrier && def.y > rushCarrier.y + 0.6) {
            goalX = isLeftSide
              ? Math.min(rushCarrier.x - 1.4, def.startX * 0.85)
              : Math.max(rushCarrier.x + 1.4, def.startX * 0.85);
            goalY = rushCarrier.y - 0.4;
          } else {
            goalX = rushCarrier.x;
            goalY = rushCarrier.y;
          }
        }
      } else if (da.role === 'QB_SPY') {
        // Dedicated QB Spy (LB or Safety): ignores RB play-action fakes, mirrors QB laterally from +3.5y spy depth,
        // and immediately triggers full-speed contain pursuit on designed QB runs or improvised scrambles!
        // NOTE: Only authentic 2-QB split-gun exchanges (affectsSpy && decoy.pos === 'QB' && prime > 0.10) briefly pull Spy!
        const qbIsRunning = Boolean(ballCarrier && (ballCarrier.id === qb?.id || ballCarrier.pos === 'QB'));
        const runnerExitedBox = Boolean(
          ballCarrier && !optionPassThreatActive && (Math.abs(ballCarrier.x) > 3.5 || ballCarrier.y > 0.25)
        );
        if (inFakeWindow && fakeCfg?.affectsSpy && fakeDecoy?.pos === 'QB' && prime > 0.10) {
          const qbRef = rushCarrier ?? fakeDecoy;
          defLocomotion = prime >= 0.45 ? 'SPRINT' : 'FOOTWORK';
          goalX = Math.max(-9.5, Math.min(9.5, qbRef.x * (1 - 0.70 * prime) + fakeDecoy.x * (0.70 * prime)));
          goalY = Math.max(2.4, Math.min(4.6, qbRef.y + 6.6));
        } else if ((qbIsRunning || runnerExitedBox) && ballCarrier) {
          const dist = Math.hypot(ballCarrier.x - def.x, ballCarrier.y - def.y);
          const leadSec = Math.min(0.45, Math.max(0.06, dist / 9.2 + 0.16 * realAnticipation));
          defLocomotion = inFakeRecovery ? 'FOOTWORK' : 'SPRINT';
          goalX = ballCarrier.x + ballCarrier.vx * leadSec;
          goalY = Math.max(
            ballCarrier.y > 0.2 ? ballCarrier.y : 0.95,
            ballCarrier.y + Math.max(0, ballCarrier.vy * leadSec * 0.85)
          );
        } else if (qb) {
          const targetSpyX = Math.max(-9.5, Math.min(9.5, qb.x + qb.vx * 0.25));
          const targetSpyY = Math.max(2.6, Math.min(4.6, qb.y + 7.2));
          const spyDist = Math.hypot(targetSpyX - def.x, targetSpyY - def.y);
          defLocomotion = inFakeRecovery ? 'FOOTWORK' : spyDist > 1.6 ? 'SPRINT' : 'FOOTWORK';
          goalX = targetSpyX;
          goalY = targetSpyY;
        } else {
          defLocomotion = 'FOOTWORK';
          goalX = da.targetX;
          goalY = da.targetY;
        }
      } else if (da.role === 'BRACKET_TOP') {
        // Dedicated Over-the-Top Double-Coverage Safety ("Calvin Johnson Bracket" / 2-Man Cloud):
        // Shades inside and over the top of the designated elite playmaker to squeeze verticals, digs, corners, and outs.
        if (ballCarrier && !optionPassThreatActive) {
          const leadTime = Math.min(0.35, Math.max(0.08, (def.y - ballCarrier.y) / 8.5));
          defLocomotion = 'SPRINT';
          goalX = ballCarrier.x + ballCarrier.vx * leadTime;
          goalY = Math.max(0.5, ballCarrier.y + Math.max(0, ballCarrier.vy * leadTime));
        } else {
          const explicitTarget = da.manTargetId ? offAgents.find((o) => o.id === da.manTargetId) : undefined;
          const starRec =
            explicitTarget ??
            activeSkillReceivers
              .slice()
              .sort((u, v) => v.ratings.finesse + v.ratings.speed - (u.ratings.finesse + u.ratings.speed))[0];
          if (starRec) {
            const insideShade = starRec.x >= 0 ? -1.35 : 1.35;
            const vertThreat = starRec.y >= 3.5 || starRec.vy >= 3.2;
            defLocomotion = vertThreat || Math.hypot(starRec.x - def.x, starRec.y - def.y) > 4.0 ? 'SPRINT' : 'FOOTWORK';
            goalX = Math.max(-24.5, Math.min(24.5, starRec.x + starRec.vx * 0.22 + insideShade));
            goalY = Math.max(
              def.y + 0.08,
              Math.max(8.5, starRec.y + Math.max(0, starRec.vy) * 0.34 + 2.15)
            );
          } else {
            defLocomotion = 'FOOTWORK';
            goalX = da.targetX;
            goalY = da.targetY;
          }
        }
      } else if (da.role === 'MAN_COV' && da.manTargetId) {
        const assignedRec = offAgents.find((o) => o.id === da.manTargetId);
        // Directional-snap / 2-QB split-gun adaptation: if our assigned backfield target actually took the direct snap
        // as QB_DROP, switch after a realistic 0.25s eye-conflict delay onto the other releasing backfield player!
        const rec =
          assignedRec && assignedRec.assignment.role === 'QB_DROP' && timeSec >= 0.25
            ? offAgents.find(
                (o) =>
                  o.id !== assignedRec.id &&
                  o.assignment.role === 'ROUTE' &&
                  o.startY <= -2.5 &&
                  !defAgents.some((other) => other.id !== def.id && other.defAssignment?.manTargetId === o.id)
              ) ?? assignedRec
            : assignedRec;
        const isTargetRunBlocking = Boolean(
          rec &&
            ['MAN_BLOCK', 'COMBO_CLIMB', 'GAP_ZONE', 'PULL_LEAD', 'PULL_TRAP'].includes(
              rec.assignment.role
            )
        );
        // In Man Coverage, defenders stay locked on vertical routes until runner clears LOS (y > 0.65) or 1.15s;
        // HOWEVER, on pure run plays when their assigned man fires into a run block (crack/edge pin), NFL DBs trigger
        // crack-replace run force after 0.42s, AND an LB assigned to man the RB (manTargetId === ballCarrier.id) keys
        // the handoff immediately after 0.25s visual recognition instead of backpedaling!
        const crackReplaceTrigger =
          Boolean(ballCarrier) && !optionPassThreatActive && isTargetRunBlocking && timeSec >= 0.42;
        const manIsBallCarrier =
          Boolean(ballCarrier) && !optionPassThreatActive && da.manTargetId === ballCarrier!.id && timeSec >= 0.25;
        const peelToCarrier =
          Boolean(ballCarrier) &&
          (crackReplaceTrigger ||
            manIsBallCarrier ||
            (optionPassThreatActive
              ? ballCarrier!.y > 0.45 || da.manTargetId === ballCarrier!.id
              : ballCarrier!.y > 0.65 || timeSec >= 1.15));

        if (peelToCarrier && ballCarrier) {
          const distToCarrier = Math.hypot(def.x - ballCarrier.x, def.y - ballCarrier.y);
          const leadTime = Math.min(0.32, Math.max(0.06, distToCarrier / 9.2));
          const projX = ballCarrier.x + ballCarrier.vx * leadTime;
          const projY = ballCarrier.y + Math.max(0, ballCarrier.vy * leadTime);
          // Maintain outside-in alley leverage relative to runner (close in from wide CB alignments instead of freezing at sideline!),
          // and keep off-ball Man LBs square at fit depth (y>=1.75) before runner crosses LOS so they don't overshoot into the backfield!
          const isLeftForce = def.startX < -4.5 && ballCarrier.x > def.x - 1.5;
          const isRightForce = def.startX > 4.5 && ballCarrier.x < def.x + 1.5;
          const forceMargin = ballCarrier.y < 1.0 ? 1.15 : 0.45;
          goalX = isLeftForce
            ? projX - forceMargin
            : isRightForce
            ? projX + forceMargin
            : projX;
          if (!runnerCrossedLos && def.startY >= 2.8) {
            goalY = Math.max(1.75, Math.min(def.startY - 0.6, ballCarrier.y + 3.2));
          } else {
            goalY = Math.max(ballCarrier.y > 0.2 ? ballCarrier.y + 0.30 : (isLeftForce || isRightForce ? 1.0 : 0.65), projY);
          }
        } else if (rec) {
          // Check if the assigned man target is staying in to pass-protect (or acting as direct-snap passer) behind LOS
          const isTargetPassPro =
            rec.y <= 0.4 &&
            ['PASS_SET', 'MAX_PROTECT_SCAN', 'QB_DROP'].includes(rec.assignment.role);
          if (isTargetPassPro) {
            // Hold low-hole / robber read depth (+2.4y) mirroring the RB/TE laterally in case of delayed release
            defLocomotion = 'FOOTWORK';
            goalX = rec.x;
            goalY = Math.max(2.0, Math.min(3.6, def.startY * 0.78));
          } else if (isTargetRunBlocking && !ballCarrier) {
            defLocomotion = 'FOOTWORK';
            goalX = def.startX;
            goalY = Math.max(2.2, Math.min(4.0, def.startY));
          } else {
            // Man-to-man coverage: press jam at LOS vs smooth off-man backpedal into phase-turn hip carry
            const leverageOffset = rec.x > 0 ? -0.22 : 0.22;
            const initialCushion = def.startY - rec.startY;
            const wrDbScale = fieldContext?.alphaWrDbPhysicsScale ?? 0;
            const wrDbRelDiff =
              wrDbScale > 0
                ? (rec.ratings.finesse * 0.65 + rec.ratings.accel * 0.35 -
                    (def.ratings.finesse * 0.60 + def.ratings.awareness * 0.40)) /
                  10
                : 0;
            // Opt-in press-release & route-break separation lag (centered at 0 when WR == CB)
            const breakLagMag = Math.max(0.04, 0.12 + wrDbRelDiff * 0.24 * wrDbScale);
            const breakLagX =
              Math.abs(rec.vx) > 3.2 && rec.y > 2.0 ? -Math.sign(rec.vx) * breakLagMag : 0;
            const pressStemLagY =
              wrDbScale > 0 && timeSec >= 0.25 && timeSec <= 1.25 && rec.y > 0.8
                ? -Math.max(-0.35, Math.min(0.65, wrDbRelDiff * 0.28 * wrDbScale))
                : 0;

            const isLateralBreak = Math.abs(rec.vx) > 2.2 && Math.abs(rec.vx) > Math.max(1.2, rec.vy * 1.10);
            if (initialCushion <= 1.65 && timeSec < 0.25) {
              defLocomotion = 'FOOTWORK';
              goalX = rec.x + leverageOffset + breakLagX;
              goalY = Math.max(def.startY - 0.05, rec.y + 0.55);
            } else if (
              initialCushion > 1.65 &&
              def.y - rec.y > 2.65 &&
              !isLateralBreak &&
              (timeSec < 0.45 || (rec.vy >= 1.4 && rec.vy < 4.8 && rec.y < 3.0))
            ) {
              // Off-man cushion backpedal ONLY against vertical stems (never backpedal away from shallow flats/meshes!)
              defLocomotion = 'FOOTWORK';
              goalX = rec.x + leverageOffset + breakLagX;
              goalY = Math.max(def.y + 0.45, rec.y + Math.max(2.4, initialCushion * 0.80));
            } else {
              // Phase-turn hip-to-hip carry on verticals OR drive on shallow slants/meshes/flats
              defLocomotion = 'SPRINT';
              goalX = rec.x + rec.vx * 0.24 + leverageOffset + breakLagX;
              goalY =
                rec.vy >= 1.8 && !isLateralBreak
                  ? Math.max(def.y + 0.15, rec.y + rec.vy * 0.34 + 0.65 + pressStemLagY)
                  : rec.y + Math.max(0, rec.vy) * 0.15 + 0.25 + pressStemLagY * 0.5;
            }
          }
        } else {
          goalX = da.targetX;
          goalY = da.targetY;
        }
      } else {
        // Reactive Zone Coverage & Dynamic Run Fits (including READ_RUN_PASS)
        const isReadingLB = da.role === 'READ_RUN_PASS' || ['HOOK_CURL', 'CURL_FLAT', 'ROBBER'].includes(da.role);
        const isPA = Boolean(qb?.playAction?.enabled);
        const inPAMesh = isPA && timeSec < (qb?.playAction?.meshDurationSec ?? 1.25);
        const inPARecovery =
          isPA &&
          timeSec >= (qb?.playAction?.meshDurationSec ?? 1.25) &&
          timeSec < (qb?.playAction?.meshDurationSec ?? 1.25) + 0.5;
        const isZoneOrDbCoverage =
          ['CB', 'CB1', 'CB2', 'NI', 'NCB', 'DB', 'FS', 'SS'].includes(def.pos) ||
          (isZoneCoverageRole(da.role) && da.role !== 'READ_RUN_PASS');
        const isDownLinemanRunKey =
          def.startY <= 1.2 && ['DE', 'DT', 'NT', 'EDGE', 'LOLB', 'ROLB'].includes(def.pos);

        if (ballCarrier && !(optionPassThreatActive && isZoneOrDbCoverage)) {
          const isBoxDefender = def.startY <= 5.6 && Math.abs(def.startX) <= 7.2;
          const isDeepSafety = !isBoxDefender && def.startY > 5.2;
          const isPostCatchYacPursuit = Boolean(ballState.completedPass);
          // Ratings-based play recognition & gap-key latency (high awareness triggers cleanly; low awareness hesitates)
          const awrReactDelta = (85 - def.ratings.awareness) * 0.006;
          const baseRunKey = isDownLinemanRunKey
            ? Math.max(0.04, Math.min(0.14, 0.06 + awrReactDelta * 0.4))
            : Math.max(0.18, Math.min(0.38, 0.26 + awrReactDelta));
          const runKeySec = isPostCatchYacPursuit ? 0.0 : baseRunKey * (1 - 0.55 * realAnticipation);

          if (timeSec < runKeySec) {
            defLocomotion = 'FOOTWORK';
            // Box defenders hold their balanced read-step near pre-snap alignment on run keys
            // instead of bailing backward/outward toward pass-zone landmarks (e.g. Cover-3 Buzz SS)!
            goalX = isBoxDefender ? def.startX : da.targetX;
            goalY = isBoxDefender ? def.startY : da.targetY;
          } else if (isPostCatchYacPursuit) {
            // Live post-catch YAC pursuit: all defenders converge with authentic pursuit-angle lead
            const dist = Math.hypot(ballCarrier.x - def.x, ballCarrier.y - def.y);
            const pursuitLead = Math.min(0.38, Math.max(0.06, dist / 10.5));
            const awrAngleErr = (90 - def.ratings.awareness) * 0.012;
            defLocomotion = dist > 1.2 ? 'SPRINT' : 'FOOTWORK';
            goalX = ballCarrier.x + ballCarrier.vx * (pursuitLead + awrAngleErr);
            goalY = Math.max(
              ballCarrier.y - 0.3,
              ballCarrier.y + Math.max(0, ballCarrier.vy) * pursuitLead
            );
          } else if (inFakeWindow && fakeDecoy && (isBoxDefender || isReadingLB)) {
            // Eye-conflict: reading box/zone defenders pursue the faked pitch/exchange decoy until fake window closes
            defLocomotion = prime >= 0.15 ? 'SPRINT' : 'FOOTWORK';
            goalX = fakeDecoy.x + fakeDecoy.vx * 0.22;
            goalY = Math.max(1.4, Math.min(def.startY - 0.4, fakeDecoy.y + 3.0));
          } else if (isBoxDefender) {
            if (inFakeRecovery) defLocomotion = 'FOOTWORK';
            const isOffBallBox = def.startY >= 2.8;
            if (isOffBallBox && !runnerCrossedLos) {
              // Off-ball LB/box-safety scrape: stay square at fit depth & honor backside gap until RB commits past y=-0.9
              const leadSecX = 0.20 + 0.14 * realAnticipation;
              const projX = ballCarrier.x + ballCarrier.vx * leadSecX;
              const isBacksideLb =
                Math.abs(def.startX - ballCarrier.x) > 2.4 &&
                Math.sign(def.startX) !== Math.sign(ballCarrier.vx || ballCarrier.x || 1) &&
                ballCarrier.y < -0.9;
              const outsideLeft = def.startX <= -4.5 && ballCarrier.vx < -1.5 && def.x <= ballCarrier.x + 1.5;
              const outsideRight = def.startX >= 4.5 && ballCarrier.vx > 1.5 && def.x >= ballCarrier.x - 1.5;
              const widePerimeterRun = Math.abs(ballCarrier.vx) >= 2.4 && Math.abs(projX) >= 3.2;
              if (isBacksideLb) {
                defLocomotion = 'FOOTWORK';
                goalX = def.startX * 0.55 + projX * 0.45;
                goalY = Math.max(2.3, Math.min(def.startY - 0.4, ballCarrier.y + 4.0));
              } else if ((outsideLeft || outsideRight) && widePerimeterRun) {
                // Perimeter force/overhang expands fast to set outside edge against wide pin-pull & toss sweeps
                defLocomotion = inFakeRecovery ? 'FOOTWORK' : 'SPRINT';
                goalX = outsideLeft ? Math.min(projX - 1.25, def.x - 0.8) : Math.max(projX + 1.25, def.x + 0.8);
                goalY = Math.max(1.25, Math.min(def.startY - 0.8, ballCarrier.y + 2.6));
              } else {
                goalX = outsideLeft ? Math.min(projX - 0.75, def.x) : outsideRight ? Math.max(projX + 0.75, def.x) : projX;
                goalY = Math.max(2.05, Math.min(def.startY - 0.5, ballCarrier.y + 3.5));
              }
            } else {
              const dist = Math.hypot(ballCarrier.x - def.x, ballCarrier.y - def.y);
              const leadSec = runnerCrossedLos ? Math.min(0.24, dist / 9.5) : 0.20 + 0.10 * realAnticipation;
              goalX = ballCarrier.x + ballCarrier.vx * leadSec;
              goalY = runnerCrossedLos
                ? ballCarrier.y + Math.max(0.25, ballCarrier.vy * leadSec * 0.75)
                : Math.max(0.45, ballCarrier.y + ballCarrier.vy * leadSec);
            }
          } else if (isDeepSafety) {
            // Play-side perimeter Cornerback & Quarters/Alley Force Safety:
            // Mirror outside-in under control at fit depth (y>=2.4) while RB is behind LOS (prevents CB2 southward overshoot!),
            // then trigger full-speed closing intercept once RB crosses LOS!
            const carrierSide = Math.sign(ballCarrier.x || ballCarrier.vx || 1);
            const isPlaySideCorner =
              Math.abs(def.startX) >= 10.0 &&
              Math.sign(def.startX) === carrierSide &&
              (Math.abs(ballCarrier.x) >= 3.6 || Math.abs(ballCarrier.vx) >= 2.6);
            const isPlaySideAlleySafety =
              Math.abs(def.startX) >= 5.2 &&
              Math.abs(def.startX) < 10.0 &&
              Math.sign(def.startX) === carrierSide &&
              (Math.abs(ballCarrier.x) >= 4.2 || Math.abs(ballCarrier.vx) >= 3.0);
            if (isPlaySideCorner || isPlaySideAlleySafety) {
              const distToRb = Math.hypot(ballCarrier.x - def.x, ballCarrier.y - def.y);
              const forceSign = def.startX > 0 ? 1 : -1;
              if (!runnerCrossedLos) {
                // Controlled outside-in force fit: stay square above y=2.4 and NEVER cross inside a wide-bouncing runner!
                defLocomotion = distToRb > 5.5 ? 'SPRINT' : 'FOOTWORK';
                const leadX = isPlaySideCorner ? 0.44 : 0.28;
                const outsideMargin = isPlaySideCorner ? 1.55 : 0.85;
                const rawForceX = ballCarrier.x + ballCarrier.vx * leadX + forceSign * outsideMargin;
                const edgeFloorX = isPlaySideCorner
                  ? forceSign > 0
                    ? Math.max(rawForceX, ballCarrier.x + 2.1)
                    : Math.min(rawForceX, ballCarrier.x - 2.1)
                  : rawForceX;
                goalX = Math.max(-24.5, Math.min(24.5, edgeFloorX));
                goalY = Math.max(isPlaySideCorner ? 2.4 : 2.8, Math.min(def.startY - 0.8, ballCarrier.y + 3.8));
              } else {
                const leadT = Math.min(0.32, Math.max(0.06, distToRb / 9.4));
                defLocomotion = 'SPRINT';
                goalX = Math.max(-24.5, Math.min(24.5, ballCarrier.x + ballCarrier.vx * leadT + forceSign * 0.45));
                goalY = Math.max(ballCarrier.y + 0.45, ballCarrier.y + Math.max(0, ballCarrier.vy * leadT));
              }
            } else if (!runnerCrossedLos) {
              // Deep alley safety approaches under control (stays square above y=4.5 instead of overshooting at -7 yd/s!)
              defLocomotion = realAnticipation >= 0.45 ? 'SPRINT' : 'FOOTWORK';
              goalX = ballCarrier.x + ballCarrier.vx * (0.25 + 0.10 * realAnticipation);
              goalY = Math.max(
                4.2,
                Math.min(
                  def.startY - 1.0 - 1.4 * realAnticipation,
                  ballCarrier.y + 7.0 - 1.5 * realAnticipation
                )
              );
            } else {
              const leadTime = Math.min(0.32, Math.max(0.08, (def.y - ballCarrier.y) / 9.0));
              goalX = ballCarrier.x + ballCarrier.vx * leadTime;
              goalY = Math.max(ballCarrier.y + 0.45, ballCarrier.y + Math.max(0, ballCarrier.vy * leadTime));
            }
          } else {
            goalX = da.targetX;
            goalY = da.targetY;
          }
        } else if (inFakeWindow && (isReadingLB || def.startY <= 5.6)) {
          // Non-carrier pass fake (e.g. Fake Exchange Boot / Fake Sweep Seam): reading LBs & box defenders bite
          defLocomotion = prime >= 0.15 ? 'SPRINT' : 'FOOTWORK';
          const biteLat = prime >= 0 ? 0.35 + prime * 0.25 : Math.max(0.08, 0.35 + prime * 0.30);
          const biteDepth = prime >= 0 ? 1.2 + prime * 1.8 : Math.max(0.25, 1.2 + prime * 1.1);
          goalX = def.startX * (1 - biteLat) + fakePtX * biteLat;
          goalY = Math.max(1.0, def.startY - biteDepth);
        } else if (inFakeRecovery && (isReadingLB || def.startY <= 5.6)) {
          defLocomotion = 'FOOTWORK';
          goalX = da.targetX;
          goalY = da.targetY;
        } else if (!fakeCfg && inPAMesh && isReadingLB) {
          // Play-Action Mesh: Reading LBs BITE downhill on the low-hat run fake!
          // Modulated ONLY when fieldContext?.defensiveMemory?.familyPriming is supplied (zero drift on legacy calls).
          defLocomotion = 'SPRINT';
          const fakeX = qb?.playAction?.fakeGap ? GAP_X_COORDS[qb.playAction.fakeGap]?.dx ?? 0 : 0;
          const memPrimingMap = fieldContext?.defensiveMemory?.familyPriming;
          const paBiteScale = memPrimingMap
            ? Math.max(
                0.45,
                Math.min(1.45, 0.85 + (memPrimingMap[activeFamily ?? 'SPLIT_GUN_EXCHANGE'] ?? 0) * 0.55)
              )
            : 1.0;
          goalX = def.startX * 0.7 + fakeX * 0.3;
          goalY = Math.max(1.2, def.startY - 1.8 * paBiteScale);
        } else if (!fakeCfg && inPARecovery && isReadingLB) {
          // Play-Action Recovery: QB pulled the ball, LB frantic hip flip & pedal to zone landmark
          defLocomotion = 'FOOTWORK';
          goalX = da.targetX;
          goalY = da.targetY;
        } else {
          // Pass Play: Match-Quarters Rules & Seam-Aware Zone Coverage
          const cellThreats = activeSkillReceivers.filter(
            (r) => receiverVoronoiOwner.get(r.id) === def
          );

          if (da.role === 'QUARTERS_MATCH' && timeSec >= 0.25) {
            const sideRecs = def.startX < 0 ? leftMatchRecs : rightMatchRecs;
            const r1 = sideRecs[0];
            const r2 = sideRecs[1];
            const isOutsideCorner = Math.abs(def.startX) >= 10.5;

            if (isOutsideCorner && r1) {
              // MOD/MEG Quarters CB: backpedal cleanly upfield against early stem, then sprint hip-to-hip on verticals
              const isVertPush = r1.y >= 3.2 || r1.vy >= 4.0;
              const isEarlyStem = r1.y < 3.2 && def.y - r1.y > 2.8 && r1.vy >= 0.8;
              goalX = r1.x + (r1.x >= 0 ? 0.35 : -0.35);
              if (isVertPush) {
                defLocomotion = 'SPRINT';
                goalY = Math.max(def.y + 0.20, r1.y + Math.max(0, r1.vy) * 0.34 + 0.95);
              } else if (isEarlyStem) {
                defLocomotion = 'FOOTWORK';
                goalY = Math.max(def.y + 0.45, r1.y + 3.4);
              } else {
                defLocomotion = 'FOOTWORK';
                goalY = Math.max(r1.y + 1.1, def.y - 0.10);
              }
            } else if (!isOutsideCorner) {
              // Quarters Safety: match #2 vertically if #2 pushes seam > 4.2y; else rob/bracket #1 Dig/Post inside!
              const r2Vert = r2 && (r2.y > 4.2 || r2.vy > 2.4) && Math.abs(r2.x - def.startX) < 11.5;
              if (r2Vert && r2) {
                defLocomotion = r2.vy > 2.2 ? 'SPRINT' : 'FOOTWORK';
                goalX = r2.x + (r2.x >= 0 ? -0.35 : 0.35);
                goalY = Math.max(def.y + 0.15, r2.y + Math.max(0, r2.vy) * 0.30 + 1.15);
              } else if (r1 && Math.abs(r1.x) < 12.5 && r1.y > 5.0) {
                defLocomotion = 'SPRINT';
                goalX = r1.x + (r1.x >= 0 ? -0.4 : 0.4);
                goalY = Math.max(10.5, r1.y + Math.max(0, r1.vy) * 0.25 + 1.0);
              } else {
                defLocomotion = 'FOOTWORK';
                goalX = da.targetX;
                goalY = Math.min(14.5, da.targetY);
              }
            } else {
              defLocomotion = 'FOOTWORK';
              goalX = da.targetX;
              goalY = da.targetY;
            }
          } else if (timeSec < 0.25) {
            // Initial key read & pedal toward zone landmark
            defLocomotion = 'FOOTWORK';
            goalX = da.targetX;
            goalY = da.targetY;
          } else if (cellThreats.length > 0) {
            // Match and squeeze threat(s) partitioned into this defender's Voronoi cell
            if (cellThreats.length === 1) {
              const matchedThreat = cellThreats[0];
              const isDeep = da.role.includes('DEEP') || da.role === 'QUARTERS_MATCH';

              if (isDeep) {
                // Deep zone leverage: protect deep landmark roof first; never charge downhill toward shallow stems
                const verticalPush = matchedThreat.vy > 1.5 || matchedThreat.y > def.y - 4.0;
                defLocomotion = verticalPush ? 'SPRINT' : 'FOOTWORK';
                goalX =
                  matchedThreat.y > 4.0
                    ? matchedThreat.x + (matchedThreat.x > def.x ? 0.25 : -0.25)
                    : da.targetX * 0.5 + matchedThreat.x * 0.5;
                const isCover3Corner = da.role === 'DEEP_THIRD' && def.pos === 'CB';
                const isCover3Post = da.role === 'DEEP_THIRD' && def.pos !== 'CB';
                const roofFloor =
                  isCover3Corner && matchedThreat.y < 9.5
                    ? Math.min(da.targetY - 5.2, 8.2)
                    : isCover3Corner
                    ? Math.min(da.targetY - 3.4, 10.8)
                    : isCover3Post && matchedThreat.y < 11.0
                    ? Math.min(da.targetY - 4.0, 11.5)
                    : matchedThreat.y >= 4.0
                    ? Math.min(da.targetY - 1.8, 12.2)
                    : Math.min(da.targetY, def.startY + 3.2);
                goalY = Math.max(
                  roofFloor,
                  matchedThreat.y +
                    Math.max(0, matchedThreat.vy) * (isCover3Corner ? 0.18 : 0.28) +
                    (isCover3Corner ? 0.65 : isCover3Post ? 0.90 : 1.15)
                );
              } else if (da.role === 'CURL_FLAT') {
                // Sink-funnel under #1 vertical up to ~10.5y in Cover-2/Cloud unless flat route threatens outside
                const dist = Math.hypot(matchedThreat.x - def.x, matchedThreat.y - def.y);
                defLocomotion = dist > 1.2 ? 'SPRINT' : 'FOOTWORK';
                const maxSinkY = def.pos === 'CB' ? 10.8 : 9.2;
                goalX = matchedThreat.x + (matchedThreat.x >= 0 ? 0.35 : -0.35);
                goalY = Math.min(maxSinkY, Math.max(da.targetY, matchedThreat.y + 0.30));
              } else if (da.role === 'HOOK_CURL') {
                // Wall crossers & carry Tampa-2 / middle seam threats to 11-14y intermediate depth
                const dist = Math.hypot(matchedThreat.x - def.x, matchedThreat.y - def.y);
                defLocomotion = dist > 1.2 ? 'SPRINT' : 'FOOTWORK';
                goalX = matchedThreat.x + (matchedThreat.x >= 0 ? -0.30 : 0.30);
                goalY = Math.min(14.0, Math.max(da.targetY, matchedThreat.y + 0.35));
              } else {
                // ROBBER / READ_RUN_PASS direct mirror
                const dist = Math.hypot(matchedThreat.x - def.x, matchedThreat.y - def.y);
                defLocomotion = dist > 1.2 ? 'SPRINT' : 'FOOTWORK';
                goalX = matchedThreat.x;
                goalY = matchedThreat.y + 0.3;
              }
            } else {
              // Multiple threats in Voronoi cell (e.g. Smash, Flood, Mills, Dagger)
              cellThreats.sort((a, b) => b.y - a.y);
              const deepThreat = cellThreats[0];
              const shallowThreat = cellThreats[1];
              const isDeep = da.role.includes('DEEP') || da.role === 'QUARTERS_MATCH';

              if (isDeep) {
                // Stay over the top of the deepest route, shading between hi-lo threats
                defLocomotion = 'SPRINT';
                goalX = deepThreat.x * 0.72 + shallowThreat.x * 0.28;
                goalY = Math.max(deepThreat.y + 1.05, Math.min(da.targetY, deepThreat.y + 2.2));
              } else {
                // Underneath defender sinks underneath the deeper seam/dig while keeping vision on shallow route
                const maxUnderY = da.role === 'HOOK_CURL' ? 13.5 : 10.2;
                defLocomotion = 'SPRINT';
                goalX = shallowThreat.x * 0.32 + deepThreat.x * 0.68;
                goalY = Math.min(maxUnderY, shallowThreat.y * 0.25 + deepThreat.y * 0.75);
              }
            }
          } else {
            // Zone cell clear: expand/rob adjacent seam or intermediate crosser within 10.5y (closes Cover 2/3 dig void)
            let nearThreat: SimAgent | null = null;
            let nearDist = 10.5;
            for (const rec of activeSkillReceivers) {
              const d = Math.hypot(rec.x - def.x, rec.y - def.y);
              if (d < nearDist) {
                nearDist = d;
                nearThreat = rec;
              }
            }

            if (nearThreat && timeSec >= 0.30) {
              defLocomotion = nearDist > 1.5 ? 'SPRINT' : 'FOOTWORK';
              const isDeepZone = da.role.includes('DEEP');
              const weightNear = isDeepZone ? 0.72 : 0.78;
              goalX = da.targetX * (1 - weightNear) + nearThreat.x * weightNear;
              if (isDeepZone) {
                // Deep safety never drops underneath a vertical stem to get beaten over the top
                goalY = Math.min(
                  24.0,
                  Math.max(
                    da.targetY * 0.88,
                    nearThreat.y + Math.max(0, nearThreat.vy) * 0.26 + 1.25
                  )
                );
              } else {
                const seamCeiling = da.role === 'HOOK_CURL' ? 13.4 : da.role === 'CURL_FLAT' ? 10.2 : 22.0;
                goalY = Math.min(seamCeiling, da.targetY * (1 - weightNear) + (nearThreat.y + 0.30) * weightNear);
              }
            } else {
              // Settle at Voronoi landmark reading the quarterback
              defLocomotion = 'FOOTWORK';
              const qbRef = qb || offAgents[0];
              if (qbRef) {
                goalX = da.targetX + (qbRef.x - da.targetX) * 0.15;
                goalY = da.targetY + (qbRef.y - da.targetY) * 0.08;
              } else {
                goalX = da.targetX;
                goalY = da.targetY;
              }
            }
          }
        }
      }

      this.steerAgentToward(def, goalX, goalY, maxSpeedYps, defLocomotion, -Math.PI / 2, timeSec);
    }

    // 3. Resolve Trench & Open-Field Blocking Contact Impulses with Continuous Shed Dynamics
    const blockerRoles: BlockRoleType[] = [
      'PASS_SET',
      'MAN_BLOCK',
      'GAP_ZONE',
      'COMBO_CLIMB',
      'PULL_LEAD',
      'PULL_TRAP',
      'CHIP_RELEASE',
      'MAX_PROTECT_SCAN',
    ];

    const defenderBlockerCount = new Map<string, SimAgent[]>();

    for (const off of offAgents) {
      if (!blockerRoles.includes(off.assignment.role)) continue;
      if (
        off.assignment.role === 'CHIP_RELEASE' &&
        timeSec >= off.assignment.climbOrChipDelaySec
      ) {
        continue;
      }
      if (
        off.assignment.role === 'MAX_PROTECT_SCAN' &&
        timeSec >= 1.65 &&
        off.assignment.waypoints.length > 0 &&
        off.y > -1.0
      ) {
        continue;
      }
      if (off.recoveryDelay && off.recoveryDelay > 0) {
        continue; // Blocker recovering from shed move cannot instantly latch back on
      }
      // Cross-line pulling guards/tackles (lateral waypoint span >= 1.8y) clear the trench exchange behind LOS
      // before seeking kickout/lead contact; short-kickout TE/FB trap blocks engage immediately on LOS!
      if (off.assignment.role === 'PULL_LEAD' || off.assignment.role === 'PULL_TRAP') {
        const isTruePull = off.assignment.waypoints.some((w) => Math.abs(w.x - off.startX) >= 1.80);
        const clearedExchange = !isTruePull || (timeSec > 0.36 && Math.abs(off.x - off.startX) > 1.30);
        if (!clearedExchange) continue;
      }

      let targetDef: SimAgent | null = null;
      let comboClimbingPrimaryId: string | null = null;
      if (off.assignment.role === 'PASS_SET') {
        targetDef = this.resolveBlockerTarget(off, defAgents, prevEngagedMap);
      } else if (off.assignment.role === 'COMBO_CLIMB') {
        const isClimber = comboClimberDesignated.has(off.id);
        const primaryDef = this.resolveRunBlockTarget(off, defAgents, 'PRIMARY');
        const secondaryDef = this.resolveRunBlockTarget(off, defAgents, 'SECONDARY');
        const partnerControlsPrimary = Boolean(
          primaryDef &&
            prevEngagedMap.get(primaryDef.id) &&
            prevEngagedMap.get(primaryDef.id) !== off.id
        );
        const climbTriggerSec = partnerControlsPrimary
          ? Math.max(0.32, off.assignment.climbOrChipDelaySec * 0.68)
          : off.assignment.climbOrChipDelaySec;
        const climbing = isClimber && timeSec >= climbTriggerSec && secondaryDef !== null;
        if (climbing && primaryDef) {
          comboClimbingPrimaryId = primaryDef.id;
        }
        targetDef = climbing ? secondaryDef : primaryDef || secondaryDef;
      } else if (off.assignment.role === 'MAN_BLOCK') {
        targetDef = this.resolveRunBlockTarget(off, defAgents, 'PRIMARY');
      } else if (off.assignment.primaryTargetId) {
        targetDef = defAgents.find((d) => d.id === off.assignment.primaryTargetId) || null;
      }

      let closestDef: SimAgent | null = null;
      const isPass = off.assignment.role === 'PASS_SET' || off.assignment.role === 'MAX_PROTECT_SCAN';
      const { armLengthIn } = this.getAgentPhysicalTraits(off);
      const armReachMod = Math.max(-0.04, Math.min(0.05, (armLengthIn - 33.2) * 0.015));
      const wasEngagedWithTarget = Boolean(targetDef && prevEngagedMap.get(targetDef.id) === off.id);
      // Stance clearance + hysteresis contact radius: prevents instant Tick-1 snap-gluing while allowing reliable pass-pro / blitz pickup & run sealing
      const isScanPickup = off.assignment.role === 'MAX_PROTECT_SCAN';
      const acquireRadius = (isScanPickup ? 1.18 : isPass ? 1.08 : 1.12) + armReachMod;
      const sustainRadius = (isPass ? 1.26 : 1.30) + armReachMod;
      const effectiveRadius =
        timeSec < 0.15
          ? 0.72
          : wasEngagedWithTarget
          ? sustainRadius
          : acquireRadius;

      if (targetDef && Math.hypot(targetDef.x - off.x, targetDef.y - off.y) <= effectiveRadius) {
        closestDef = targetDef;
      } else {
        const coverageRoles = [
          'HOOK_CURL',
          'CURL_FLAT',
          'DEEP_ZONE',
          'DEEP_THIRD',
          'DEEP_HALF',
          'QUARTERS_MATCH',
          'ROBBER',
        ];
        let minDist = timeSec < 0.15 ? 0.72 : acquireRadius;
        for (const def of defAgents) {
          // Climbing combo blocker must NOT re-latch back onto the primary DT his partner is overtaking!
          if (comboClimbingPrimaryId && def.id === comboClimbingPrimaryId) continue;
          if (isPass && def.defAssignment && coverageRoles.includes(def.defAssignment.role)) continue;
          if (isPass && def.defAssignment?.role === 'MAN_COV' && def.y > 1.2) continue;
          const prevEng = prevEngagedMap.get(def.id);
          const defRadius = prevEng === off.id && timeSec >= 0.15 ? sustainRadius : minDist;
          const d = Math.hypot(def.x - off.x, def.y - off.y);
          if (d < defRadius) {
            minDist = Math.min(minDist, d);
            closestDef = def;
          }
        }
      }

      if (closestDef) {
        const list = defenderBlockerCount.get(closestDef.id) || [];
        list.push(off);
        defenderBlockerCount.set(closestDef.id, list);
      }
    }

    // Apply pairwise, double-team (Combo), mass-scaled contact & continuous OU/cumulative SHED dynamics
    for (const [defId, blockers] of defenderBlockerCount.entries()) {
      const def = defAgents.find((d) => d.id === defId);
      if (!def) continue;

      const isComboDouble = blockers.length >= 2;
      const { weightLbs: defWt } = this.getAgentPhysicalTraits(def);
      const defPosUp = def.pos.toUpperCase();
      const isEdgeDef = ['DE', 'LDE', 'RDE', 'EDGE', 'EDGE1', 'EDGE2', 'LOLB', 'ROLB'].includes(defPosUp);
      const isDlOrEdgeDef = ['DT', 'NT', 'DT1', 'DT2', '3T', '0T', '4I', 'DE', 'LDE', 'RDE', 'EDGE', 'EDGE1', 'EDGE2', 'LOLB', 'ROLB'].includes(defPosUp);
      const isLbDef = ['MLB', 'ILB', 'MIKE', 'WILL', 'SAM', 'OLB', 'WLB', 'SLB'].includes(defPosUp);

      // Maintain continuous engagement timer & persistent OU/AR(1) hand-fighting fluctuation (replaces 20 Hz i.i.d. cliff!)
      if (prevEngagedMap.get(def.id)) {
        def.engagedDuration = (def.engagedDuration || 0) + this.dt;
      } else {
        def.engagedDuration = this.dt;
      }
      def.leverageNoiseState =
        (def.leverageNoiseState ?? 0) * 0.86 +
        (noiseAmp > 0 ? this.gaussianRandom() * 1.9 * noiseAmp : 0);

      let shedTriggeredThisTick = false;

      for (const blk of blockers) {
        const dx = def.x - blk.x;
        const dy = def.y - blk.y;
        const dist = Math.max(0.25, Math.hypot(dx, dy));
        const nx = dx / dist;
        const ny = dy / dist;

        let hatBonus = 0;
        const isPassBlock =
          blk.assignment.role === 'PASS_SET' ||
          blk.assignment.role === 'MAX_PROTECT_SCAN' ||
          (blk.assignment.role === 'CHIP_RELEASE' && !ballCarrier) ||
          (blk.assignment.role === 'GAP_ZONE' && Boolean(qb?.playAction?.enabled)) ||
          (blk.assignment.role === 'MAN_BLOCK' && (!ballCarrier || Boolean(qb?.playAction?.enabled)));

        // Calibrated double-team multiplier (BDB 2027: meaningful interior help without Tick-1 +24pt bulldoze)
        const comboBonus = isComboDouble ? (isPassBlock ? 1.09 : 1.11) : 1.0;

        if (blk.assignment.leverage === 'INSIDE_OUT' && Math.abs(blk.x) < Math.abs(def.x)) {
          hatBonus = isPassBlock ? 0.03 : 0.08;
        } else if (
          blk.assignment.leverage === 'OUTSIDE_IN' &&
          Math.abs(blk.x) > Math.abs(def.x)
        ) {
          hatBonus = isPassBlock ? 0.03 : 0.08;
        } else if (blk.assignment.role === 'PULL_TRAP' || blk.assignment.role === 'PULL_LEAD') {
          hatBonus = 0.16;
        }

        const blkRep = blk.repBonus || 0;
        const defRep = def.repBonus || 0;
        const { weightLbs: blkWt } = this.getAgentPhysicalTraits(blk);
        const massBonus = Math.max(-2.4, Math.min(2.4, (blkWt - defWt) * 0.025));

        const isPerimeterStalk = ['WR', 'SL'].includes(blk.pos) && blk.blockRating === undefined;
        const effBlockPwr = blk.blockRating !== undefined ? blk.blockRating : blk.ratings.power;
        const offBase = isPerimeterStalk
          ? blk.ratings.finesse * 0.58 + effBlockPwr * 0.28 + blk.ratings.awareness * 0.14
          : effBlockPwr * 0.50 + blk.ratings.finesse * 0.34 + blk.ratings.awareness * 0.16;

        // Biomechanical & Positional Blocking Mismatch Physics:
        const isQbBlocker = blk.pos === 'QB' || (blk.blockRating !== undefined && blk.blockRating < 58);
        let positionalMismatchPenalty = 0;
        if (isQbBlocker) {
          if (isDlOrEdgeDef) {
            positionalMismatchPenalty = -44; // Immediate ragdoll collapse on QB-vs-DL 1v1
          } else if (isLbDef) {
            positionalMismatchPenalty = -30;
          } else {
            positionalMismatchPenalty = -14;
          }
        } else if (['WR', 'SL'].includes(blk.pos) && isDlOrEdgeDef && effBlockPwr < 80) {
          positionalMismatchPenalty = -24;
        } else if (['WR', 'SL'].includes(blk.pos) && isLbDef && effBlockPwr < 72 && !isComboDouble) {
          positionalMismatchPenalty = -9;
        } else if (blk.pos === 'TE' && isDlOrEdgeDef && effBlockPwr < 82 && !isComboDouble) {
          positionalMismatchPenalty = -Math.round((84 - effBlockPwr) * 0.45);
        }

        let runInitiativeBonus = 0;
        if (!isPassBlock && !isQbBlocker) {
          const snapSurge = Math.max(0, 1.0 - timeSec / 0.45) * 0.40;
          const defDiagCounter = Math.max(0, (def.ratings.awareness - 82) * 0.12);
          const sealBetweenCarrier =
            ballCarrier &&
            Math.sign(blk.x - ballCarrier.x) === Math.sign(def.x - blk.x) &&
            Math.abs(def.x - ballCarrier.x) > Math.abs(blk.x - ballCarrier.x)
              ? 0.28
              : 0;
          runInitiativeBonus = Math.max(0, snapSurge - defDiagCounter) + sealBetweenCarrier;
        }

        // Static talent differential scaled to empirical NFL team dispersion (nflverse Bot-5 vs Top-5: ~13.7% press, ~1.3 YPC)
        // while preserving full snap-level execution variance (blkRep - defRep) & positional mismatch cliffs
        const staticOff =
          (offBase + positionalMismatchPenalty + runInitiativeBonus + massBonus) *
          comboBonus *
          (1 + hatBonus);
        const staticDef =
          def.ratings.power * 0.48 +
          def.ratings.finesse * 0.36 +
          def.ratings.awareness * 0.16;
        const snapRepDelta = (blkRep - defRep) * 0.90;
        // BDB 2027 Edge > Interior pass-rush win rate (EDGE 11.0% > DT 7.28%); on runs DL already gains
        // authentic pre-contact penetration across the 1.6y standoff so engaged 1v1 stays near stalemate!
        const rushRatingBias = isPassBlock
          ? isComboDouble
            ? 0
            : isEdgeDef
            ? -2.2
            : -1.0
          : isComboDouble
          ? 0
          : -0.7;
        const rawDiff =
          (staticOff - staticDef) * 0.40 +
          snapRepDelta +
          rushRatingBias +
          (def.leverageNoiseState ?? 0);
        const netAdv = Math.max(-1, Math.min(1, rawDiff / 24));

        blk.engagedWithId = def.id;
        def.engagedWithId = blk.id;
        blk.leverageScore = +netAdv.toFixed(2);
        def.leverageScore = +(-netAdv).toFixed(2);

        // ---------------------------------------------------------------------
        // CONTINUOUS CUMULATIVE SHEDDING DYNAMICS (Replaces 20 Hz max-of-noise cliff!)
        // Calibrated to BDB 2027: mean TTP ~2.8-3.0s, <2s press ~8-14%, EDGE press > DT press
        // ---------------------------------------------------------------------
        const qbRapid = isQbBlocker && isDlOrEdgeDef ? 7.0 : isQbBlocker && isLbDef ? 3.8 : 1.0;
        if (!shedTriggeredThisTick) {
          if (isPassBlock) {
            const posShedBase = isEdgeDef ? 0.78 : 0.44;
            const skillMod = Math.max(
              0.65,
              Math.min(1.45, 1.0 + (def.ratings.finesse - 85) * 0.009 - (blk.ratings.finesse - 85) * 0.007)
            );
            const winDrive = Math.max(0, def.leverageScore + 0.09);
            const doubleDamp = isComboDouble ? 0.26 : 1.0;
            def.rushProgress =
              (def.rushProgress ?? 0) +
              (this.dt * posShedBase * skillMod * doubleDamp * qbRapid * (0.10 + 0.42 * winDrive + 1.60 * winDrive * winDrive)) /
                blockers.length;
          } else {
            const runShedBase = 0.56;
            const defRunSkill = def.ratings.power * 0.50 + def.ratings.finesse * 0.30 + def.ratings.awareness * 0.20;
            const runSkillMod = Math.max(0.65, Math.min(1.45, 1.0 + (defRunSkill - 85) * 0.009 - (effBlockPwr - 85) * 0.007));
            const runWinDrive = Math.max(0, def.leverageScore + 0.10);
            const doubleDamp = isComboDouble ? 0.36 : 1.0;
            def.rushProgress =
              (def.rushProgress ?? 0) +
              (this.dt * runShedBase * runSkillMod * doubleDamp * qbRapid * (0.12 + 0.48 * runWinDrive + 1.25 * runWinDrive * runWinDrive)) /
                blockers.length;
          }
        }

        const canShed =
          !shedTriggeredThisTick &&
          (!def.shedCooldown || def.shedCooldown === 0) &&
          (def.rushProgress ?? 0) >= 1.0;

        if (canShed) {
          shedTriggeredThisTick = true;
          for (const b2 of blockers) {
            b2.engagedWithId = null;
            b2.recoveryDelay = isQbBlocker ? 0.85 : 0.42;
          }
          def.engagedWithId = null;
          def.engagedDuration = 0;
          def.rushProgress = 0;
          def.shedCooldown = 0.95;
          def.isShedding = true;

          // Post-shed burst directly along QB/carrier closing vector (BDB 2027 post-shed DL speed mean = 3.66 yd/s)
          const targetCarrier = ballCarrier || qb;
          const slipSign =
            targetCarrier && Math.abs(targetCarrier.x - blk.x) > 0.35
              ? Math.sign(targetCarrier.x - blk.x)
              : def.x >= blk.x
              ? 1
              : -1;
          const toTgtX = targetCarrier ? targetCarrier.x - def.x : slipSign * 2.0;
          const toTgtY = targetCarrier ? targetCarrier.y - def.y : isPassBlock ? -3.5 : -2.5;
          const toTgtD = Math.max(0.5, Math.hypot(toTgtX, toTgtY));
          const burstSpd = isPassBlock ? (isEdgeDef ? 4.35 : 3.75) : 3.65;
          const shedVx = (toTgtX / toTgtD) * burstSpd * 0.72 + slipSign * 1.15;
          const shedVy = (toTgtY / toTgtD) * burstSpd;
          this.applyVelocityImpulse(def, shedVx, shedVy, 16.0);

          def.fx = shedVx * 1.4;
          def.fy = shedVy;
          blk.fx = -shedVx * 0.7;
          blk.fy = -shedVy * 0.5;
          break;
        }

        // PULL/TRAP MOMENTUM TRANSFER: pulling blocker kicks out defender ONLY if blocker wins leverage!
        if (
          (blk.assignment.role === 'PULL_TRAP' || blk.assignment.role === 'PULL_LEAD') &&
          !isQbBlocker &&
          netAdv >= 0.02 &&
          Math.hypot(blk.vx, blk.vy) > 2.2
        ) {
          const isForceOrSpill =
            def.defAssignment?.role === 'SPILL' || def.defAssignment?.role === 'FORCE_ALLEY';
          const massKickFactor = Math.max(0.75, Math.min(1.25, blkWt / Math.max(180, defWt)));
          const kickScale = Math.max(
            0.30,
            Math.min(0.88, (0.55 + netAdv * 0.38) * massKickFactor * (isForceOrSpill ? 0.76 : 1.0))
          );
          const targetDefVx = blk.vx * 0.56 * kickScale + nx * 1.25 * kickScale;
          const targetDefVy = blk.vy * 0.56 * kickScale + ny * 1.25 * kickScale;
          def.vx = targetDefVx;
          def.vy = targetDefVy;
          blk.vx *= 0.60;
          blk.vy *= 0.60;
          def.leverageScore = +(-0.46 * kickScale).toFixed(2);
          blk.leverageScore = +(0.46 * kickScale).toFixed(2);
          continue;
        }

        if (isPassBlock) {
          // -------------------------------------------------------------------
          // PASS PROTECTION PROGRESSIVE POCKET HORSESHOE & BULL-RUSH COMPRESSION
          // Unclamped from rigid -3.2y wall: OTs ride speed rushers past QB depth (-4.8..-6.0y),
          // while losing blocks physically yield toward QB (restoring BDB 1.5y clean-vs-pressured gap!)
          // -------------------------------------------------------------------
          const qbRef = qb || offAgents[0];
          const toQbX = qbRef.x - def.x;
          const toQbY = qbRef.y - def.y;
          const toQbLen = Math.max(0.5, Math.hypot(toQbX, toQbY));
          const qx = toQbX / toQbLen;
          const qy = toQbY / toQbLen;
          const washSign = def.x >= qbRef.x ? 1 : -1;

          const posUp = blk.pos.toUpperCase();
          const isTackleBlk = ['LT', 'RT', 'T', 'OT'].includes(posUp);
          const isEdgeMatchup = isTackleBlk || isEdgeDef;
          const massDefFactor = Math.max(0.78, Math.min(1.26, defWt / Math.max(220, blkWt)));

          const targetArcY =
            blk.assignment.gapOrSet === 'JUMP_SET'
              ? blk.startY - 1.35
              : isEdgeMatchup
              ? Math.min(blk.startY - 5.2, qbRef.y - 1.15)
              : Math.min(blk.startY - 3.6, qbRef.y + 1.55);
          const depthRem = Math.max(0, blk.y - targetArcY);

          // Continuous pocket-arc vs bull-collapse blend (zero discontinuous sign-flip at netAdv=0!):
          // Clean/neutral reps wash rushers to the natural 5.55y tackle-box rim (matching BDB T |dx| & EDGE width),
          // while Edge rushers bend back around the apex and losing blocks collapse progressively toward QB!
          const collapseFrac = isEdgeMatchup
            ? Math.max(0, Math.min(1, (-netAdv - 0.14) / 0.48))
            : Math.max(0, Math.min(1, (-netAdv - 0.19) / 0.52));
          const arcSinkY = isEdgeMatchup
            ? depthRem > 0.25
              ? -Math.min(2.35, 1.15 + depthRem * 0.42)
              : -0.62 * (1.0 - Math.max(0, netAdv) * 0.40)
            : depthRem > 0.25
            ? -Math.min(1.45, 0.55 + depthRem * 0.34)
            : -0.30 * (1.0 - Math.max(0, netAdv) * 0.45);
          const qbLatDist = Math.abs(def.x - qbRef.x);
          const rimFade = isEdgeMatchup
            ? Math.max(0.0, Math.min(1.0, (5.55 - qbLatDist) / 1.45))
            : Math.max(0.20, Math.min(1.0, (3.4 - qbLatDist) / 1.5));
          const cornerBendVx =
            isEdgeMatchup && qbLatDist > 5.20 && def.y < qbRef.y + 2.4
              ? -washSign * 0.24 * Math.max(0.15, 0.55 - netAdv)
              : 0;
          const washVx = isEdgeMatchup
            ? washSign * (0.78 + 0.58 * Math.max(-0.2, netAdv)) * rimFade + cornerBendVx
            : washSign * (0.36 + 0.40 * Math.max(-0.2, netAdv)) * rimFade;

          const bullSpeed =
            (isEdgeMatchup ? 1.55 + 1.55 * collapseFrac : 0.95 + 1.25 * collapseFrac) *
            (isEdgeMatchup ? 1.0 : massDefFactor);
          const bendX = isEdgeMatchup && def.y > qbRef.y + 1.2 ? washSign * 0.45 : 0;
          const bullVx = qx * bullSpeed + bendX;
          const bullVy = qy * bullSpeed;

          const tgtDefVx = washVx * (1 - collapseFrac) + bullVx * collapseFrac;
          const tgtDefVy = arcSinkY * (1 - collapseFrac) + bullVy * collapseFrac;
          def.vx = def.vx * 0.28 + tgtDefVx;
          def.vy = def.vy * 0.28 + tgtDefVy;
          blk.vx = def.vx * 0.90;
          blk.vy = def.vy * 0.92;

          // Realistic engaged chest-to-chest standoff (0.64y standard, allowing 0.50y dip/rip hip-clearance)
          const targetStandoff = 0.64;
          if (dist < targetStandoff) {
            const corr = (targetStandoff - dist) * 0.38;
            blk.x -= nx * corr;
            blk.y -= ny * corr;
            def.x += nx * corr;
            def.y += ny * corr;
          }

          blk.fx = nx * (0.6 + netAdv);
          blk.fy = ny * (0.6 + netAdv);
          def.fx = -blk.fx;
          def.fy = -blk.fy;
        } else {
          // -------------------------------------------------------------------
          // RUN BLOCKING MASS-SCALED DRIVE, DL PENETRATION & SIGNED ZONE REACH
          // BDB 2027: pre-contact DL fire delivers authentic backfield penetration;
          // once OL latches, winning/double blocks create vertical & lateral running lanes!
          // -------------------------------------------------------------------
          const massOffShare = blkWt / Math.max(350, blkWt + defWt);
          const massPushScale = 0.74 + massOffShare * 0.54;
          const stalemateOffset = isComboDouble ? 0.16 : 0.00;
          const pushRate = (isComboDouble ? 1.48 : 1.28) * (netAdv + stalemateOffset) * massPushScale;
          let reachTorqueX = 0;
          if (blk.assignment.role === 'GAP_ZONE') {
            const gapCoord = GAP_X_COORDS[blk.assignment.gapOrSet] || GAP_X_COORDS.B_RIGHT;
            const reachDir = Math.sign(gapCoord.dx - blk.startX) || 1;
            // Signed reach torque: winning OL stretches DL laterally (+1.85 yd/s); beaten OL concedes cross-face penetration!
            reachTorqueX = reachDir * Math.max(-0.50, Math.min(1.85, 0.65 + 1.45 * netAdv));
          } else if (blk.assignment.role === 'COMBO_CLIMB' || blk.assignment.role === 'MAN_BLOCK') {
            const levDir =
              blk.assignment.leverage === 'OUTSIDE_IN'
                ? -1
                : blk.assignment.leverage === 'INSIDE_OUT'
                ? 1
                : 0;
            if (levDir !== 0 && netAdv > 0.0) {
              reachTorqueX = levDir * Math.min(0.75, (netAdv + 0.10) * 0.75);
            }
          }

          // Preserve DL initial penetration impulse on early contact (<0.85s) before OL leverage arrests & drives upfield
          const momKeep = timeSec < 0.85 ? 0.56 : 0.36;
          def.vx = def.vx * momKeep + nx * pushRate + reachTorqueX;
          def.vy = def.vy * momKeep + ny * pushRate;
          blk.vx = blk.vx * 0.36 + nx * Math.max(-1.25, pushRate * 0.88) + reachTorqueX * 0.92;
          blk.vy = blk.vy * 0.36 + ny * Math.max(-1.25, pushRate * 0.88);

          blk.fx = nx * (0.8 + netAdv);
          blk.fy = ny * (0.8 + netAdv);
          def.fx = -blk.fx;
          def.fy = -blk.fy;
        }
      }
    }

    // Reset engagedDuration & decay rushProgress for defenders who are no longer engaged with any blocker
    for (const d of defAgents) {
      if (!d.engagedWithId) {
        d.engagedDuration = 0;
        if (d.rushProgress && d.rushProgress > 0) {
          d.rushProgress = Math.max(0, d.rushProgress - this.dt * 0.65);
        }
      }
    }

    // 4. Explicit Euler Position Integration with Biomechanical Bound Limits
    for (const a of agents) {
      a.x = Math.max(-26.2, Math.min(26.2, a.x + a.vx * this.dt));
      a.y = Math.max(-12.0, Math.min(maxFieldY, a.y + a.vy * this.dt));
    }

    // 5. Universal Shoulder-Cylinder Collision Separation (Multi-pass relaxation prevents multi-body stacking)
    this.separateShoulderCylinders(agents, maxFieldY, ballCarrier, true);

    // Strict NFL 1.0-yard Ineligible Receiver Downfield coaching buffer for OL while an option-pass threat is live
    if (
      !ballState.forwardPassThrown &&
      offAgents.some((o) => o.optionPass?.enabled && !o.optionPass.decidedRun && o.y <= 0.0)
    ) {
      for (const ol of offAgents) {
        if (['LT', 'LG', 'C', 'RG', 'RT'].includes(ol.pos) && ol.y > 0.85) {
          ol.y = 0.85;
          if (ol.vy > 0) ol.vy = 0;
        }
      }
    }

    // 6. Update Ball Position & Check Play Termination (Sacks, Pass Flight, Laterals, Option Passes & Tackles)
    if (ballState.state === 'IN_FLIGHT') {
      const elapsedFlight = timeSec - (ballState.throwTimeSec || timeSec);
      const totalFlight = ballState.flightDurationSec || 0.35;
      const u = Math.max(0, Math.min(1, elapsedFlight / totalFlight));

      const passerRef =
        offAgents.find((o) => o.id === ballState.passerId) || qb || offAgents[0];
      const lx = ballState.launchX ?? passerRef.x;
      const ly = ballState.launchY ?? passerRef.y;
      const tx = ballState.targetX ?? lx;
      const ty = ballState.targetY ?? ly + 8.0;

      ballState.x = lx + (tx - lx) * u;
      ballState.y = ly + (ty - ly) * u;
      const arcScale = ballState.isLateral ? 0.05 : 0.14;
      const apexZ = (ballState.isLateral ? 1.65 : 2.0) + Math.hypot(tx - lx, ty - ly) * arcScale;
      ballState.z = 1.9 * (1 - u) + 1.5 * u + 4.0 * (apexZ - 1.7) * u * (1 - u);

      if (u >= 1.0) {
        const targetRec =
          offAgents.find((o) => o.id === ballState.targetReceiverId) || offAgents[0];
        let minDbDist = 12.0;
        let nearestDef: SimAgent | null = null;
        for (const d of defAgents) {
          const dDist = Math.hypot(d.x - targetRec.x, d.y - targetRec.y);
          if (dDist < minDbDist) {
            minDbDist = dDist;
            nearestDef = d;
          }
        }

        if (ballState.isLateral) {
          // Honest NFL Lateral / Pitch Exchange Physics:
          // A backward pass that hits the turf is NEVER an incomplete dead ball — it is a LIVE FREE BALL (FUMBLE)!
          const latDist = Math.hypot(tx - lx, ty - ly);
          const isDownfieldLateral = ly >= -0.2;
          let pitchProb: number;
          if (isDownfieldLateral) {
            // Downfield Catch-Pitch / Hook-and-Lateral:
            // In traffic (<2.4y separation), turnaround downfield laterals have a ruinous 20%-42% live-ball fumble rate!
            // Only when rehearsed and pitched to an uncovered trailer (>=3.2y separation) does muff risk drop to ~3.8%-5.2%.
            const distRisk = Math.max(0, latDist - 3.2) * 0.009;
            const trafficRisk =
              minDbDist < 1.50 ? 0.36 : minDbDist < 2.40 ? 0.21 : minDbDist < 3.20 ? 0.085 : 0.0;
            const baseMuffRate = 0.036 + distRisk + trafficRisk;
            pitchProb = Math.max(0.40, Math.min(0.958, 1.0 - baseMuffRate));
          } else {
            // Rehearsed Behind-LOS Backfield Toss / Lateral Screen
            const distRisk = Math.max(0, latDist - 2.8) * 0.0055;
            const trafficRisk =
              minDbDist < 0.95 ? 0.28 : minDbDist < 1.65 ? 0.11 : minDbDist < 2.40 ? 0.035 : 0.0;
            const baseMuffRate = 0.018 + distRisk + trafficRisk; // ~2.2% short clean toss, ~5.5% wide lateral screen
            pitchProb = Math.max(0.55, Math.min(0.982, 1.0 - baseMuffRate));
          }

          const roll = noiseAmp > 0 ? Math.random() : 0.35;
          if (roll < pitchProb) {
            ballState.state = 'HELD';
            ballState.isLateral = false;
            ballState.carrierId = targetRec.id;
            ballState.x = targetRec.x;
            ballState.y = targetRec.y;
            ballState.z = 1.4;
            ballState.lateralCount = (ballState.lateralCount || 0) + 1;

            targetRec.assignment.role = 'BALL_CARRIER';
            targetRec.caughtAtTimeSec = timeSec;
            targetRec.tackleContactTicks = 0;
            targetRec.stallTicks = 0;

            const wps = targetRec.assignment.waypoints;
            const lastWp = wps.length > 0 ? wps[wps.length - 1] : null;
            const oobDrive = fieldContext?.sidelineObjective === 'STOP_CLOCK_OOB';
            if (
              !lastWp ||
              lastWp.y <= targetRec.y + 4.5 ||
              (oobDrive && Math.abs(targetRec.x) >= 8.0 && targetRec.y > 1.0)
            ) {
              targetRec.waypointOriginX = targetRec.x;
              targetRec.waypointOriginY = targetRec.y;
              targetRec.waypointResetTimeSec = timeSec;
              const isDownfieldHookPitch = targetRec.y > 1.5;
              if (isDownfieldHookPitch && !oobDrive) {
                const alleyX = Math.max(
                  -22.5,
                  Math.min(22.5, targetRec.x + Math.sign(targetRec.x || 1) * 2.2)
                );
                targetRec.facingAngle = Math.PI / 2;
                this.applyVelocityImpulse(
                  targetRec,
                  targetRec.vx * 0.45,
                  Math.max(targetRec.vy, 5.2),
                  15.8
                );
                targetRec.assignment.waypoints = [
                  { x: alleyX, y: targetRec.y + 9.0 },
                  { x: alleyX, y: maxFieldY },
                ];
              } else {
                const sideX =
                  oobDrive && Math.abs(targetRec.x) >= 6.0
                    ? Math.sign(targetRec.x) * 26.1
                    : Math.max(-23.5, Math.min(23.5, targetRec.x + targetRec.vx * 0.6));
                targetRec.assignment.waypoints = [
                  { x: sideX, y: targetRec.y + 8.0 },
                  { x: oobDrive ? Math.sign(sideX || 1) * 26.2 : sideX, y: maxFieldY },
                ];
              }
            }

            return {
              terminated: false,
              reason: null,
              tackledYards: null,
              exoticEvent: targetRec.y > 0.2 ? 'HOOK_AND_LATERAL' : 'BACKWARD_TOSS',
            };
          } else {
            // LIVE-BALL LATERAL FUMBLE ON TURF!
            ballState.state = 'DEAD';
            const bounceBack = isDownfieldLateral ? 3.2 : 4.2;
            const muffSpot = +(Math.min(targetRec.y, ly) - bounceBack).toFixed(2);
            const defRecoverProb = isDownfieldLateral
              ? minDbDist < 2.2
                ? 0.76
                : 0.65
              : minDbDist < 1.8
              ? 0.58
              : minDbDist < 3.0
              ? 0.44
              : 0.34;
            const recRoll = noiseAmp > 0 ? Math.random() : 0.5;
            const lostTurnover = recRoll < defRecoverProb;
            return {
              terminated: true,
              reason: lostTurnover ? 'FUMBLE_LOST' : 'FUMBLE_RECOVERED',
              tackledYards: muffSpot,
            };
          }
        }

        // Forward Pass Arrival -> Evaluate Calibrated Logistic Completion & Interception Model
        const isPressured = Boolean(ballState.pressuredAtRelease);

        let secondDbDist = 12.0;
        for (const d of defAgents) {
          const dDist = Math.hypot(d.x - targetRec.x, d.y - targetRec.y);
          if (dDist > minDbDist + 1e-4 && dDist < secondDbDist) secondDbDist = dDist;
        }

        const isManPrimary = nearestDef?.defAssignment?.role === 'MAN_COV';
        const isGoalLineCompressed =
          fieldContext?.yardLineToGoal !== undefined && fieldContext.yardLineToGoal <= 7.0;
        const airDepth = Math.max(0, targetRec.y);
        const depthCompPenalty =
          Math.max(0, (airDepth - 5.4) * 0.0090) +
          Math.max(0, (airDepth - 14.5) * 0.0085);
        const doubleCovPenalty = secondDbDist < 2.0 ? 0.095 : secondDbDist < 3.1 ? 0.040 : 0.0;
        const zoneTrafficPenalty = !isManPrimary && secondDbDist < 4.5 && airDepth >= 6.0 ? 0.012 : 0.0;
        // BDB 2027 conditional on separation shows Man lowers comp% primarily via tighter separation (2.62y vs 4.24y),
        // with a realistic trail-contest PBU effect when hip-to-hip.
        const manPbuBase = Math.max(0.005, Math.min(0.025, 0.036 - minDbDist * 0.009));
        const manPbuPenalty = isManPrimary ? (isPressured ? manPbuBase * 0.65 : manPbuBase) : 0.0;
        const goalLineCompPenalty = isGoalLineCompressed ? 0.045 : 0.0;
        const rawProb =
          1.0 / (1.0 + Math.exp(-0.82 * (minDbDist - 1.38))) -
          depthCompPenalty -
          doubleCovPenalty -
          zoneTrafficPenalty -
          manPbuPenalty -
          goalLineCompPenalty;
        const throwerSkill =
          ballState.throwerSkill ??
          (passerRef.optionPass?.enabled
            ? passerRef.optionPass.throwerRating
            : passerRef.ratings.finesse);
        const passerAwr =
          passerRef.pos === 'QB' ? passerRef.ratings.awareness : Math.min(84, passerRef.ratings.awareness);
        // Centered at NFL league-average baseline (FIN=88, AWR=88 in canonical_baselines.ts)
        const pressurePenalty = isPressured
          ? Math.max(0.76, Math.min(0.90, 0.84 + (passerAwr - 88) * 0.0032))
          : 1.0;
        const nonQbPenalty = passerRef.pos !== 'QB' && !passerRef.optionPass?.enabled ? -0.10 : 0.0;
        // Empirically anchored (2022-2024 nflverse + BDB 2027): elite ball placement separates most in tight/intermediate
        // windows (<3.2y) while wide-open flats (>4.5y) converge.
        const tightWindowWeight =
          minDbDist < 2.2 ? 1.55 : minDbDist < 3.2 ? 1.20 : minDbDist < 4.5 ? 0.85 : 0.45;
        const depthSkillWeight = airDepth >= 10.0 ? 1.25 : airDepth >= 5.0 ? 1.0 : 0.75;
        const enableDeepWrDpi = Boolean(fieldContext?.enableDeepWrDpi);
        const deepFrac = enableDeepWrDpi ? Math.max(0, Math.min(1.0, (airDepth - 10.0) / 14.0)) : 0;
        // On deep shots (>=14y) with Deep-WR tracking enabled, shift 38% of accuracy weight from pure QB placement to WR tracking/adjustment vs DB ball skills
        const qbDeepWeight = enableDeepWrDpi ? 1.0 - 0.38 * deepFrac : 1.0;
        const qbSkillMod =
          (throwerSkill - 88) * 0.0038 * tightWindowWeight * depthSkillWeight * qbDeepWeight + nonQbPenalty;
        const wrDbScale = fieldContext?.alphaWrDbPhysicsScale ?? 0;
        const wrContestedSkill =
          targetRec.ratings.finesse * 0.72 + targetRec.ratings.power * 0.18 + targetRec.ratings.awareness * 0.10;
        const dbPbuSkill = nearestDef
          ? nearestDef.ratings.finesse * 0.58 + nearestDef.ratings.awareness * 0.42
          : 85;
        // Centered at zero for equal WR/DB (~88 vs 88) so league completion rate stays calibrated while rewarding elite alpha WR / shutdown CB
        const wrDbContestMod =
          wrDbScale > 0
            ? Math.max(
                -0.14,
                Math.min(
                  0.14,
                  (wrContestedSkill - dbPbuSkill) * 0.0048 * tightWindowWeight * wrDbScale
                )
              )
            : 0;
        // Deep-ball WR ball-tracking & adjustment accuracy (Mike Evans / Tyreek Hill / Justin Jefferson trait)
        const wrDeepTrackSkill =
          targetRec.ratings.finesse * 0.45 + targetRec.ratings.awareness * 0.35 + targetRec.ratings.speed * 0.20;
        const dbDeepBallSkill = nearestDef
          ? nearestDef.ratings.awareness * 0.55 + nearestDef.ratings.finesse * 0.45
          : 86;
        const wrDeepTrackMod = enableDeepWrDpi
          ? Math.max(
              -0.14,
              Math.min(
                0.15,
                (wrDeepTrackSkill - dbDeepBallSkill) * 0.0072 * deepFrac * (0.85 + 0.35 * tightWindowWeight) +
                  (wrContestedSkill - dbPbuSkill) * 0.0024 * (1 - deepFrac) * tightWindowWeight
              )
            )
          : 0;
        const compCap = wrDbScale > 0 || enableDeepWrDpi ? (isManPrimary ? 0.82 : 0.85) : isManPrimary ? 0.80 : 0.83;
        const compProb = Math.max(
          0.10,
          Math.min(compCap, rawProb * pressurePenalty + qbSkillMod + wrDbContestMod + wrDeepTrackMod)
        );

        const roll = noiseAmp > 0 ? Math.random() : 0.48;
        const isComplete = roll < compProb;

        if (isComplete) {
          if (
            fieldContext?.yardLineToGoal !== undefined &&
            targetRec.y >= fieldContext.yardLineToGoal
          ) {
            ballState.state = 'CAUGHT';
            ballState.completedPass = true;
            ballState.carrierId = targetRec.id;
            ballState.x = targetRec.x;
            ballState.y = targetRec.y;
            ballState.z = 1.5;
            return {
              terminated: true,
              reason: 'TOUCHDOWN',
              tackledYards: +fieldContext.yardLineToGoal.toFixed(2),
              compProb: +compProb.toFixed(3),
            };
          }

          // Live physics post-catch YAC by default (enabled unless caller explicitly requests instantYacResolution)
          const hasLiveContinuation = fieldContext?.instantYacResolution !== true;
          if (hasLiveContinuation) {
            ballState.state = 'HELD';
            ballState.completedPass = true;
            ballState.catchY = +targetRec.y.toFixed(2);
            ballState.carrierId = targetRec.id;
            ballState.x = targetRec.x;
            ballState.y = targetRec.y;
            ballState.z = 1.4;

            targetRec.assignment.role = 'BALL_CARRIER';
            targetRec.caughtAtTimeSec = timeSec;
            targetRec.tackleContactTicks = 0;
            targetRec.stallTicks = 0;
            // Realistic catch-gather momentum transfer based on route stride & receiver finesse
            const strideKeep = Math.max(0.48, Math.min(0.64, 0.56 + (targetRec.ratings.finesse - 84) * 0.004));
            if (targetRec.vy <= 1.0) {
              // Curl / hitch / comeback gather: stop & plant before turning upfield
              targetRec.facingAngle = Math.PI / 2;
              this.applyVelocityImpulse(targetRec, targetRec.vx * 0.25, Math.max(0.4, targetRec.vy * 0.25), 15.6);
            } else if (targetRec.vy <= 2.4 && Math.abs(targetRec.vx) > 2.0) {
              // Shallow / crossing route in stride: carry moderate momentum into upfield turn
              this.applyVelocityImpulse(targetRec, targetRec.vx * 0.48, Math.max(1.0, targetRec.vy * 0.52), 15.6);
            } else {
              // Vertical / glance / post caught in stride
              this.applyVelocityImpulse(targetRec, targetRec.vx * strideKeep, targetRec.vy * strideKeep, 15.6);
            }
            targetRec.waypointOriginX = targetRec.x;
            targetRec.waypointOriginY = targetRec.y;
            targetRec.waypointResetTimeSec = timeSec;

            const oobDrive = fieldContext?.sidelineObjective === 'STOP_CLOCK_OOB';
            if (oobDrive && Math.abs(targetRec.x) >= 7.2) {
              targetRec.assignment.waypoints = [
                { x: Math.sign(targetRec.x) * 26.2, y: targetRec.y + 4.5 },
              ];
            } else {
              // Shade initial YAC vector slightly away from nearest closing defender toward open grass
              const evadeSign =
                nearestDef && Math.abs(nearestDef.x - targetRec.x) < 4.0
                  ? targetRec.x >= nearestDef.x
                    ? 1
                    : -1
                  : 0;
              const yacX = Math.max(-23.5, Math.min(23.5, targetRec.x + evadeSign * 2.2));
              targetRec.assignment.waypoints = [
                { x: yacX, y: Math.min(maxFieldY, targetRec.y + 8.0) },
                { x: yacX, y: maxFieldY },
              ];
            }

            return {
              terminated: false,
              reason: null,
              tackledYards: null,
              compProb: +compProb.toFixed(3),
            };
          }

          // Legacy instant YAC fallback (only when instantYacResolution: true)
          ballState.state = 'CAUGHT';
          ballState.catchY = +targetRec.y.toFixed(2);
          ballState.carrierId = targetRec.id;
          ballState.x = targetRec.x;
          ballState.y = targetRec.y;
          ballState.z = 1.5;

          const catchY =
            ballState.targetY !== undefined
              ? targetRec.y * 0.35 + ballState.targetY * 0.65
              : targetRec.y;
          const depthYacDamp = Math.max(0.55, 1.0 - Math.max(0, catchY - 7.0) * 0.025);
          const yac = Math.max(
            0.3,
            Math.min(
              5.8,
              ((minDbDist - 0.35) * 0.96 + Math.max(0, targetRec.ratings.speed - 84) * 0.05) * depthYacDamp
            )
          );
          const totalGain = Math.max(0.5, catchY + yac);
          return {
            terminated: true,
            reason: 'COMPLETE',
            tackledYards: +totalGain.toFixed(2),
            compProb: +compProb.toFixed(3),
          };
        } else {
          // Contested pass interception check on incompletion (calibrated to 2.3-2.5% NFL INT/att,
          // driven by window, zone QB-vision undercut, bracket, pressure, thrower accuracy & awareness, and DB ball skills)
          const intWindow = isManPrimary ? 2.35 : 4.10;
          const tightFactor = Math.max(0, (intWindow - minDbDist) / intWindow);
          const bracketBonus = secondDbDist < 2.6 ? 0.032 : secondDbDist < 3.8 ? 0.016 : 0.0;
          const pressureBonus = isPressured ? 0.020 : 0.0;
          // Zone defenders keep eyes on the QB and jump throwing lanes (nflverse: Zone INT% 2.65% > Man INT% 2.25%)
          const zoneEyesBonus = !isManPrimary ? (minDbDist <= 4.8 ? 0.042 : 0.024) : 0.0;
          const dbBallSkillMod = nearestDef
            ? ((nearestDef.ratings.awareness * 0.55 + nearestDef.ratings.finesse * 0.45) - 85) * 0.0012
            : 0;
          // Centered at NFL average starter baseline (FIN=88, AWR=88)
          const skillIntMod =
            throwerSkill < 88
              ? (88 - throwerSkill) * 0.0020
              : -(throwerSkill - 88) * 0.0016;
          const awrIntMod =
            passerRef.pos === 'QB'
              ? passerAwr < 88
                ? (88 - passerAwr) * 0.0013
                : -(passerAwr - 88) * 0.0013
              : 0.0;
          const deepAirHazard = Math.min(0.020, Math.max(0, targetRec.y - 9.0) * 0.0015);
          const intProb = Math.max(
            0.007,
            Math.min(
              0.24,
              (isManPrimary ? 0.011 : 0.034) +
                tightFactor * (isManPrimary ? 0.048 : 0.074) +
                bracketBonus +
                pressureBonus +
                zoneEyesBonus +
                dbBallSkillMod +
                skillIntMod +
                awrIntMod +
                deepAirHazard
            )
          );
          const intRoll = noiseAmp > 0 ? Math.random() : 0.50;

          if (intRoll < intProb) {
            ballState.state = 'DEAD';
            return {
              terminated: true,
              reason: 'INTERCEPTION',
              tackledYards: 0.0,
              compProb: +compProb.toFixed(3),
            };
          }

          // NFL Spot-Foul Defensive Pass Interference (DPI) check on tight downfield incompletions
          // Empirically anchored to nflverse 2022-24 (~1.6-2.2% overall pass DPI; ~10-14% on tight 15y+ Man/trail deep balls)
          if (enableDeepWrDpi && airDepth >= 7.5 && minDbDist <= 2.35 && nearestDef) {
            const isTrailingDb = nearestDef.y <= targetRec.y + 0.85;
            const depthFactor = airDepth >= 22.0 ? 1.80 : airDepth >= 15.0 ? 1.32 : 0.58;
            const tightDpiFactor = minDbDist <= 1.25 ? 1.48 : minDbDist <= 1.85 ? 1.08 : 0.55;
            const wrDpiCraft = wrDeepTrackSkill - 87.0;
            const dbDiscipline = dbDeepBallSkill - 86.0;
            // Underthrow / back-shoulder arbitrage: savvy WR working back through a trailing DB on an underthrown deep shot
            const underthrowBonus =
              airDepth >= 14.5 && isTrailingDb && throwerSkill < 89 && targetRec.ratings.awareness >= 89
                ? 0.036
                : 0.0;
            const baseDpi =
              0.052 *
              depthFactor *
              tightDpiFactor *
              (isTrailingDb ? 1.48 : 0.72) *
              (isManPrimary ? 1.32 : 0.78);
            const skillDpiDelta = (wrDpiCraft * 0.0085 - dbDiscipline * 0.0105) * depthFactor;
            const dpiProb = Math.max(0.004, Math.min(0.34, baseDpi + skillDpiDelta + underthrowBonus));
            const dpiRoll = noiseAmp > 0 ? Math.random() : 0.99;
            if (dpiRoll < dpiProb) {
              ballState.state = 'DEAD';
              const maxSpot = Math.max(1, (fieldContext?.yardLineToGoal ?? 75) - 1);
              const spotYds = Math.min(maxSpot, Math.max(5.0, targetRec.y));
              return {
                terminated: true,
                reason: 'DPI',
                tackledYards: +spotYds.toFixed(2),
                compProb: +compProb.toFixed(3),
                exoticEvent: 'DPI_SPOT_FOUL',
              };
            }
          }

          ballState.state = 'INCOMPLETE';
          ballState.z = 0.1;
          return {
            terminated: true,
            reason: 'INCOMPLETE',
            tackledYards: 0.0,
            compProb: +compProb.toFixed(3),
          };
        }
      }
      return { terminated: false, reason: null, tackledYards: null };
    }

    if (ballCarrier) {
      ballState.x = ballCarrier.x;
      ballState.y = ballCarrier.y;
      ballState.z = 1.4;
      ballState.state = 'HELD';
      ballState.carrierId = ballCarrier.id;

      const crossedLosTime =
        ballCarrier.y >= 0.0 ? timeSec : undefined;

      // A. Goal-Line Touchdown Plane Check
      if (
        fieldContext?.yardLineToGoal !== undefined &&
        ballCarrier.y >= fieldContext.yardLineToGoal
      ) {
        ballState.state = 'DEAD';
        return {
          terminated: true,
          reason: 'TOUCHDOWN',
          tackledYards: +fieldContext.yardLineToGoal.toFixed(2),
          timeToEventSec: crossedLosTime ?? timeSec,
        };
      }

      const isRedZoneOrGoalLine =
        fieldContext?.yardLineToGoal !== undefined && fieldContext.yardLineToGoal <= 18.0;
      const hasSituationContextCarrier = Boolean(
        fieldContext &&
          (isRedZoneOrGoalLine ||
            fieldContext.sidelineObjective !== undefined ||
            fieldContext.extendedMaxTicks !== undefined ||
            fieldContext.cappedYacSweep !== undefined)
      );

      // B. Sideline Out-of-Bounds Check (Clock Stoppage in 2-Minute Drill)
      if (
        (hasSituationContextCarrier ||
          (ballState.lateralCount || 0) > 0 ||
          ballState.completedPass) &&
        Math.abs(ballCarrier.x) >= 25.85
      ) {
        ballState.state = 'DEAD';
        return {
          terminated: true,
          reason: 'OUT_OF_BOUNDS',
          tackledYards: +ballCarrier.y.toFixed(2),
          timeToEventSec: crossedLosTime ?? timeSec,
        };
      }

      // C. Backfield Backward Toss Option on a Ball Carrier (e.g. Dual-QB Pony Pitch)
      if (
        ballCarrier.backwardToss?.enabled &&
        !ballCarrier.backwardToss.executed &&
        timeSec >= ballCarrier.backwardToss.tossTimeSec &&
        ballCarrier.y <= 0.0
      ) {
        const rec = offAgents.find((o) => o.id === ballCarrier.backwardToss!.recipientId);
        if (rec && rec.y <= ballCarrier.y + 0.05) {
          const dist = Math.max(1.2, Math.hypot(rec.x - ballCarrier.x, rec.y - ballCarrier.y));
          const flightDur = Math.max(0.10, Math.min(0.45, dist / 15.5));
          const leadX = Math.max(-25.2, Math.min(25.2, rec.x + rec.vx * flightDur * 0.70));
          const leadY = Math.min(ballCarrier.y - 0.12, rec.y + rec.vy * flightDur * 0.55);

          ballCarrier.backwardToss.executed = true;
          ballState.state = 'IN_FLIGHT';
          ballState.isLateral = true;
          ballState.carrierId = null;
          ballState.passerId = ballCarrier.id;
          ballState.targetReceiverId = rec.id;
          ballState.launchX = ballCarrier.x;
          ballState.launchY = ballCarrier.y;
          ballState.targetX = leadX;
          ballState.targetY = leadY;
          ballState.throwTimeSec = timeSec;
          ballState.flightDurationSec = flightDur;

          ballCarrier.assignment.role = ballCarrier.backwardToss.postTossRole || 'PULL_LEAD';
          if (ballCarrier.backwardToss.postTossWaypoints) {
            ballCarrier.waypointOriginX = ballCarrier.x;
            ballCarrier.waypointOriginY = ballCarrier.y;
            ballCarrier.waypointResetTimeSec = timeSec;
            ballCarrier.assignment.waypoints = ballCarrier.backwardToss.postTossWaypoints.map((w) => ({ ...w }));
          }
          return {
            terminated: false,
            reason: null,
            tackledYards: null,
            exoticEvent: 'BACKWARD_TOSS',
          };
        }
      }

      // D. Non-QB / Dual-QB Run-Pass Double Option Behind LOS (e.g. WR Jet Sweep Double Option)
      if (
        ballCarrier.optionPass?.enabled &&
        !ballCarrier.optionPass.decidedRun &&
        !ballState.forwardPassThrown
      ) {
        const opt = ballCarrier.optionPass;
        if (ballCarrier.y > -0.10 || timeSec > opt.decisionWindowEndSec) {
          opt.decidedRun = true;
        } else if (timeSec >= opt.decisionWindowStartSec) {
          let closestThreatToThrower = 10.0;
          for (const d of defAgents) {
            const dist = Math.hypot(d.x - ballCarrier.x, d.y - ballCarrier.y);
            if (dist < closestThreatToThrower) closestThreatToThrower = dist;
          }

          const isOptionPressured = closestThreatToThrower <= 1.55;
          if (closestThreatToThrower <= 0.88) {
            // Defender hits option passer before tuck or throw
            ballState.state = 'DEAD';
            return {
              terminated: true,
              reason: 'TACKLED',
              tackledYards: +ballCarrier.y.toFixed(2),
              timeToEventSec: crossedLosTime ?? timeSec,
            };
          }

          if (closestThreatToThrower > 1.50) {
            const candidateIds = [opt.primaryReceiverId, opt.secondaryReceiverId].filter(
              (id): id is string => Boolean(id)
            );
            let chosenRec: SimAgent | null = null;
            let bestSep = 0;

            const estBallSpeed = 18.0 + (opt.throwerRating / 100) * 4.5;
            for (const cid of candidateIds) {
              const rec = offAgents.find(
                (o) =>
                  o.id === cid &&
                  (o.assignment.role === 'ROUTE' ||
                    (o.assignment.role === 'CHIP_RELEASE' &&
                      timeSec >= o.assignment.climbOrChipDelaySec))
              );
              if (!rec || rec.y <= ballCarrier.y + 0.5) continue;

              let minDbNow = 15.0;
              let minDbLead = 15.0;
              const estFlight = Math.max(0.18, Math.min(0.75, Math.hypot(rec.x - ballCarrier.x, rec.y - ballCarrier.y) / estBallSpeed));
              const projX = rec.x + rec.vx * estFlight * 0.8;
              const projY = rec.y + rec.vy * estFlight * 0.8;

              for (const d of defAgents) {
                const dNow = Math.hypot(d.x - rec.x, d.y - rec.y);
                const dLead = Math.hypot(d.x + d.vx * estFlight * 0.65 - projX, d.y + d.vy * estFlight * 0.65 - projY);
                if (dNow < minDbNow) minDbNow = dNow;
                if (dLead < minDbLead) minDbLead = dLead;
              }

              const effSep = Math.min(minDbNow, minDbLead * 1.05);
              if (effSep >= opt.separationThresholdYds && effSep > bestSep) {
                bestSep = effSep;
                chosenRec = rec;
              }
            }

            if (chosenRec) {
              // Option throw with realistic air-distance flight & on-the-run/off-platform accuracy penalty
              const passDist = Math.max(3.0, Math.hypot(chosenRec.x - ballCarrier.x, chosenRec.y - ballCarrier.y));
              const flightDuration = this.computePassFlightDuration(passDist, opt.throwerRating, ballCarrier.pos !== 'QB');
              const leadScale = Math.min(0.85, flightDuration * 0.72);
              const leadX = Math.max(-25.4, Math.min(25.4, chosenRec.x + chosenRec.vx * leadScale));
              const leadY = Math.max(0.5, Math.min(maxFieldY - 1.0, chosenRec.y + chosenRec.vy * leadScale));

              const runnerSpd = Math.hypot(ballCarrier.vx, ballCarrier.vy);
              const movePenalty = runnerSpd > 2.0 ? Math.min(22, (runnerSpd - 2.0) * 3.2) : 0;
              const nonQbAccPenalty = ballCarrier.pos !== 'QB' ? 6 : 0;

              opt.decidedRun = true;
              ballState.state = 'IN_FLIGHT';
              ballState.isLateral = false;
              ballState.forwardPassThrown = true;
              ballState.carrierId = null;
              ballState.passerId = ballCarrier.id;
              ballState.targetReceiverId = chosenRec.id;
              ballState.launchX = ballCarrier.x;
              ballState.launchY = ballCarrier.y;
              ballState.targetX = leadX;
              ballState.targetY = leadY;
              ballState.throwTimeSec = timeSec;
              ballState.flightDurationSec = flightDuration;
              ballState.pressuredAtRelease = isOptionPressured;
              ballState.throwerSkill = Math.max(
                42,
                opt.throwerRating - (isOptionPressured ? 14 : 0) - movePenalty - nonQbAccPenalty
              );

              ballCarrier.assignment.role = 'QB_DROP';
              ballCarrier.waypointOriginX = ballCarrier.x;
              ballCarrier.waypointOriginY = ballCarrier.y;
              ballCarrier.waypointResetTimeSec = timeSec;
              ballCarrier.assignment.waypoints = [{ x: ballCarrier.x, y: ballCarrier.y }];

              return {
                terminated: false,
                reason: null,
                tackledYards: null,
                timeToEventSec: timeSec,
                exoticEvent: 'OPTION_PASS',
              };
            } else if (isOptionPressured) {
              // Forced panicked tuck while rusher closes in: lose momentum cleanly and commit to run
              opt.decidedRun = true;
              this.applyVelocityImpulse(ballCarrier, ballCarrier.vx * 0.62, ballCarrier.vy * 0.62, 15.8);
            }
          } else {
            // Rusher in face (0.88..1.05y): abort cock & absorb hit speed penalty
            opt.decidedRun = true;
            this.applyVelocityImpulse(ballCarrier, ballCarrier.vx * 0.58, ballCarrier.vy * 0.58, 15.8);
          }
        }
      }

      // E. Downfield Catch-Pitch Option / Hook & Lateral Exchange (Strictly Backward Legal Lateral)
      if (
        ballCarrier.lateralConfig?.enabled &&
        !ballCarrier.lateralConfig.executed &&
        (ballCarrier.tackleContactTicks || 0) <= 2
      ) {
        const lat = ballCarrier.lateralConfig;
        const sincePossession = timeSec - (ballCarrier.caughtAtTimeSec ?? 0);
        if (sincePossession >= (lat.gatherDelaySec ?? 0.15)) {
          const trailer = offAgents.find((o) => o.id === lat.pitchTargetId);
          if (trailer && trailer.id !== ballCarrier.id) {
            const dist = Math.hypot(trailer.x - ballCarrier.x, trailer.y - ballCarrier.y);
            const maxPitch = lat.maxPitchDist ?? 9.5;
            const dyDrop = ballCarrier.y - trailer.y;
            if (dist >= 1.1 && dist <= maxPitch && dyDrop >= 0.12 && dyDrop <= 3.2) {
              const flightDur = Math.max(0.12, Math.min(0.45, dist / 14.8));
              const leadX = Math.max(-25.2, Math.min(25.2, trailer.x + trailer.vx * flightDur * 0.72));
              const leadY = Math.min(ballCarrier.y - 0.12, trailer.y + trailer.vy * flightDur * 0.55);

              // Check defender convergence on hook carrier vs open leverage on trailing speedster
              let minDefCarrier = 15.0;
              let minDefTrailer = 15.0;
              let pitchLaneBlocked = false;

              const segDx = leadX - ballCarrier.x;
              const segDy = leadY - ballCarrier.y;
              const segLenSq = Math.max(0.5, segDx * segDx + segDy * segDy);

              for (const d of defAgents) {
                const dc = Math.hypot(d.x - ballCarrier.x, d.y - ballCarrier.y);
                const dt = Math.hypot(d.x - leadX, d.y - leadY);
                if (dc < minDefCarrier) minDefCarrier = dc;
                if (dt < minDefTrailer) minDefTrailer = dt;

                // Raycast pitch corridor for lurking defenders
                const tProj = ((d.x - ballCarrier.x) * segDx + (d.y - ballCarrier.y) * segDy) / segLenSq;
                if (tProj > 0.12 && tProj < 0.88) {
                  const px = ballCarrier.x + tProj * segDx;
                  const py = ballCarrier.y + tProj * segDy;
                  if (Math.hypot(d.x - px, d.y - py) < 1.25) {
                    pitchLaneBlocked = true;
                  }
                }
              }

              const collapseRad = lat.defenderCollapseRadius ?? 4.6;
              const minTrailerSep = lat.minTargetSeparation ?? 2.25;
              const isRecklessThreshold = minTrailerSep < 1.8;

              if (
                (!pitchLaneBlocked || isRecklessThreshold) &&
                minDefCarrier <= collapseRad &&
                minDefTrailer >= minTrailerSep &&
                (isRecklessThreshold || minDefTrailer >= minDefCarrier + 0.55)
              ) {
                lat.executed = true;
                ballState.state = 'IN_FLIGHT';
                ballState.isLateral = true;
                ballState.carrierId = null;
                ballState.passerId = ballCarrier.id;
                ballState.targetReceiverId = trailer.id;
                ballState.launchX = ballCarrier.x;
                ballState.launchY = ballCarrier.y;
                ballState.targetX = leadX;
                ballState.targetY = leadY;
                ballState.throwTimeSec = timeSec;
                ballState.flightDurationSec = flightDur;

                // Pitcher immediately turns into a lead blocker sealing the collapsing defender!
                ballCarrier.assignment.role = 'MAN_BLOCK';
                ballCarrier.assignment.primaryTargetId = null;

                return {
                  terminated: false,
                  reason: null,
                  tackledYards: null,
                  exoticEvent: 'HOOK_AND_LATERAL',
                };
              }
            }
          }
        }
      }

      // Run / YAC Play Tackle Resolution with Ratings-Driven Contact Radius, Wrap & Leg Drive
      let defendersInContact = 0;
      let closeContact = 0;
      let soloDef: SimAgent | null = null;
      const isPostCatchCarrier = Boolean(ballState.completedPass);
      const isWrTypeCarrier = ['WR', 'WR1', 'WR2', 'SL', 'SLOT'].includes(ballCarrier.pos.toUpperCase());
      const carrierElusivenessMod = Math.max(-0.08, Math.min(0.08, (85 - ballCarrier.ratings.finesse) * 0.004));
      for (const d of defAgents) {
        const dist = Math.hypot(d.x - ballCarrier.x, d.y - ballCarrier.y);
        // Engaged defenders held/sealed by blockers cannot arm-tackle through a blocker's back
        if (d.engagedWithId && d.leverageScore < 0.22 && dist > 0.66) {
          continue;
        }
        const baseReach = isPostCatchCarrier ? 1.38 : 1.21;
        const defReach = baseReach + (d.ratings.power - 82) * 0.003 + carrierElusivenessMod;
        if (dist < defReach) {
          defendersInContact++;
          if (!soloDef) soloDef = d;
          if (dist < (isPostCatchCarrier ? 0.90 : 0.84)) closeContact++;
        }
      }

      if (defendersInContact > 0) {
        ballCarrier.tackleContactTicks = (ballCarrier.tackleContactTicks || 0) + 1;
        const btkPower = (ballCarrier.ratings.power * 0.55 + ballCarrier.ratings.finesse * 0.45) / 100;
        const soloTackleSkill = soloDef
          ? soloDef.ratings.power * 0.58 + soloDef.ratings.awareness * 0.22 + soloDef.ratings.finesse * 0.20
          : 82;
        const isDbDefender = Boolean(
          soloDef && ['CB', 'CB1', 'CB2', 'NI', 'NCB', 'DB', 'FS', 'SS'].includes(soloDef.pos)
        );
        // Mass-aware mismatch: only heavier backs/TEs/QBs get a size advantage vs DBs (not 185-lb WRs!)
        const isLightDbSolo =
          defendersInContact === 1 &&
          isDbDefender &&
          (!isWrTypeCarrier || ballCarrier.ratings.power >= (soloDef?.ratings.power ?? 75) + 10);
        const powerAdvantage = Math.max(
          0.70,
          Math.min(
            1.45,
            (ballCarrier.ratings.power + (isLightDbSolo ? 14 : isWrTypeCarrier ? -4 : 5)) /
              Math.max(55, soloTackleSkill)
          )
        );
        const breakTackleRoll = noiseAmp > 0 ? Math.random() : 0.50;
        const deepBackfield = ballCarrier.y <= -0.35;
        const atLos = ballCarrier.y > -0.35 && ballCarrier.y <= 0.45;

        const wrElusiveBtkBonus =
          isPostCatchCarrier && isWrTypeCarrier && (fieldContext?.alphaWrDbPhysicsScale ?? 0) > 0
            ? Math.max(
                -0.04,
                Math.min(
                  0.14,
                  (ballCarrier.ratings.finesse - 88) * 0.014 * (fieldContext?.alphaWrDbPhysicsScale ?? 0)
                )
              )
            : 0;
        const baseBtkProb = isPostCatchCarrier
          ? isWrTypeCarrier
            ? Math.max(0.04, 0.09 + wrElusiveBtkBonus)
            : 0.16
          : deepBackfield
          ? 0.12
          : atLos
          ? 0.22
          : 0.28;

        if (
          defendersInContact === 1 &&
          ballCarrier.tackleContactTicks === 2 &&
          breakTackleRoll < baseBtkProb * btkPower * powerAdvantage
        ) {
          // Runner breaks solo arm tackle with biomechanical acceleration cap
          ballCarrier.tackleContactTicks = 0;
          this.applyVelocityImpulse(
            ballCarrier,
            ballCarrier.vx,
            ballCarrier.vy + (deepBackfield ? 0.90 : 1.45) * btkPower,
            15.6
          );
        } else {
          const dragFactor = isPostCatchCarrier
            ? isWrTypeCarrier
              ? 0.50
              : 0.62
            : deepBackfield
            ? 0.50
            : atLos
            ? 0.72
            : defendersInContact >= 2
            ? 0.54
            : isLightDbSolo
            ? 0.85
            : 0.80;
          const legDrive = isPostCatchCarrier
            ? (isWrTypeCarrier ? 0.12 : 0.36) * btkPower * powerAdvantage
            : deepBackfield
            ? 0.0
            : atLos
            ? 0.55 * btkPower * powerAdvantage
            : defendersInContact >= 2
            ? 0.22 * btkPower
            : 0.86 * btkPower * powerAdvantage;
          this.applyVelocityImpulse(
            ballCarrier,
            ballCarrier.vx * dragFactor,
            ballCarrier.vy * dragFactor + legDrive,
            15.6
          );

          for (const d of defAgents) {
            const dist = Math.hypot(d.x - ballCarrier.x, d.y - ballCarrier.y);
            if (dist < 1.24 && (!d.engagedWithId || d.leverageScore >= 0.22 || dist <= 0.74)) {
              this.applyVelocityImpulse(d, ballCarrier.vx * 0.72, ballCarrier.vy * 0.72, 15.6);
            }
          }

          const wrapTicksNeeded =
            defendersInContact >= 2
              ? 2
              : isPostCatchCarrier
              ? isWrTypeCarrier
                ? closeContact >= 1
                  ? 1
                  : 2
                : 3
              : deepBackfield
              ? 2
              : atLos
              ? 3
              : isLightDbSolo
              ? 5
              : 4;
          if (
            (closeContact >= 2 && ballCarrier.tackleContactTicks >= 2) ||
            ballCarrier.tackleContactTicks >= wrapTicksNeeded
          ) {
            ballState.state = 'DEAD';
            return {
              terminated: true,
              reason: ballState.completedPass ? 'COMPLETE' : 'TACKLED',
              tackledYards: +ballCarrier.y.toFixed(2),
              timeToEventSec: crossedLosTime,
            };
          }
        }
      } else {
        ballCarrier.tackleContactTicks = 0;

        // Symmetric Capped YAC NO_FC Model for Runs & Sweeps once runner clears box (y >= 5.8) into open field
        if (
          (!hasSituationContextCarrier ||
            fieldContext?.cappedYacSweep ||
            fieldContext?.sidelineObjective === 'STAY_INBOUNDS') &&
          !isRedZoneOrGoalLine &&
          !ballState.completedPass &&
          ballCarrier.y >= 5.8
        ) {
          let nearestPursuit = 14.0;
          let safetyWallCount = 0;
          for (const d of defAgents) {
            if (d.engagedWithId && d.leverageScore < 0.25) continue;
            const dDist = Math.hypot(d.x - ballCarrier.x, d.y - ballCarrier.y);
            if (d.y >= ballCarrier.y - 3.0 && dDist < nearestPursuit) nearestPursuit = dDist;
            if (d.y >= ballCarrier.y + 1.5 && Math.abs(d.x - ballCarrier.x) < 12.0) {
              safetyWallCount++;
            }
          }
          const isStdDesignedRush =
            !fieldContext?.cappedYacSweep &&
            (ballState.lateralCount || 0) === 0 &&
            ballCarrier.pos !== 'QB';
          const btkSkill =
            (ballCarrier.ratings.power * 0.55 + ballCarrier.ratings.finesse * 0.45) / 100;
          const baseCap = isStdDesignedRush
            ? safetyWallCount >= 2
              ? 2.5
              : safetyWallCount === 1
              ? 3.5
              : 4.8
            : safetyWallCount >= 1
            ? 2.9
            : 5.2;
          const baseExtra = Math.max(
            0.30,
            Math.min(
              baseCap,
              (nearestPursuit - 0.8) * 0.58 + (btkSkill - 0.72) * 1.8
            )
          );
          let breakawayBonus = 0;
          const breakawayThresh = isStdDesignedRush ? 1.45 : 1.55;
          if (noiseAmp > 0 && nearestPursuit >= breakawayThresh) {
            const missProb =
              (safetyWallCount >= 2 ? 0.04 : safetyWallCount === 1 ? 0.08 : 0.14) *
              (btkSkill / 0.80);
            if (Math.random() < missProb) {
              breakawayBonus = isStdDesignedRush
                ? 4.2 + Math.random() * 8.2
                : 3.8 + Math.random() * 4.2;
            }
          }
          const extraYac = Math.min(isStdDesignedRush ? 13.5 : 11.5, baseExtra + breakawayBonus);
          ballState.state = 'DEAD';
          return {
            terminated: true,
            reason: 'TACKLED',
            tackledYards: +(ballCarrier.y + extraYac).toFixed(2),
            timeToEventSec: crossedLosTime ?? timeSec,
          };
        }
      }

      // Forward progress stoppage rule (never whistle an untouched option-passer setting feet behind LOS)
      const settingFeetToPass =
        Boolean(
          ballCarrier.optionPass?.enabled &&
            !ballCarrier.optionPass.decidedRun &&
            !ballState.forwardPassThrown &&
            defendersInContact === 0
        );
      if (timeSec >= 0.55 && !settingFeetToPass) {
        if (Math.hypot(ballCarrier.vx, ballCarrier.vy) < 0.75) {
          ballCarrier.stallTicks = (ballCarrier.stallTicks || 0) + 1;
          if (ballCarrier.stallTicks >= 4) {
            ballState.state = 'DEAD';
            return {
              terminated: true,
              reason: ballState.completedPass ? 'COMPLETE' : 'TACKLED',
              tackledYards: +ballCarrier.y.toFixed(2),
              timeToEventSec: crossedLosTime,
            };
          }
        } else {
          ballCarrier.stallTicks = 0;
        }
      }

      return { terminated: false, reason: null, tackledYards: null, timeToEventSec: crossedLosTime };
    } else if (qb && ballState.state === 'HELD') {
      // PASS PLAY (OR BACKWARD TOSS TRIGGER FROM QB): Ball currently HELD by QB
      ballState.x = qb.x;
      ballState.y = qb.y;
      ballState.z = 1.9;
      ballState.carrierId = qb.id;

      // 0. Check for Scheduled Backward Toss / Lateral Screen Behind LOS (e.g. Jet Touch-Toss or Double-Pass Screen)
      if (
        qb.backwardToss?.enabled &&
        !qb.backwardToss.executed &&
        timeSec >= qb.backwardToss.tossTimeSec
      ) {
        const rec = offAgents.find((o) => o.id === qb.backwardToss!.recipientId);
        if (rec) {
          const dist = Math.max(1.0, Math.hypot(rec.x - qb.x, rec.y - qb.y));
          const flightDur = Math.max(0.10, Math.min(0.50, dist / 16.0));
          const leadX = Math.max(-25.2, Math.min(25.2, rec.x + rec.vx * flightDur * 0.75));
          // Strictly enforce NFL backward pass vector (targetY <= launchY - 0.12)
          const leadY = Math.min(qb.y - 0.12, rec.y + rec.vy * flightDur * 0.55);

          qb.backwardToss.executed = true;
          ballState.state = 'IN_FLIGHT';
          ballState.isLateral = true;
          ballState.carrierId = null;
          ballState.passerId = qb.id;
          ballState.targetReceiverId = rec.id;
          ballState.launchX = qb.x;
          ballState.launchY = qb.y;
          ballState.targetX = leadX;
          ballState.targetY = leadY;
          ballState.throwTimeSec = timeSec;
          ballState.flightDurationSec = flightDur;

          if (qb.backwardToss.postTossRole) {
            qb.assignment.role = qb.backwardToss.postTossRole;
          }
          if (qb.backwardToss.postTossWaypoints) {
            qb.waypointOriginX = qb.x;
            qb.waypointOriginY = qb.y;
            qb.waypointResetTimeSec = timeSec;
            qb.assignment.waypoints = qb.backwardToss.postTossWaypoints.map((w) => ({ ...w }));
          }

          return {
            terminated: false,
            reason: null,
            tackledYards: null,
            exoticEvent: 'BACKWARD_TOSS',
          };
        }
      }

      // 1. Check for Physical Sack on QB before throw
      for (const d of defAgents) {
        const dist = Math.hypot(d.x - qb.x, d.y - qb.y);
        if (dist < 0.88 && (!d.engagedWithId || (d.leverageScore >= 0.34 && dist < 0.72) || dist < 0.62)) {
          ballState.state = 'DEAD';
          return {
            terminated: true,
            reason: 'SACK',
            tackledYards: +qb.y.toFixed(2),
            timeToEventSec: timeSec,
          };
        }
      }

      // 2. Evaluate Read Progression & Pass Launch Timing
      const routes = offAgents.filter(
        (a) =>
          a.assignment.role === 'ROUTE' ||
          (a.assignment.role === 'CHIP_RELEASE' && timeSec >= a.assignment.climbOrChipDelaySec) ||
          (a.assignment.role === 'MAX_PROTECT_SCAN' && timeSec >= 1.70 && a.assignment.waypoints.length > 0)
      );

      if (routes.length > 0) {
        const designedHookLateralTarget = routes.find((r) => r.lateralConfig?.enabled);
        const isPA = Boolean(qb.playAction?.enabled);
        const meshDur = qb.playAction?.meshDurationSec ?? 1.25;
        const isGoalLine =
          fieldContext?.yardLineToGoal !== undefined && fieldContext.yardLineToGoal <= 7;
        const maxConceptDepth = Math.max(
          0,
          ...routes.flatMap((r) => r.assignment.waypoints.map((w) => w.y))
        );
        const isQuickConcept = maxConceptDepth <= 6.8;

        const rushRoles = new Set([
          'RUSH_GAP',
          'CONTAIN_EDGE',
          'BLITZ_A',
          'BLITZ_EDGE',
          'BLITZ_RUN_GAP',
          'CROSS_DOG',
          'BLITZ_EDGE_CRASH',
          'SPILL',
        ]);
        const rushIntentCount = defAgents.filter((d) => {
          const role = d.defAssignment?.role;
          return (
            Boolean(role && rushRoles.has(role)) ||
            (role === 'MAN_COV' && d.defAssignment?.manTargetId === 'QB')
          );
        }).length;
        const isBlitzLook = rushIntentCount >= 5;

        const effectiveMeshDur = isBlitzLook ? Math.min(meshDur, 0.72) : Math.min(meshDur, 0.88);
        const inPAMesh = isPA && timeSec < effectiveMeshDur;
        const paMinReady = isPA ? effectiveMeshDur + 0.25 : 0;

        // QB processing speed & anticipation anchored to 2022-2024 nflverse TTT / sack spreads (centered at NFL starter baseline AWR=88)
        const qbAwrDelta = qb.ratings.awareness - 88;
        const awrReadStepMod = Math.max(-0.09, Math.min(0.12, -qbAwrDelta * 0.008));
        const awrReadBaseMod = Math.max(-0.12, Math.min(0.16, -qbAwrDelta * 0.012));
        const awrCleanThreshMod = Math.max(-0.32, Math.min(0.42, -qbAwrDelta * 0.032));

        const hasDesignedScramble = Boolean(qb.designedScrambleRead?.enabled);
        const getRouteReadyTime = (r: SimAgent): number => {
          if (r.lateralConfig?.enabled) return 1.65;
          const depth = Math.max(0, ...r.assignment.waypoints.map((w) => w.y));
          let depthReady =
            depth <= 7.0
              ? 1.95
              : depth <= 12.5
              ? 2.35
              : depth <= 16.5
              ? 2.70
              : 3.00;
          if (isQuickConcept) {
            depthReady = depth <= 7.0 ? 1.48 : 1.85;
          } else if (isGoalLine) {
            depthReady = Math.min(1.65, depthReady);
          } else if (isBlitzLook) {
            depthReady = Math.max(1.45, depthReady - 0.22);
          } else if (hasDesignedScramble) {
            // Designed Clear-Out Read-3 Scramble uses snappy alert/clear-out progression (Reads 1-2 checked by ~2.25s)
            depthReady = depth <= 8.5 ? 1.78 : depth <= 13.5 ? 2.02 : 2.18;
          }
          const baseReadStep =
            isQuickConcept || isGoalLine ? 0.25 : isBlitzLook ? 0.28 : hasDesignedScramble ? 0.28 : 0.46;
          const baseReadBase =
            isQuickConcept ? 1.45 : isGoalLine ? 1.68 : isBlitzLook ? 1.72 : hasDesignedScramble ? 1.88 : 2.25;
          const readStep = Math.max(0.18, baseReadStep + awrReadStepMod);
          const readBase = Math.max(1.25, baseReadBase + awrReadBaseMod);
          const readSeqFloor = readBase + Math.max(0, (r.readOrder ?? 3) - 1) * readStep;
          return Math.max(paMinReady, depthReady + awrReadBaseMod * 0.5, readSeqFloor);
        };

        const routeReadyTimes = routes.map(getRouteReadyTime);
        const maxRouteReady = Math.max(...routeReadyTimes);
        const maxProgressionTime = designedHookLateralTarget
          ? Math.max(paMinReady, 1.85)
          : isQuickConcept
          ? Math.min(2.25, maxRouteReady + 0.20)
          : isGoalLine
          ? Math.min(2.40, Math.max(paMinReady + 0.25, maxRouteReady + 0.15))
          : isBlitzLook
          ? Math.min(2.75, Math.max(paMinReady + 0.35, maxRouteReady + 0.20))
          : Math.min(3.70, Math.max(2.90, maxRouteReady + 0.45 + Math.max(0, -qbAwrDelta * 0.015)));

        let closestRusherDist = 10.0;
        for (const d of defAgents) {
          if (d.y < 2.5) {
            const dist = Math.hypot(d.x - qb.x, d.y - qb.y);
            // Engaged defenders pressure the pocket via pocketIntegrity/pressuredAtRelease,
            // but cannot phantom-sack QB from 1.15y away through an OL's torso!
            const engShield = !d.engagedWithId ? 0.0 : d.leverageScore >= 0.42 ? 0.45 : 0.88;
            const effDist = dist + engShield;
            if (effDist < closestRusherDist) closestRusherDist = effDist;
          }
        }

        // Case A: SACK DURING PLAY-ACTION MESH (free rusher crashing unblocked off the fake)
        if (inPAMesh && closestRusherDist < 0.95 && timeSec >= 0.55) {
          ballState.state = 'DEAD';
          return {
            terminated: true,
            reason: 'SACK',
            tackledYards: +qb.y.toFixed(2),
            timeToEventSec: timeSec,
          };
        }

        if (inPAMesh) {
          return {
            terminated: false,
            reason: null,
            tackledYards: null,
            timeToEventSec: timeSec,
          };
        }

        // Case B: Dropback or post-mesh pass execution
        const imminentSack =
          closestRusherDist < (isPA ? 1.16 : isBlitzLook ? 1.14 : 1.20) &&
          timeSec >= (isPA ? Math.max(1.28, effectiveMeshDur + 0.36) : 1.15);
        const hasQuickOutlet = routes.some(
          (r) =>
            r.lateralConfig?.enabled ||
            Math.max(0, ...r.assignment.waypoints.map((w) => w.y)) <= 10.0
        );
        const awScale = qb.ratings.awareness / 100;
        const mobilityEscapeBonus = Math.max(-0.02, Math.min(0.06, (qb.ratings.speed - 78) * 0.003));
        // Per-tick (20 Hz) hot-throw & imminent-escape probabilities; PA obeys authentic pocket/edge-contain hazard
        // (nflverse 2022-2024: PA sack rate ~6.75% vs straight dropback ~7.31%)
        const hotThrowChance = isPA
          ? hasQuickOutlet
            ? awScale * 0.11
            : awScale * 0.06
          : isGoalLine
          ? awScale * 0.12
          : isBlitzLook
          ? hasQuickOutlet
            ? awScale * 0.16
            : awScale * 0.08
          : hasQuickOutlet
          ? awScale * 0.045
          : awScale * 0.025;
        const imminentEscapeChance = isPA
          ? Math.max(0.08, (hasQuickOutlet ? awScale * 0.24 : awScale * 0.14) + mobilityEscapeBonus)
          : isGoalLine
          ? awScale * 0.18
          : isBlitzLook
          ? hasQuickOutlet
            ? awScale * 0.30
            : awScale * 0.16
          : Math.max(0.06, awScale * 0.12 + mobilityEscapeBonus);
        const throwRoll = noiseAmp > 0 ? Math.random() : 0.5;

        if (imminentSack && throwRoll >= imminentEscapeChance) {
          ballState.state = 'DEAD';
          return {
            terminated: true,
            reason: 'SACK',
            tackledYards: +qb.y.toFixed(2),
            timeToEventSec: timeSec,
          };
        }

        const hotPressureThrow =
          !imminentSack &&
          hasQuickOutlet &&
          throwRoll < hotThrowChance &&
          (isPA
            ? closestRusherDist < 1.55 && timeSec >= Math.max(paMinReady + 0.12, 1.35)
            : isBlitzLook || isGoalLine
            ? closestRusherDist < 1.80 && timeSec >= Math.max(paMinReady, 1.25)
            : closestRusherDist < 1.38 && timeSec >= Math.max(paMinReady, 2.25));

        const throwHot = (imminentSack && throwRoll < imminentEscapeChance) || hotPressureThrow;

        // Read Versatility: elite processors recognize safety double-coverage brackets ("Calvin Johnson Bracket")
        // and immediately progress to reads #2/#3/#4, whereas tunnel-vision QBs force throws into brackets or hold for sacks.
        const awrBracketDiag = Math.max(0.20, Math.min(1.0, (qb.ratings.awareness - 72) / 22));
        const getRecCovDists = (rec: SimAgent) => {
          let d1 = 12.0;
          let d2 = 12.0;
          let hasExplicitBracket = false;
          for (const d of defAgents) {
            const dist = Math.hypot(d.x - rec.x, d.y - rec.y);
            if (d.defAssignment?.role === 'BRACKET_TOP' && dist < 4.5) hasExplicitBracket = true;
            if (dist < d1) {
              d2 = d1;
              d1 = dist;
            } else if (dist < d2) {
              d2 = dist;
            }
          }
          return { minDbDist: d1, secondDbDist: d2, hasExplicitBracket };
        };

        let hasCleanRhythmOpen = false;
        let hasReadyHookLateral = false;
        let rhythmTarget: SimAgent | null = null;
        let bestOpenSep = 0;
        const preRead3Ceiling =
          qb.designedScrambleRead?.enabled && !qb.designedScrambleRead.evaluated
            ? qb.designedScrambleRead.afterReadOrder ?? 2
            : 99;
        if (!throwHot) {
          const orderedRouteIdx = routes
            .map((rec, i) => ({ rec, i, order: rec.readOrder ?? 3 }))
            .sort((a, b) => a.order - b.order);
          for (const { rec, i, order } of orderedRouteIdx) {
            if (order > preRead3Ceiling) continue;
            if (timeSec < routeReadyTimes[i]) continue;
            const { minDbDist, secondDbDist, hasExplicitBracket } = getRecCovDists(rec);
            if (minDbDist > bestOpenSep) bestOpenSep = minDbDist;
            if (rec.lateralConfig?.enabled && minDbDist >= 1.85) {
              hasReadyHookLateral = true;
              if (!rhythmTarget) rhythmTarget = rec;
            }
            const isBracketed =
              (hasExplicitBracket && minDbDist < 3.40) || (secondDbDist < 2.55 && minDbDist < 2.40);
            const baseCleanThresh = isBlitzLook || isQuickConcept || isGoalLine ? 2.15 : 2.65;
            const cleanThresh = Math.max(1.80, baseCleanThresh + awrCleanThreshMod);
            // High-versatility QB skips a genuinely double-covered primary read to progress to open backside reads
            if (minDbDist >= cleanThresh && !(isBracketed && awrBracketDiag >= 0.55)) {
              hasCleanRhythmOpen = true;
              if (!rhythmTarget) rhythmTarget = rec;
            }
          }
        }

        // First-Class Designed Scramble-as-Read-#3 (IF/THEN Engineered Grass Void Inspection)
        // Reads ONLY live observable kinematics inside the engineered void corridor (zero hidden-role oracle!).
        // IF Read 1/2 covered & void corridor clear -> tuck and explode into void (DESIGNED_SCRAMBLE_READ3);
        // ELSE (void plugged by Spy/LB/flat defender) -> immediately pivot to Read #4 fallback outlet!
        let forceRead4FallbackPass = false;
        if (
          qb.designedScrambleRead?.enabled &&
          !qb.designedScrambleRead.evaluated &&
          !imminentSack &&
          !throwHot &&
          !hasCleanRhythmOpen &&
          !hasReadyHookLateral
        ) {
          const cfg = qb.designedScrambleRead;
          const afterOrder = cfg.afterReadOrder ?? 2;
          let maxPriorReady = cfg.minDecisionTimeSec;
          for (let i = 0; i < routes.length; i++) {
            if ((routes[i].readOrder ?? 3) <= afterOrder && routeReadyTimes[i] > maxPriorReady) {
              maxPriorReady = routeReadyTimes[i];
            }
          }
          const read3CheckTime = Math.max(cfg.minDecisionTimeSec, maxPriorReady + 0.06);
          if (timeSec >= read3CheckTime) {
            cfg.evaluated = true;
            let defendersInVoid = 0;
            let launchGateBlocked = false;
            const firstWp = cfg.scrambleWaypoints[0] ?? { x: cfg.voidCorridorCenterX, y: 0.0 };
            const gateMidX = (qb.x + firstWp.x) * 0.5;
            const gateMidY = (qb.y + firstWp.y) * 0.5;
            const segDx = cfg.voidCorridorCenterX - qb.x;
            const segDy = 4.2 - 0.5;
            const segLenSq = Math.max(1.0, segDx * segDx + segDy * segDy);
            for (const d of defAgents) {
              const isPinned = Boolean(d.engagedWithId && d.leverageScore < 0.22);
              if (isPinned) continue;
              const px = d.x + d.vx * 0.25;
              const py = d.y + d.vy * 0.25;
              // 1. Downfield second-level grass void (y >= 0.4..voidCorridorMaxY)
              const inVoidNow =
                Math.abs(d.x - cfg.voidCorridorCenterX) <= cfg.voidCorridorHalfWidthX &&
                d.y >= 0.4 &&
                d.y <= cfg.voidCorridorMaxY;
              const inVoidProj =
                Math.abs(px - cfg.voidCorridorCenterX) <= cfg.voidCorridorHalfWidthX &&
                py >= 0.4 &&
                py <= cfg.voidCorridorMaxY;
              // 2. Kinematic Spy/Hook detection (zero hidden role oracle!):
              //    Low-vertical-velocity second-level defender hovering directly in front of QB or across the void mouth
              const tProj = Math.max(
                0,
                Math.min(1, ((d.x - qb.x) * segDx + (d.y - 0.5) * segDy) / segLenSq)
              );
              const mouthDist = Math.hypot(d.x - (qb.x + tProj * segDx), d.y - (0.5 + tProj * segDy));
              const hoveringSpyOrHook =
                d.y >= 1.2 &&
                d.y <= 5.4 &&
                Math.abs(d.vy) < 2.2 &&
                (mouthDist <= 2.35 || (Math.abs(d.x - qb.x) <= 2.2 && d.y <= 4.6));
              if (inVoidNow || inVoidProj || hoveringSpyOrHook) {
                defendersInVoid++;
              }
              // 3. Check whether an unblocked pass rusher directly blocks the escape launch path to firstWp
              const distToMid = Math.hypot(d.x - gateMidX, d.y - gateMidY);
              const distToFirst = Math.hypot(d.x - firstWp.x, d.y - firstWp.y);
              if ((distToMid < 1.65 || distToFirst < 1.55) && d.y <= 1.0) {
                launchGateBlocked = true;
              }
            }

            // Realistic QB void-recognition precision (raw AWR < 82 occasionally misreads a Spy; sharp QBs diagnose cleanly)
            const misreadProb = noiseAmp > 0 ? Math.max(0, (82 - qb.ratings.awareness) * 0.015) : 0;
            const misreadVoid = misreadProb > 0 && Math.random() < misreadProb;
            const voidOpen =
              !launchGateBlocked &&
              (defendersInVoid <= (cfg.maxDefendersInVoid ?? 0) || (misreadVoid && defendersInVoid === 1));

            if (voidOpen) {
              qb.assignment.role = 'BALL_CARRIER';
              qb.assignment.waypoints = cfg.scrambleWaypoints.map((w) => ({ ...w }));
              qb.waypointOriginX = qb.x;
              qb.waypointOriginY = qb.y;
              qb.waypointResetTimeSec = timeSec;
              return {
                terminated: false,
                reason: null,
                tackledYards: null,
                timeToEventSec: timeSec,
                exoticEvent: 'DESIGNED_SCRAMBLE_READ3',
              };
            } else {
              cfg.voidPlugged = true;
              forceRead4FallbackPass = true;
            }
          }
        } else if (qb.designedScrambleRead?.voidPlugged && !throwHot && !hasCleanRhythmOpen && !hasReadyHookLateral) {
          forceRead4FallbackPass = true;
        }

        // Improvised Dropback Scramble Escape (calibrated to 2022-2024 nflverse: ~3% pocket, ~7% mid-mobile, ~9% raw-mobile)
        // Triggers when pocket is collapsing or coverage clamps down past 2.25s; directly deterred by an active QB_SPY!
        const hasActiveSpy = defAgents.some(
          (d) => d.defAssignment?.role === 'QB_SPY' && !d.engagedWithId && Math.hypot(d.x - qb.x, d.y - qb.y) < 7.5
        );
        const scrambleWindow =
          routes.length >= 2 &&
          !hasDesignedScramble &&
          !isQuickConcept &&
          !isGoalLine &&
          !imminentSack &&
          !throwHot &&
          !hasCleanRhythmOpen &&
          !hasReadyHookLateral &&
          timeSec >= 2.25 &&
          (closestRusherDist < 2.60 || (timeSec >= maxProgressionTime - 0.15 && bestOpenSep < 2.35));

        if (scrambleWindow && noiseAmp > 0) {
          const spdFactor = Math.max(0.08, Math.min(1.0, (qb.ratings.speed - 71) / 21));
          const spyDamp = hasActiveSpy ? 0.38 : 1.0;
          // Per-tick (20 Hz) hazard across ~6-12 eligible late-dropback ticks yields ~3% pocket / ~7-9% mobile scramble rate
          const scrambleProb = (0.008 + spdFactor * 0.036) * spyDamp;
          if (Math.random() < scrambleProb) {
            let nearRusherX = 0;
            let nearRusherD = 99;
            for (const d of defAgents) {
              if (d.y < 3.5) {
                const dist = Math.hypot(d.x - qb.x, d.y - qb.y);
                if (dist < nearRusherD) {
                  nearRusherD = dist;
                  nearRusherX = d.x;
                }
              }
            }
            const escapeDir = nearRusherX >= qb.x ? -1 : 1;
            const laneX = Math.max(-14.0, Math.min(14.0, qb.x + escapeDir * 4.8));
            qb.assignment.role = 'BALL_CARRIER';
            qb.assignment.waypoints = [
              { x: laneX, y: Math.max(-2.0, qb.y + 3.5) },
              { x: Math.max(-18.0, Math.min(18.0, laneX + escapeDir * 2.5)), y: 6.5 },
              { x: Math.max(-20.0, Math.min(20.0, laneX + escapeDir * 3.5)), y: 18.0 },
            ];
            qb.waypointOriginX = qb.x;
            qb.waypointOriginY = qb.y;
            qb.waypointResetTimeSec = timeSec;
            return {
              terminated: false,
              reason: null,
              tackledYards: null,
              timeToEventSec: timeSec,
              exoticEvent: 'QB_SCRAMBLE',
            };
          }
        }

        if (
          timeSec >= maxProgressionTime ||
          hasCleanRhythmOpen ||
          hasReadyHookLateral ||
          throwHot ||
          forceRead4FallbackPass
        ) {
          let bestRec = routes[0];
          if (!throwHot && !forceRead4FallbackPass && rhythmTarget) {
            bestRec = rhythmTarget;
          } else {
            let bestTargetScore = -999;
            const fallbackId = forceRead4FallbackPass ? qb.designedScrambleRead?.fallbackReceiverId : undefined;

            for (let i = 0; i < routes.length; i++) {
              const rec = routes[i];
              const { minDbDist, secondDbDist, hasExplicitBracket } = getRecCovDists(rec);
              const routeDepth = Math.max(0, ...rec.assignment.waypoints.map((w) => w.y));
              const deepDiffPenalty = -Math.max(0, (rec.y - 8.0) * 0.10);
              const hookPriorityBonus =
                rec.lateralConfig?.enabled && minDbDist >= 1.85 ? 8.50 : 0.0;
              const hotOutletBonus =
                throwHot && (rec.lateralConfig?.enabled || routeDepth <= 10.5) ? 2.25 : 0.0;
              const fallbackBonus = fallbackId && rec.id === fallbackId ? 2.65 : 0.0;
              const notYetReadyPenalty =
                !throwHot && !forceRead4FallbackPass && timeSec < routeReadyTimes[i] ? -1.40 : 0.0;
              // Bracket avoidance scales with QB Read Versatility (awareness): elite processors pivot cleanly off doubled WR1
              const isBracketed =
                (hasExplicitBracket && minDbDist < 3.50) || (secondDbDist < 2.65 && minDbDist < 2.55);
              const bracketAvoidPenalty = isBracketed ? -3.10 * awrBracketDiag : 0.0;
              const readOrd = rec.readOrder ?? 3;
              // Tunnel-vision low-awareness QBs overweight Read #1; elite processors evaluate Reads #2/#3 evenly
              const read1Weight = 1.90 + Math.max(0, 86 - qb.ratings.awareness) * 0.045;
              const read2Weight = 1.05 + Math.max(0, qb.ratings.awareness - 85) * 0.035;
              const readBonus =
                (readOrd === 1
                  ? read1Weight
                  : readOrd === 2
                  ? read2Weight
                  : readOrd >= 4 && (throwHot || forceRead4FallbackPass)
                  ? 0.90
                  : 0.35 + Math.max(0, qb.ratings.awareness - 88) * 0.030) + hookPriorityBonus;
              // When Deep-WR Tracking & NFL Spot-Foul DPI are active, QBs recognize 1-on-1 isolated Alpha WR mismatches deep
              let deepAlphaBonus = 0.0;
              if (fieldContext?.enableDeepWrDpi && rec.y >= 10.5 && secondDbDist >= 3.8 && rec.ratings.finesse >= 90) {
                let nearD: SimAgent | null = null;
                let nearDist = 99;
                for (const d of defAgents) {
                  const dd = Math.hypot(d.x - rec.x, d.y - rec.y);
                  if (dd < nearDist) {
                    nearDist = dd;
                    nearD = d;
                  }
                }
                const wrEdge =
                  (rec.ratings.finesse * 0.5 + rec.ratings.speed * 0.5) -
                  (nearD ? nearD.ratings.finesse * 0.5 + nearD.ratings.speed * 0.5 : 85);
                deepAlphaBonus = Math.max(0.20, Math.min(1.85, 0.45 + wrEdge * 0.15));
              }
              const targetScore =
                minDbDist +
                readBonus +
                deepDiffPenalty +
                deepAlphaBonus +
                hotOutletBonus +
                fallbackBonus +
                notYetReadyPenalty +
                bracketAvoidPenalty;
              if (targetScore > bestTargetScore) {
                bestTargetScore = targetScore;
                bestRec = rec;
              }
            }
          }

          const passDist = Math.max(3.0, Math.hypot(bestRec.x - qb.x, bestRec.y - qb.y));
          const flightDuration = this.computePassFlightDuration(passDist, qb.ratings.finesse, qb.pos !== 'QB');
          const lastWp = bestRec.assignment.waypoints[bestRec.assignment.waypoints.length - 1];
          const nearFinalWp =
            Boolean(lastWp) && Math.hypot(bestRec.x - lastWp.x, bestRec.y - lastWp.y) <= 2.2;
          const leadScale = nearFinalWp
            ? Math.min(0.20, flightDuration * 0.22)
            : Math.min(0.55, flightDuration * 0.50);
          const leadX = Math.max(-25.5, Math.min(25.5, bestRec.x + bestRec.vx * leadScale));
          const leadY = Math.max(-4.0, Math.min(maxFieldY - 1.0, bestRec.y + bestRec.vy * leadScale));

          let pressuredAtThrow = false;
          for (const d of defAgents) {
            const role = d.defAssignment?.role;
            if (
              role &&
              ['HOOK_CURL', 'CURL_FLAT', 'DEEP_ZONE', 'DEEP_THIRD', 'DEEP_HALF', 'QUARTERS_MATCH', 'ROBBER', 'BRACKET_TOP'].includes(role)
            ) {
              continue;
            }
            if (role === 'MAN_COV' && d.defAssignment?.manTargetId !== 'QB') continue;
            if (d.y < 3.0) {
              const dist = Math.hypot(d.x - qb.x, d.y - qb.y);
              // Calibrated QB pressure halo: includes engaged bull-rush pocket compression (<1.98y when winning leverage)
              if (
                dist < 1.65 ||
                (d.engagedWithId && d.leverageScore >= 0.12 && dist < 1.98) ||
                ((!d.engagedWithId || d.leverageScore >= 0.28) && dist < 2.25)
              ) {
                pressuredAtThrow = true;
                break;
              }
            }
          }

          ballState.state = 'IN_FLIGHT';
          ballState.isLateral = false;
          ballState.forwardPassThrown = true;
          ballState.carrierId = null;
          ballState.passerId = qb.id;
          ballState.targetReceiverId = bestRec.id;
          ballState.launchX = qb.x;
          ballState.launchY = qb.y;
          ballState.targetX = leadX;
          ballState.targetY = leadY;
          ballState.throwTimeSec = timeSec;
          ballState.flightDurationSec = flightDuration;
          ballState.throwerSkill = qb.ratings.finesse;
          ballState.pressuredAtRelease = pressuredAtThrow;

          return {
            terminated: false,
            reason: null,
            tackledYards: null,
            timeToEventSec: timeSec,
            exoticEvent: forceRead4FallbackPass ? 'DESIGNED_SCRAMBLE_FALLBACK_PASS' : undefined,
          };
        }
      }
    }

    return { terminated: false, reason: null, tackledYards: null };
  }

  private resolveRunBlockTarget(
    off: SimAgent,
    defAgents: SimAgent[],
    level: 'PRIMARY' | 'SECONDARY'
  ): SimAgent | null {
    const explicitId =
      level === 'PRIMARY'
        ? off.assignment.primaryTargetId
        : off.assignment.secondaryTargetId;

    if (explicitId) {
      const explicit = defAgents.find((d) => d.id === explicitId);
      // Only use explicit target if he is actually aligned in or near the blocker's lateral sector
      // (Prevents crossover X-blocking when defensive fronts flip NT and 3T!)
      const maxSectorSpan = level === 'PRIMARY' ? 2.6 : 4.2;
      if (explicit && Math.abs(explicit.startX - off.startX) <= maxSectorSpan) {
        return explicit;
      }
    }

    if (level === 'PRIMARY') {
      // Find nearest 1st-level down lineman / edge defender in the blocker's sector
      const firstLevel = defAgents.filter(
        (d) => d.startY <= 2.2 && Math.abs(d.startX - off.startX) <= 2.6
      );
      if (firstLevel.length > 0) {
        firstLevel.sort(
          (a, b) =>
            Math.hypot(a.x - off.x, a.y - off.y) - Math.hypot(b.x - off.x, b.y - off.y)
        );
        return firstLevel[0];
      }
      return this.findNearestDefenderNear(defAgents, off.x, off.y + 0.6, 3.2);
    } else {
      // Find nearest 2nd-level linebacker / box safety in the blocker's climb corridor
      const secondLevel = defAgents.filter(
        (d) => d.startY > 1.0 && d.startY <= 6.5 && Math.abs(d.startX - off.startX) <= 4.2
      );
      if (secondLevel.length > 0) {
        secondLevel.sort(
          (a, b) =>
            Math.hypot(a.x - off.x, a.y - off.y) - Math.hypot(b.x - off.x, b.y - off.y)
        );
        return secondLevel[0];
      }
      return null;
    }
  }

  private resolveBlockerTarget(
    off: SimAgent,
    defAgents: SimAgent[],
    prevEngagedMap?: Map<string, string | null>
  ): SimAgent | null {
    const coverageRoles = [
      'HOOK_CURL',
      'CURL_FLAT',
      'DEEP_ZONE',
      'DEEP_THIRD',
      'DEEP_HALF',
      'QUARTERS_MATCH',
      'ROBBER',
    ];
    const isActiveRusher = (d: SimAgent) => {
      const role = d.defAssignment?.role;
      if (role && coverageRoles.includes(role)) return false;
      if (role === 'MAN_COV' && d.defAssignment?.manTargetId !== 'QB') return false;
      return d.y < 3.4 && d.y > -7.8;
    };

    if (off.assignment.primaryTargetId) {
      const explicit = defAgents.find((d) => d.id === off.assignment.primaryTargetId);
      if (explicit && Math.abs(explicit.x - off.x) <= 3.6) {
        if (off.assignment.role === 'PASS_SET') {
          const eng = prevEngagedMap ? prevEngagedMap.get(explicit.id) : explicit.engagedWithId;
          const alreadyBlockedByTeammate = Boolean(eng && eng !== off.id);
          // Awareness-driven Stunt/Twist Pass-Off: if explicit target crossed out of our gap (>1.85y away)
          // and an unblocked looper enters our lane, high-awareness OL (>=83) passes off cleanly!
          const passOffAwrReach = off.ratings.awareness >= 83 ? 2.6 : 1.75;
          const explicitCrossedOut = Math.abs(explicit.x - off.startX) > 1.95;
          const threateningFreeRusher = defAgents.find((d) => {
            if (d.id === explicit.id || !isActiveRusher(d)) return false;
            const dEng = prevEngagedMap ? prevEngagedMap.get(d.id) : d.engagedWithId;
            if (dEng && dEng !== off.id) return false;
            return Math.abs(d.x - off.x) <= passOffAwrReach && d.y <= 3.5 && d.y > -7.5;
          });
          if ((!alreadyBlockedByTeammate && !explicitCrossedOut) || !threateningFreeRusher) {
            return explicit;
          }
          if (threateningFreeRusher) {
            return threateningFreeRusher;
          }
        } else {
          return explicit;
        }
      }
    }

    if (off.assignment.role === 'PASS_SET') {
      const isLT = off.pos === 'LT' || off.startX < -2.4;
      const isRT = off.pos === 'RT' || off.startX > 2.4;
      const isLG = off.pos === 'LG' || (off.startX >= -2.4 && off.startX < -0.8);
      const isRG = off.pos === 'RG' || (off.startX <= 2.4 && off.startX > 0.8);
      const isC = off.pos === 'C' || Math.abs(off.startX) <= 0.8;

      const activeRushers = defAgents.filter(isActiveRusher);

      const isFreeOrMine = (d: SimAgent) => {
        const eng = prevEngagedMap ? prevEngagedMap.get(d.id) : d.engagedWithId;
        return !eng || eng === off.id;
      };

      // Dynamic Half-Slide Protection Detection: slide Center + Guard toward interior side with heavier threat density
      const leftIntCount = activeRushers.filter((d) => d.x >= -3.2 && d.x < 0.0).length;
      const rightIntCount = activeRushers.filter((d) => d.x > 0.0 && d.x <= 3.2).length;
      const slideSign = rightIntCount > leftIntCount ? 1 : -1;

      if (isLT || isRT) {
        const flankRushers = activeRushers.filter((d) =>
          isLT
            ? d.x <= off.startX + 0.9 && d.x >= -8.8
            : d.x >= off.startX - 0.9 && d.x <= 8.8
        );
        // Prioritize widest unblocked edge threat first, or closest looper crossing into our C/B gap
        flankRushers.sort((a, b) => Math.abs(b.x) - Math.abs(a.x));
        const unblockedFlank = flankRushers.find(isFreeOrMine);
        if (unblockedFlank) return unblockedFlank;
        if (flankRushers.length > 0) return flankRushers[0];
      }

      if (isLG) {
        const leftInterior = activeRushers.filter((d) => d.x >= -3.4 && d.x <= 0.15);
        leftInterior.sort((a, b) => Math.hypot(a.x - off.x, a.y - off.y) - Math.hypot(b.x - off.x, b.y - off.y));
        const unblocked = leftInterior.find(isFreeOrMine);
        if (unblocked) return unblocked;
        if (leftInterior.length > 0) return leftInterior[0];
      }

      if (isRG) {
        const rightInterior = activeRushers.filter((d) => d.x >= -0.15 && d.x <= 3.4);
        rightInterior.sort((a, b) => Math.hypot(a.x - off.x, a.y - off.y) - Math.hypot(b.x - off.x, b.y - off.y));
        const unblocked = rightInterior.find(isFreeOrMine);
        if (unblocked) return unblocked;
        if (rightInterior.length > 0) return rightInterior[0];
      }

      if (isC) {
        const aGapRushers = activeRushers.filter((d) => Math.abs(d.x) <= 1.65);
        aGapRushers.sort((a, b) => Math.hypot(a.x - off.x, a.y - off.y) - Math.hypot(b.x - off.x, b.y - off.y));
        const unblocked = aGapRushers.find(isFreeOrMine);
        if (unblocked) return unblocked;
        // Slide to help double-team the heavier interior side (3T / mugged A-gap)
        const slideHelp = activeRushers.filter((d) =>
          slideSign > 0 ? d.x >= -0.5 && d.x <= 2.9 : d.x <= 0.5 && d.x >= -2.9
        );
        if (slideHelp.length > 0) {
          slideHelp.sort((a, b) => Math.abs(a.x) - Math.abs(b.x));
          return slideHelp[0];
        }
      }

      const nearbyRushers = activeRushers.filter(
        (d) => Math.hypot(d.x - off.x, d.y - off.y) <= 3.8
      );
      const unblockedNearby = nearbyRushers.find(isFreeOrMine);
      if (unblockedNearby) return unblockedNearby;
      if (nearbyRushers.length > 0) return nearbyRushers[0];
    }

    return this.findNearestDefenderNear(defAgents, off.x, off.y + 0.8, 3.5);
  }

  private findNearestDefenderNear(
    defAgents: SimAgent[],
    x: number,
    y: number,
    maxRadius: number
  ): SimAgent | null {
    let best: SimAgent | null = null;
    let bestDist = maxRadius;
    for (const d of defAgents) {
      const dist = Math.hypot(d.x - x, d.y - y);
      if (dist < bestDist) {
        bestDist = dist;
        best = d;
      }
    }
    return best;
  }

  private computePassFlightDuration(passDist: number, throwerArm: number, isNonQb = false): number {
    const armFactor = 1.0 - ((throwerArm - 80) / 100) * 0.12 + (isNonQb ? 0.06 : 0.0);
    return Math.max(
      0.35,
      Math.min(2.60, (0.36 + passDist * 0.032 + passDist * passDist * 0.00038) * armFactor)
    );
  }

  private computeScrimmageGainEpa(
    gain: number,
    isTouchdown: boolean,
    fieldContext?: SimFieldContext
  ): number {
    return evaluatePlaySuccess(
      gain,
      isTouchdown ? 'TOUCHDOWN' : 'TACKLED',
      fieldContext
    ).epa;
  }

  private followWaypoints(
    agent: SimAgent,
    elapsedSec: number,
    speedYps: number
  ): Waypoint2D {
    const wps = agent.assignment.waypoints;
    if (!wps || wps.length === 0) {
      return { x: agent.x, y: agent.y };
    }
    const effElapsed = Math.max(0, elapsedSec - (agent.waypointResetTimeSec || 0));
    const moveStartDelay = agent.preSnapMotion?.enabled || (agent.waypointResetTimeSec ?? 0) > 0 ? 0.0 : 0.16;
    const runT = Math.max(0, effElapsed - moveStartDelay);
    let remDist = runT <= 0 ? 0 : speedYps * (runT - 0.24 * (1.0 - Math.exp(-runT / 0.24)));
    let curX = agent.waypointOriginX ?? agent.startX;
    let curY = agent.waypointOriginY ?? agent.startY;

    for (const wp of wps) {
      const segLen = Math.hypot(wp.x - curX, wp.y - curY);
      if (remDist <= segLen || segLen < 1e-4) {
        const t = segLen < 1e-4 ? 1 : remDist / segLen;
        return {
          x: curX + (wp.x - curX) * t,
          y: curY + (wp.y - curY) * t,
        };
      }
      remDist -= segLen;
      curX = wp.x;
      curY = wp.y;
    }
    return wps[wps.length - 1];
  }

  private steerAgentToward(
    agent: SimAgent,
    goalX: number,
    goalY: number,
    maxSpeed: number,
    mode: 'SPRINT' | 'FOOTWORK' = 'SPRINT',
    defaultFacingAngle = Math.PI / 2,
    timeSec = 1.0
  ): void {
    const dx = goalX - agent.x;
    const dy = goalY - agent.y;
    const dist = Math.hypot(dx, dy);

    let snapScale = 1.0;
    if (timeSec < 0.55) {
      const isStaticOff = agent.side === 'OFF' && !agent.preSnapMotion?.enabled;
      const posUp = agent.pos.toUpperCase();
      const isOlPos = ['LT', 'LG', 'C', 'RG', 'RT', 'OT', 'OG', 'OL', 'T', 'G'].includes(posUp);
      const isEdgeDl = ['DE', 'LDE', 'RDE', 'EDGE', 'EDGE1', 'EDGE2', 'LOLB', 'ROLB'].includes(posUp);
      const isInteriorDl = ['DT', 'NT', 'DT1', 'DT2', '3T', '0T', '4I'].includes(posUp);
      const isDefRusher =
        agent.side === 'DEF' &&
        Boolean(
          agent.defAssignment &&
            ['RUSH_GAP', 'CONTAIN_EDGE', 'BLITZ_A', 'BLITZ_EDGE', 'BLITZ_RUN_GAP', 'CROSS_DOG', 'BLITZ_EDGE_CRASH', 'SPILL'].includes(
              agent.defAssignment.role
            )
        );
      // BDB 2027 snap-count asymmetry: OL initiates on snap count (~0.08-0.10s), EDGE reacts fast (~0.10s), DT (~0.13s)
      const reactLatency = isStaticOff
        ? isOlPos
          ? agent.assignment.role === 'PASS_SET'
            ? 0.10
            : 0.08
          : 0.14
        : isDefRusher
        ? isInteriorDl
          ? 0.13
          : isEdgeDl
          ? 0.10
          : 0.20
        : agent.side === 'DEF'
        ? 0.20
        : 0.0;
      if (reactLatency > 0 && timeSec < reactLatency + 0.18) {
        snapScale = Math.max(0.18, Math.min(1.0, (timeSec - reactLatency + 0.08) / 0.22));
      }
    }
    const effMaxSpeed = maxSpeed * snapScale;

    if (dist < 0.08) {
      const spd = Math.hypot(agent.vx, agent.vy);
      if (spd > 0.05) {
        const brakeDv = Math.min(spd, 10.5 * this.dt);
        agent.vx -= (agent.vx / spd) * brakeDv;
        agent.vy -= (agent.vy / spd) * brakeDv;
      } else {
        agent.vx = 0;
        agent.vy = 0;
      }
      return;
    }

    if (mode === 'FOOTWORK') {
      // Athletic Backpedal / Kick-Slide / Pocket Drop:
      // Player translates directly toward goal with critical-damping arrival while keeping eyes facing the play!
      agent.facingAngle = defaultFacingAngle;
      const desiredSpeed = Math.min(effMaxSpeed, dist * 5.2);
      const desVx = (dx / dist) * desiredSpeed;
      const desVy = (dy / dist) * desiredSpeed;

      const { footworkAccelYps2 } = this.getPositionalKinematics(agent);
      const dvx = desVx - agent.vx;
      const dvy = desVy - agent.vy;
      const dv = Math.hypot(dvx, dvy);
      const maxAccel = footworkAccelYps2 * snapScale;
      const maxDv = maxAccel * this.dt;

      if (dv > maxDv && dv > 1e-4) {
        agent.vx += (dvx / dv) * maxDv;
        agent.vy += (dvy / dv) * maxDv;
      } else {
        agent.vx = desVx;
        agent.vy = desVy;
      }
      return;
    }

    // SPRINT / TURN-AND-RUN MODE:
    const targetAngle = Math.atan2(dy, dx);
    const currentSpeed = Math.hypot(agent.vx, agent.vy);
    const dotMotion = agent.vx * dx + agent.vy * dy;
    if (agent.facingAngle === undefined) {
      agent.facingAngle = targetAngle;
    } else if (currentSpeed >= 1.5 && dotMotion > 0) {
      let velDiff = Math.atan2(agent.vy, agent.vx) - agent.facingAngle;
      while (velDiff > Math.PI) velDiff -= Math.PI * 2;
      while (velDiff < -Math.PI) velDiff += Math.PI * 2;
      if (Math.abs(velDiff) > Math.PI * 0.55) {
        // Transitioning out of backward-facing FOOTWORK while already moving toward goal: align hips with momentum
        agent.facingAngle = Math.atan2(agent.vy, agent.vx);
      }
    }

    let angleDiff = targetAngle - agent.facingAngle;
    while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
    while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;

    // At near-standstill (< 3.0 yd/s), humans pivot their hips in place rapidly without a wide turning radius
    if (currentSpeed < 3.0) {
      const lowSpeedTurnRate = 12.5 * this.dt;
      const clampedDelta = Math.max(-lowSpeedTurnRate, Math.min(lowSpeedTurnRate, angleDiff));
      agent.facingAngle += clampedDelta;
    } else {
      const centripetalMaxTurnRate = 13.5 / Math.max(1.8, currentSpeed);
      const effectiveTurnRate = Math.min(this.maxTurnRateRadSec, centripetalMaxTurnRate);
      const maxDeltaAngle = effectiveTurnRate * this.dt;
      const clampedAngleDelta = Math.max(-maxDeltaAngle, Math.min(maxDeltaAngle, angleDiff));
      agent.facingAngle += clampedAngleDelta;
    }

    const isHipFlip = Math.abs(angleDiff) > Math.PI * 0.70; // > 126 degrees hip flip
    const isSharpCut = Math.abs(angleDiff) > Math.PI * 0.44; // > 79 degrees cut
    const safeTurnSpeed = isHipFlip ? 2.4 : isSharpCut ? Math.min(effMaxSpeed * 0.72, 5.4) : effMaxSpeed;
    const desiredSpeed = Math.min(safeTurnSpeed, dist * 4.8);

    const desVx = Math.cos(agent.facingAngle) * desiredSpeed;
    const desVy = Math.sin(agent.facingAngle) * desiredSpeed;

    const { maxLinearAccelYps2 } = this.getPositionalKinematics(agent);
    const dvx = desVx - agent.vx;
    const dvy = desVy - agent.vy;
    const dv = Math.hypot(dvx, dvy);
    const isBraking = desVx * agent.vx + desVy * agent.vy < 0;
    const speedFrac = Math.min(1.0, currentSpeed / Math.max(1.0, maxSpeed));
    const taperedAccel = maxLinearAccelYps2 * Math.max(0.40, 1.0 - 0.46 * speedFrac);
    const maxLinearAccel = isBraking
      ? Math.min(10.5, maxLinearAccelYps2 + 1.8)
      : taperedAccel * snapScale;
    const maxDv = maxLinearAccel * this.dt;

    if (dv > maxDv && dv > 1e-4) {
      agent.vx += (dvx / dv) * maxDv;
      agent.vy += (dvy / dv) * maxDv;
    } else {
      agent.vx = desVx;
      agent.vy = desVy;
    }
  }

  private applyVelocityImpulse(
    agent: SimAgent,
    targetVx: number,
    targetVy: number,
    maxAccel = 15.2
  ): void {
    const dvx = targetVx - agent.vx;
    const dvy = targetVy - agent.vy;
    const dv = Math.hypot(dvx, dvy);
    const maxDv = maxAccel * this.dt;
    if (dv > maxDv && dv > 1e-4) {
      agent.vx += (dvx / dv) * maxDv;
      agent.vy += (dvy / dv) * maxDv;
    } else {
      agent.vx = targetVx;
      agent.vy = targetVy;
    }
  }

  private evaluateFrameMetrics(
    agents: SimAgent[],
    timeSec: number,
    playTerminated: boolean,
    termReason: PlayTickSnapshot['terminationReason'],
    tackledYards: number | null,
    ballState?: BallState,
    releasePocketIntegrity?: number | null,
    fieldContext?: SimFieldContext
  ): {
    pocketIntegrity: number;
    trenchNetYards: number;
    expectedEpa: number;
    epBefore: number;
    epAfter: number;
    isSuccessfulPlay: boolean;
    isEpaSuccess: boolean;
    isFirstDown: boolean;
    down: 1 | 2 | 3 | 4;
    distance: number;
    yardLineToGoal: number;
  } {
    const off = agents.filter((a) => a.side === 'OFF');
    const def = agents.filter((a) => a.side === 'DEF');
    const qb =
      (ballState?.passerId ? off.find((a) => a.id === ballState.passerId) : undefined) ??
      (ballState?.carrierId
        ? off.find((a) => a.id === ballState.carrierId && a.assignment.role === 'QB_DROP')
        : undefined) ??
      off.find((a) => a.assignment.role === 'QB_DROP') ??
      off.find((a) => a.isSnapRecipient) ??
      off.find((a) => a.pos === 'QB') ??
      off[0];
    const carrier = off.find((a) => a.assignment.role === 'BALL_CARRIER');

    const packOutcome = (
      pocketIntegrity: number,
      trenchNetYards: number,
      gain: number,
      reason: PlayTickSnapshot['terminationReason'],
      turnoverSpot?: number | null
    ) => {
      const ev = evaluatePlaySuccess(gain, reason, fieldContext, turnoverSpot);
      return {
        pocketIntegrity,
        trenchNetYards,
        expectedEpa: ev.epa,
        epBefore: ev.epBefore,
        epAfter: ev.epAfter,
        isSuccessfulPlay: ev.isSuccessfulPlay,
        isEpaSuccess: ev.isEpaSuccess,
        isFirstDown: ev.isFirstDown,
        down: ev.down,
        distance: ev.distance,
        yardLineToGoal: ev.yardLineToGoal,
      };
    };

    // -------------------------------------------------------------------------
    // 0. RUINOUS LIVE-BALL LATERAL / BACKFIELD FUMBLE EPA SPIKES
    // -------------------------------------------------------------------------
    if (termReason === 'FUMBLE_LOST') {
      const spot = tackledYards ?? 0;
      return packOutcome(0.0, -1.5, spot, 'FUMBLE_LOST', spot);
    }

    if (termReason === 'FUMBLE_RECOVERED') {
      const spot = tackledYards ?? -5.0;
      return packOutcome(25.0, -0.8, spot, 'FUMBLE_RECOVERED');
    }

    // -------------------------------------------------------------------------
    // BIFURCATED EVALUATION: RUN PLAY vs PASS PLAY
    // -------------------------------------------------------------------------
    if (carrier && !ballState?.completedPass) {
      const losLinemen = off.filter(
        (a) => ['LT', 'LG', 'C', 'RG', 'RT'].includes(a.pos) && Math.abs(a.startY) <= 1.5
      );
      const avgTrenchY =
        losLinemen.reduce((acc, a) => {
          const disp = Math.max(-2.5, Math.min(2.5, a.y - a.startY));
          return acc + disp + a.leverageScore * 0.4;
        }, 0) / Math.max(1, losLinemen.length);

      const netGain = (tackledYards !== null ? tackledYards : carrier.y) - 0.0;
      return packOutcome(100.0, +avgTrenchY.toFixed(2), netGain, termReason ?? 'TACKLED');
    }

    // 2. PASS PLAY EVALUATION
    // Pass Pocket integrity: proximity from closest rusher to QB while QB holds the ball (freeze once thrown/caught!)
    let pocketIntegrity = releasePocketIntegrity ?? 100.0;
    if (!ballState || (ballState.state === 'HELD' && !ballState.completedPass && !ballState.forwardPassThrown)) {
      let minRushDist = 9.0;
      const coverageRoles = [
        'HOOK_CURL',
        'CURL_FLAT',
        'DEEP_ZONE',
        'DEEP_THIRD',
        'DEEP_HALF',
        'QUARTERS_MATCH',
        'ROBBER',
      ];
      for (const d of def) {
        if (d.defAssignment && coverageRoles.includes(d.defAssignment.role)) continue;
        if (d.defAssignment?.role === 'MAN_COV' && d.y > 1.2) continue;
        if (d.y < 3.5) {
          const dx = (d.x - qb.x) / 1.15;
          const dy = d.y - qb.y;
          const dist = Math.hypot(dx, dy);
          // Smooth continuous engaged-blocker pocket shield (no discontinuous jump at leverageScore=0.38!):
          // Cleanly anchored OL holds buffer ~1.62y; losing bull-rush shrinks buffer continuously down to 0.32y!
          const heldBuffer = d.engagedWithId
            ? Math.max(0.32, 1.62 - Math.max(0, d.leverageScore - 0.10) * 2.15)
            : 0.0;
          const effectiveDist = dist + heldBuffer;
          if (effectiveDist < minRushDist) minRushDist = effectiveDist;
        }
      }
      pocketIntegrity = Math.max(0, Math.min(100, ((minRushDist - 0.72) / 2.20) * 100));
    }

    // OL trench displacement in pass protection (measures pocket depth anchor relative to start)
    const passBlockers = off.filter((a) => ['LT', 'LG', 'C', 'RG', 'RT'].includes(a.pos));
    const avgPassOlY =
      passBlockers.reduce((acc, a) => acc + (a.y - a.startY + a.leverageScore * 0.45), 0) /
      Math.max(1, passBlockers.length);

    if (termReason === 'SACK') {
      const sackYards = tackledYards !== null ? tackledYards : qb.y;
      return packOutcome(0.0, +avgPassOlY.toFixed(2), Math.min(-1.0, sackYards), 'SACK');
    }

    if (termReason === 'INCOMPLETE') {
      return packOutcome(+pocketIntegrity.toFixed(1), +avgPassOlY.toFixed(2), 0.0, 'INCOMPLETE');
    }

    if (termReason === 'DPI') {
      const spotYds = tackledYards !== null ? tackledYards : Math.max(8.0, ballState?.targetY ?? 15.0);
      return packOutcome(+pocketIntegrity.toFixed(1), +avgPassOlY.toFixed(2), spotYds, 'DPI');
    }

    if (termReason === 'INTERCEPTION') {
      const spot = ballState?.targetY ?? tackledYards ?? 8.0;
      return packOutcome(+pocketIntegrity.toFixed(1), +avgPassOlY.toFixed(2), 0.0, 'INTERCEPTION', spot);
    }

    if (
      termReason === 'COMPLETE' ||
      termReason === 'TOUCHDOWN' ||
      (ballState?.completedPass &&
        (termReason === 'TACKLED' ||
          termReason === 'OUT_OF_BOUNDS' ||
          termReason === 'WHISTLE'))
    ) {
      const gain = tackledYards !== null ? tackledYards : carrier ? carrier.y : 7.0;
      return packOutcome(
        +pocketIntegrity.toFixed(1),
        +avgPassOlY.toFixed(2),
        gain,
        termReason === 'TOUCHDOWN' ? 'TOUCHDOWN' : 'COMPLETE'
      );
    }

    if (ballState?.completedPass && carrier) {
      return packOutcome(
        +pocketIntegrity.toFixed(1),
        +avgPassOlY.toFixed(2),
        carrier.y,
        'COMPLETE'
      );
    }

    // Live in-progress pass frame: estimate continuous EPA anchored to down/distance/yardline
    const skill = off.filter((a) => a.assignment.role === 'ROUTE');
    let bestSep = 0;
    for (const rec of skill) {
      let nearestDb = 10;
      for (const d of def) {
        const dist = Math.hypot(d.x - rec.x, d.y - rec.y);
        if (dist < nearestDb) nearestDb = dist;
      }
      const depthFactor = Math.max(0.2, (rec.y + 2) / 14);
      bestSep = Math.max(bestSep, nearestDb * depthFactor);
    }

    const down: 1 | 2 | 3 | 4 = fieldContext?.down ?? 1;
    const yardLineToGoal = Math.max(1, Math.min(99, fieldContext?.yardLineToGoal ?? 75));
    const distance = Math.max(1, Math.min(fieldContext?.distance ?? 10, yardLineToGoal));
    const epBefore = +computeExpectedPoints(down, distance, yardLineToGoal).toFixed(2);
    const expectedEpa = +(
      -0.35 +
      (pocketIntegrity / 100) * 0.55 +
      Math.max(-1.5, Math.min(1.0, avgPassOlY)) * 0.22 +
      Math.min(1.4, bestSep * 0.18)
    ).toFixed(2);

    return {
      pocketIntegrity: +pocketIntegrity.toFixed(1),
      trenchNetYards: +avgPassOlY.toFixed(2),
      expectedEpa,
      epBefore,
      epAfter: +(epBefore + expectedEpa).toFixed(2),
      isSuccessfulPlay: expectedEpa > 0,
      isEpaSuccess: expectedEpa > 0,
      isFirstDown: false,
      down,
      distance,
      yardLineToGoal,
    };
  }
}

// ============================================================================
// MACRO FORMATION & PERSONNEL ROCK-PAPER-SCISSORS (TEMPORALLY PRIOR MATCHUP)
// ============================================================================

export interface MacroRPSAnalysis {
  offPersonnel: string;
  defPersonnel: string;
  offConceptCategory: 'PASS' | 'RUN' | 'PLAY_ACTION';
  boxDefendersCount: number;
  blockersCount: number;
  boxDifferential: number; // blockers - boxDefenders (>0: Offense Run Advantage)
  verdict:
    | 'FAVORABLE_OFFENSE'
    | 'NEUTRAL'
    | 'FAVORABLE_DEFENSE'
    | 'SEVERE_DEFENSE_COUNTER'
    | 'EXPLOSIVE_OFFENSE_COUNTER';
  headline: string;
  tacticalDetail: string;
  recommendedAudible: string;
}

export function evaluateMacroMatchup(
  offPersonnel: string,
  offPlayId: string,
  offCategory: 'PASS' | 'RUN' | 'PLAY_ACTION',
  defCall: string,
  agents: SimAgent[]
): MacroRPSAnalysis {
  const defs = agents.filter((a) => a.side === 'DEF');
  const offs = agents.filter((a) => a.side === 'OFF');

  // Determine Defensive Personnel
  let defPersonnel = '4-2-5 NICKEL';
  if (defCall.startsWith('BASE_34_')) {
    defPersonnel = '3-4 BASE';
  } else if (defCall.startsWith('BASE_43_')) {
    defPersonnel = '4-3 BASE HEAVY';
  } else if (defCall.startsWith('DIME_') || defCall.includes('MUG') || defCall.includes('CROSSDOG')) {
    defPersonnel = '3-2-6 DIME / MUG';
  } else if (defCall.startsWith('GOAL_LINE_')) {
    defPersonnel = '6-2 GOAL LINE';
  } else if (defCall.startsWith('NICKEL_') || defCall.includes('SAFETY_BLITZ')) {
    defPersonnel = '4-2-5 NICKEL';
  }

  // Box Count (defenders within +/- 4.8 yards laterally and within 5.2 yards of LOS)
  const boxDefendersCount = defs.filter(
    (d) => Math.abs(d.startX) <= 4.8 && d.startY <= 5.2
  ).length;

  // Offensive Box Blockers (offensive line, tight ends, blocking backs in the tackle box)
  const blockerRoles: BlockRoleType[] = [
    'PASS_SET',
    'MAX_PROTECT_SCAN',
    'CHIP_RELEASE',
    'MAN_BLOCK',
    'GAP_ZONE',
    'COMBO_CLIMB',
    'PULL_LEAD',
    'PULL_TRAP',
  ];
  const boxBlockersCount = offs.filter(
    (o) => blockerRoles.includes(o.assignment.role) && Math.abs(o.startX) <= 5.2
  ).length;
  const boxDifferential = boxBlockersCount - boxDefendersCount;

  // Detect Play-Action
  const isPlayAction =
    offCategory === 'PLAY_ACTION' ||
    offPlayId.startsWith('PA_') ||
    offPlayId.includes('_BOOT') ||
    offs.some((a) => a.playAction?.enabled);

  const effectiveCategory: 'PASS' | 'RUN' | 'PLAY_ACTION' = isPlayAction
    ? 'PLAY_ACTION'
    : offCategory === 'RUN'
    ? 'RUN'
    : 'PASS';

  // 1. Play-Action vs Brian Flores Heavy Run Blitz (Cross-Dog, Edge Safety Crash, House Blitz)
  const isRunBlitzDef =
    defCall === 'VIKINGS_MUG_CROSSDOG_C0' ||
    defCall === 'VIKINGS_SAFETY_BLITZ_C1' ||
    defCall === 'DIME_MUG_C0';

  if (effectiveCategory === 'PLAY_ACTION' && isRunBlitzDef) {
    return {
      offPersonnel,
      defPersonnel,
      offConceptCategory: effectiveCategory,
      boxDefendersCount,
      blockersCount: boxBlockersCount,
      boxDifferential,
      verdict: 'SEVERE_DEFENSE_COUNTER',
      headline: '⚠️ VIKINGS RUN BLITZ SMOKES PLAY-ACTION AT MESH POINT',
      tacticalDetail:
        'Predetermined gap-shooting blitzer ignores play-action fake, arriving at QB in 1.15s while his back is turned in the mesh. Immediate sack & turnover hazard!',
      recommendedAudible:
        'Check out of Play-Action! Audible to Quick 3-Step Slant, Hot Bubble Screen, or 7-Man Max Protect.',
    };
  }

  // 2. Play-Action vs Reading Zone Linebackers
  const isReadingZoneDef =
    defCall === 'NICKEL_OVER_C3' ||
    defCall === 'NICKEL_UNDER_C1' ||
    defCall === 'BASE_34_BEAR_C4' ||
    defCall === 'NICKEL_WIDE9_C3' ||
    defCall === 'BASE_43_OVER_C1';

  if (effectiveCategory === 'PLAY_ACTION' && isReadingZoneDef) {
    return {
      offPersonnel,
      defPersonnel,
      offConceptCategory: effectiveCategory,
      boxDefendersCount,
      blockersCount: boxBlockersCount,
      boxDifferential,
      verdict: 'EXPLOSIVE_OFFENSE_COUNTER',
      headline: '🎯 PLAY-ACTION BAITS READING LBs DOWNHILL',
      tacticalDetail:
        'Zone linebackers bite 1.8y forward on low-hat run fake, opening a massive 12-18y intermediate void for Sail and Deep Crossers!',
      recommendedAudible:
        'Execute Play-Action! Primary intermediate receiver has isolated two-way leverage against retreating safeties.',
    };
  }

  // 3. Hot Quick Game / Slant vs Cover 0 House Blitz
  const isQuickHotPass =
    offPlayId.includes('QUICK_SLANT') ||
    offPlayId.includes('HOT') ||
    offPlayId.includes('SCREEN') ||
    offPlayId.includes('EVO_RUB_QUICK') ||
    offPlayId.includes('GLANCE') ||
    offPlayId.includes('RPO');

  if (isQuickHotPass && (defCall === 'DIME_MUG_C0' || defCall === 'VIKINGS_MUG_CROSSDOG_C0')) {
    return {
      offPersonnel,
      defPersonnel,
      offConceptCategory: effectiveCategory,
      boxDefendersCount,
      blockersCount: boxBlockersCount,
      boxDifferential,
      verdict: 'EXPLOSIVE_OFFENSE_COUNTER',
      headline: '⚡ HOT QUICK GAME EXPLOITS ZERO COVERAGE',
      tacticalDetail:
        'House blitz brings 6+ rushers, vacating underneath zones. Quick release at 1.65s hits receiver in stride against off-leverage for big YAC!',
      recommendedAudible:
        'Trust the hot route! Deliver ball on primary hitch with zero delay.',
    };
  }

  // 4. Heavy Run (12/21 Pers) vs Light Box (Dime / Sim / 5-Man Box)
  const isHeavyPersonnel =
    offPersonnel === '12 PERS' || offPersonnel === '21 PERS' || offPersonnel === '22 PERS';

  if (effectiveCategory === 'RUN' && isHeavyPersonnel && (defPersonnel.includes('DIME') || boxDefendersCount <= 5)) {
    return {
      offPersonnel,
      defPersonnel,
      offConceptCategory: effectiveCategory,
      boxDefendersCount,
      blockersCount: boxBlockersCount,
      boxDifferential,
      verdict: 'EXPLOSIVE_OFFENSE_COUNTER',
      headline: `💪 +${boxDifferential} BOX BLOCKER OVERMATCH`,
      tacticalDetail: `${boxBlockersCount} offensive blockers out-mass ${boxDefendersCount}-man light box. Double-teams easily displace down linemen and climb to second level.`,
      recommendedAudible:
        'Keep ball on ground! Power Duo / Inside Zone between the tackles has massive leverage.',
    };
  }

  // 5. Run into 8+ Man Loaded Box (Goal Line / 4-3 Heavy / Bear)
  if (effectiveCategory === 'RUN' && (boxDefendersCount >= 8 || boxDifferential <= -2)) {
    return {
      offPersonnel,
      defPersonnel,
      offConceptCategory: effectiveCategory,
      boxDefendersCount,
      blockersCount: boxBlockersCount,
      boxDifferential,
      verdict: 'FAVORABLE_DEFENSE',
      headline: `🛑 -${Math.abs(boxDifferential)} LOADED BOX DEFICIT`,
      tacticalDetail:
        'Defense commits 8+ men into the box. Unblocked free hitter will meet running back at or behind the line of scrimmage.',
      recommendedAudible:
        'Check to RPO Glance, Bubble Screen, or 1-on-1 Outside Fade.',
    };
  }

  // 6. 5-Man Pro Slow Dropback vs Double A-Gap Mug Blitz
  const isSlowDropback =
    effectiveCategory === 'PASS' &&
    (offPlayId.includes('DAGGER') ||
      offPlayId.includes('FOUR_VERTS') ||
      offPlayId.includes('MESH'));

  if (isSlowDropback && (defCall === 'DIME_MUG_C0' || defCall === 'VIKINGS_MUG_CROSSDOG_C0')) {
    return {
      offPersonnel,
      defPersonnel,
      offConceptCategory: effectiveCategory,
      boxDefendersCount,
      blockersCount: boxBlockersCount,
      boxDifferential,
      verdict: 'FAVORABLE_DEFENSE',
      headline: '⚠️ 5-MAN PROTECTION POCKET COLLAPSE',
      tacticalDetail:
        'Double A-gap mug overloads 5-man slide protection. Rusher arrives in 2.1s before deep stems can break.',
      recommendedAudible:
        'Audible to 50/51 Half-Slide with RB Max Protect, or check to 3-step Quick Slant.',
    };
  }

  // 7. General Hat Count Advantage / Disadvantage
  if (effectiveCategory === 'RUN') {
    if (boxDifferential > 0) {
      return {
        offPersonnel,
        defPersonnel,
        offConceptCategory: effectiveCategory,
        boxDefendersCount,
        blockersCount: boxBlockersCount,
        boxDifferential,
        verdict: 'FAVORABLE_OFFENSE',
        headline: `✅ +${boxDifferential} RUN BOX ADVANTAGE`,
        tacticalDetail: `Offense has ${boxBlockersCount} blockers against ${boxDefendersCount} in the box. Mathematical numbers advantage for ground game.`,
        recommendedAudible: 'Run according to primary play-side gap.',
      };
    } else if (boxDifferential < 0) {
      return {
        offPersonnel,
        defPersonnel,
        offConceptCategory: effectiveCategory,
        boxDefendersCount,
        blockersCount: boxBlockersCount,
        boxDifferential,
        verdict: 'FAVORABLE_DEFENSE',
        headline: `⚠️ ${boxDifferential} DEFENSIVE BOX OVERLOAD`,
        tacticalDetail: `Defense commits ${boxDefendersCount} defenders against ${boxBlockersCount} blockers. Unblocked defender present in run fits.`,
        recommendedAudible: 'Check to play-action or edge RPO.',
      };
    }
  }

  return {
    offPersonnel,
    defPersonnel,
    offConceptCategory: effectiveCategory,
    boxDefendersCount,
    blockersCount: boxBlockersCount,
    boxDifferential,
    verdict: 'NEUTRAL',
    headline: '⚖️ BALANCED FORMATION MATCHUP',
    tacticalDetail: `${offPersonnel} vs ${defPersonnel} with ${boxDefendersCount}-man box. Execution and individual leverage determine play outcome.`,
    recommendedAudible: 'Execute base concept as called.',
  };
}
