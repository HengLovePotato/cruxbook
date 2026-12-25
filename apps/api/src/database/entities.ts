/**
 * TypeORM entities. Enumerations are varchar columns guarded by CHECK constraints (simpler to
 * evolve than PostgreSQL enum types); every CHECK below ends up in the generated migration, and
 * `npm run db:migration:check` fails CI when entities and migrations drift apart.
 */
import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';
import type { ClimbStatus, TickStyle } from '../domain/ascent.js';
import type { BoulderScale, Discipline, GradeScale, RouteScale } from '../domain/grades.js';

export const LOCATION_KINDS = ['GYM', 'CRAG'] as const;
export type LocationKind = (typeof LOCATION_KINDS)[number];

@Entity('users')
@Check('users_email_lowercase', `"email" = lower("email")`)
@Check('users_boulder_scale', `"boulder_scale" IN ('V', 'FONT')`)
@Check('users_route_scale', `"route_scale" IN ('YDS', 'FRENCH')`)
export class User {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index('users_email_key', { unique: true })
  @Column({ type: 'varchar', length: 254 })
  email: string;

  @Column({ name: 'password_hash', type: 'text', select: false })
  passwordHash: string;

  @Column({ name: 'display_name', type: 'varchar', length: 60 })
  displayName: string;

  @Column({ name: 'boulder_scale', type: 'varchar', length: 8, default: 'V' })
  boulderScale: BoulderScale;

  @Column({ name: 'route_scale', type: 'varchar', length: 8, default: 'YDS' })
  routeScale: RouteScale;

  @Column({ type: 'varchar', length: 64, default: 'UTC' })
  timezone: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}

@Entity('auth_sessions')
@Index('auth_sessions_user_idx', ['userId'])
export class AuthSession {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'user_id', type: 'uuid' })
  userId: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user?: User;

  /** SHA-256 of the cookie token: a leaked table does not leak usable sessions. */
  @Index('auth_sessions_token_hash_key', { unique: true })
  @Column({ name: 'token_hash', type: 'char', length: 64 })
  tokenHash: string;

  @Column({ name: 'expires_at', type: 'timestamptz' })
  expiresAt: Date;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}

@Entity('locations')
@Unique('locations_user_name_key', ['userId', 'name'])
@Check('locations_kind', `"kind" IN ('GYM', 'CRAG')`)
@Check('locations_name_not_blank', `length(trim("name")) > 0`)
export class Location {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'user_id', type: 'uuid' })
  userId: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user?: User;

  @Column({ type: 'varchar', length: 80 })
  name: string;

  @Column({ type: 'varchar', length: 8 })
  kind: LocationKind;

  @Column({ type: 'varchar', length: 80, nullable: true })
  area: string | null;

  @Column({ type: 'text', nullable: true })
  notes: string | null;

  @Column({ type: 'boolean', default: false })
  archived: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}

@Entity('climbs')
@Index('climbs_user_status_idx', ['userId', 'status'])
@Index('climbs_location_idx', ['locationId'])
@Check('climbs_discipline', `"discipline" IN ('BOULDER', 'ROUTE')`)
@Check(
  'climbs_scale_matches_discipline',
  `("discipline" = 'BOULDER' AND "grade_scale" IN ('V', 'FONT')) OR ("discipline" = 'ROUTE' AND "grade_scale" IN ('YDS', 'FRENCH'))`,
)
@Check('climbs_grade_index', `"grade_index" >= 0`)
@Check('climbs_status', `"status" IN ('NEW', 'PROJECT', 'SENT', 'RETIRED')`)
@Check(
  'climbs_sent_has_style',
  `("status" = 'SENT') = ("send_style" IS NOT NULL AND "sent_on" IS NOT NULL)`,
)
@Check(
  'climbs_send_style',
  `"send_style" IS NULL OR "send_style" IN ('ONSIGHT', 'FLASH', 'REDPOINT')`,
)
@Check('climbs_retired_has_date', `("status" = 'RETIRED') = ("retired_at" IS NOT NULL)`)
@Check(
  'climbs_counters',
  `"total_tries" >= 0 AND "tries_to_send" >= 0 AND "sessions_to_send" >= 0 AND "repeats" >= 0`,
)
@Check('climbs_name_not_blank', `length(trim("name")) > 0`)
export class Climb {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'user_id', type: 'uuid' })
  userId: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user?: User;

  @Column({ name: 'location_id', type: 'uuid' })
  locationId: string;

  @ManyToOne(() => Location, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'location_id' })
  location?: Location;

  @Column({ type: 'varchar', length: 100 })
  name: string;

  @Column({ type: 'varchar', length: 8 })
  discipline: Discipline;

  @Column({ name: 'grade_scale', type: 'varchar', length: 8 })
  gradeScale: GradeScale;

  /** The grade as the climber entered it, normalised (e.g. "6B+", "5.11a"). */
  @Column({ name: 'grade_label', type: 'varchar', length: 8 })
  gradeLabel: string;

  @Column({ name: 'grade_index', type: 'smallint' })
  gradeIndex: number;

  /** Sector, wall or hold colour, whatever helps find it again. */
  @Column({ type: 'varchar', length: 60, nullable: true })
  sector: string | null;

  @Column({ type: 'text', nullable: true })
  notes: string | null;

  @Column({ type: 'varchar', length: 8, default: 'NEW' })
  status: ClimbStatus;

  @Column({ name: 'send_style', type: 'varchar', length: 8, nullable: true })
  sendStyle: TickStyle | null;

  @Column({ name: 'sent_on', type: 'date', nullable: true })
  sentOn: string | null;

  @Column({ name: 'tries_to_send', type: 'integer', default: 0 })
  triesToSend: number;

  @Column({ name: 'sessions_to_send', type: 'integer', default: 0 })
  sessionsToSend: number;

  @Column({ name: 'total_tries', type: 'integer', default: 0 })
  totalTries: number;

  @Column({ type: 'integer', default: 0 })
  repeats: number;

  @Column({ name: 'retired_at', type: 'timestamptz', nullable: true })
  retiredAt: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}

@Entity('climbing_sessions')
@Index('climbing_sessions_user_date_idx', ['userId', 'date'])
@Index('climbing_sessions_location_idx', ['locationId'])
@Check(
  'climbing_sessions_duration',
  `"duration_minutes" IS NULL OR "duration_minutes" BETWEEN 1 AND 720`,
)
@Check('climbing_sessions_energy', `"energy" IS NULL OR "energy" BETWEEN 1 AND 5`)
export class ClimbingSession {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'user_id', type: 'uuid' })
  userId: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user?: User;

  @Column({ name: 'location_id', type: 'uuid' })
  locationId: string;

  @ManyToOne(() => Location, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'location_id' })
  location?: Location;

  @Column({ type: 'date' })
  date: string;

  @Column({ name: 'duration_minutes', type: 'smallint', nullable: true })
  durationMinutes: number | null;

  /** How strong the climber felt, 1 (wrecked) to 5 (flying). */
  @Column({ type: 'smallint', nullable: true })
  energy: number | null;

  @Column({ type: 'text', nullable: true })
  notes: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}

@Entity('ticks')
@Unique('ticks_session_climb_key', ['sessionId', 'climbId'])
@Index('ticks_climb_idx', ['climbId'])
@Index('ticks_user_idx', ['userId'])
@Check('ticks_tries', `"tries" BETWEEN 1 AND 200`)
@Check('ticks_style', `"style" IN ('ONSIGHT', 'FLASH', 'REDPOINT', 'REPEAT', 'ATTEMPT')`)
@Check('ticks_sent_matches_style', `"sent" = ("style" <> 'ATTEMPT')`)
export class Tick {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'user_id', type: 'uuid' })
  userId: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user?: User;

  @Column({ name: 'session_id', type: 'uuid' })
  sessionId: string;

  @ManyToOne(() => ClimbingSession, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'session_id' })
  session?: ClimbingSession;

  @Column({ name: 'climb_id', type: 'uuid' })
  climbId: string;

  @ManyToOne(() => Climb, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'climb_id' })
  climb?: Climb;

  @Column({ type: 'smallint' })
  tries: number;

  @Column({ type: 'boolean' })
  sent: boolean;

  @Column({ name: 'had_beta', type: 'boolean', default: false })
  hadBeta: boolean;

  /** Derived by replaying the climb's ticks (see domain/ascent.ts); never set by clients. */
  @Column({ type: 'varchar', length: 8 })
  style: TickStyle;

  @Column({ type: 'text', nullable: true })
  notes: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}

export const ENTITIES = [User, AuthSession, Location, Climb, ClimbingSession, Tick];
