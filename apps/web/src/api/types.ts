// Response and request shapes of the Cruxbook API (see docs/openapi.yaml).

export type Discipline = 'BOULDER' | 'ROUTE';
export type BoulderScale = 'V' | 'FONT';
export type RouteScale = 'YDS' | 'FRENCH';
export type GradeScale = BoulderScale | RouteScale;
export type ClimbStatus = 'NEW' | 'PROJECT' | 'SENT' | 'RETIRED';
export type TickStyle = 'ONSIGHT' | 'FLASH' | 'REDPOINT' | 'REPEAT' | 'ATTEMPT';
export type LocationKind = 'GYM' | 'CRAG';

export interface User {
  id: string;
  email: string;
  displayName: string;
  boulderScale: BoulderScale;
  routeScale: RouteScale;
  timezone: string;
  createdAt: string;
}

export interface GradeView {
  label: string;
  scale: GradeScale;
  index: number;
  display: string;
  displayScale: GradeScale;
}

export interface GradeTable {
  BOULDER: Array<{ index: number; FONT: string; V: string }>;
  ROUTE: Array<{ index: number; FRENCH: string; YDS: string }>;
}

export interface Location {
  id: string;
  name: string;
  kind: LocationKind;
  area: string | null;
  notes: string | null;
  archived: boolean;
  climbCount: number;
  sessionCount: number;
  lastSessionOn: string | null;
  createdAt: string;
}

export interface LocationRef {
  id: string;
  name: string;
  kind: LocationKind;
}

export interface Climb {
  id: string;
  name: string;
  discipline: Discipline;
  grade: GradeView;
  sector: string | null;
  notes: string | null;
  status: ClimbStatus;
  sendStyle: TickStyle | null;
  sentOn: string | null;
  triesToSend: number;
  sessionsToSend: number;
  totalTries: number;
  repeats: number;
  retiredAt: string | null;
  location: LocationRef;
  lastTickedOn: string | null;
  createdAt: string;
}

export interface ClimbTick {
  id: string;
  sessionId: string;
  date: string;
  tries: number;
  sent: boolean;
  hadBeta: boolean;
  style: TickStyle;
  notes: string | null;
}

export interface ClimbDetail extends Climb {
  ticks: ClimbTick[];
}

export interface Page<T> {
  items: T[];
  total: number;
  limit: number;
  offset: number;
}

export interface Session {
  id: string;
  date: string;
  location: LocationRef;
  durationMinutes: number | null;
  energy: number | null;
  notes: string | null;
  tickCount: number;
  tries: number;
  sends: number;
  hardestBoulder: GradeView | null;
  hardestRoute: GradeView | null;
  createdAt: string;
}

export interface Tick {
  id: string;
  sessionId: string;
  climb: {
    id: string;
    name: string;
    discipline: Discipline;
    grade: GradeView;
    sector: string | null;
    status: ClimbStatus;
  };
  tries: number;
  sent: boolean;
  hadBeta: boolean;
  style: TickStyle;
  notes: string | null;
  createdAt: string;
}

export interface SessionDetail extends Session {
  ticks: Tick[];
}

export interface WeekVolume {
  week: string;
  sessions: number;
  tries: number;
  sends: number;
}

export interface BestSend {
  climbId: string;
  name: string;
  grade: GradeView;
  sentOn: string;
  style: TickStyle;
}

export interface Overview {
  today: string;
  streak: {
    current: number;
    longest: number;
    thisWeekDone: boolean;
    lastActiveWeek: string | null;
  };
  thisWeek: WeekVolume;
  weeks: WeekVolume[];
  best: Array<{
    discipline: Discipline;
    allTime: BestSend | null;
    recent: BestSend | null;
    firstGo: BestSend | null;
  }>;
  projects: Climb[];
  recentSessions: Session[];
  totals: { sessions: number; climbs: number; sends: number; projects: number };
}

export interface PyramidLevel {
  grade: string;
  rank: number;
  target: number;
  sends: number;
  missing: number;
  byStyle: { ONSIGHT: number; FLASH: number; REDPOINT: number };
}

export interface Pyramid {
  discipline: Discipline;
  scale: GradeScale;
  days: number;
  from: string | null;
  targetGrade: string | null;
  maxGrade: string | null;
  totalSends: number;
  ready: boolean;
  levels: PyramidLevel[];
  advice: string;
}

export interface NewClimbInput {
  name: string;
  discipline: Discipline;
  gradeScale: GradeScale;
  grade: string;
  sector?: string | null;
  notes?: string | null;
}
