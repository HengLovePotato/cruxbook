import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { LessThan, Repository } from 'typeorm';
import { AuthSession, User } from '../database/entities.js';
import type { RegisterDto, UpdateProfileDto, UserDto } from './auth.dto.js';
import { dummyHash, hashPassword, verifyPassword } from './password.js';
import { hashToken, newToken } from './tokens.js';

export function toUserDto(u: User): UserDto {
  return {
    id: u.id,
    email: u.email,
    displayName: u.displayName,
    boulderScale: u.boulderScale,
    routeScale: u.routeScale,
    timezone: u.timezone,
    createdAt: u.createdAt,
  };
}

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(AuthSession) private readonly sessions: Repository<AuthSession>,
  ) {}

  async register(dto: RegisterDto): Promise<User> {
    const exists = await this.users.existsBy({ email: dto.email });
    if (exists) throw new ConflictException('An account with that email already exists');
    return this.users.save(
      this.users.create({
        email: dto.email,
        passwordHash: await hashPassword(dto.password),
        displayName: dto.displayName,
        timezone: dto.timezone ?? 'UTC',
        boulderScale: dto.boulderScale ?? 'V',
        routeScale: dto.routeScale ?? 'YDS',
      }),
    );
  }

  async verifyCredentials(email: string, password: string): Promise<User> {
    const user = await this.users
      .createQueryBuilder('u')
      .addSelect('u.passwordHash')
      .where('u.email = :email', { email })
      .getOne();
    const ok = user
      ? await verifyPassword(user.passwordHash, password)
      : await verifyPassword(await dummyHash(), password).then(() => false);
    if (!user || !ok) throw new UnauthorizedException('Email or password is incorrect');
    return user;
  }

  /** Creates a session and returns the raw token for the cookie. */
  async startSession(userId: string, ttlDays: number): Promise<{ token: string; expiresAt: Date }> {
    // Housekeeping: drop this user's expired sessions whenever they sign in.
    await this.sessions.delete({ userId, expiresAt: LessThan(new Date()) });
    const token = newToken();
    const expiresAt = new Date(Date.now() + ttlDays * 86_400_000);
    await this.sessions.insert({ userId, tokenHash: hashToken(token), expiresAt });
    return { token, expiresAt };
  }

  async userForToken(token: string): Promise<{ user: User; sessionId: string } | null> {
    const session = await this.sessions.findOne({
      where: { tokenHash: hashToken(token) },
      relations: { user: true },
    });
    if (!session?.user || session.expiresAt.getTime() <= Date.now()) return null;
    return { user: session.user, sessionId: session.id };
  }

  async endSession(sessionId: string): Promise<void> {
    await this.sessions.delete({ id: sessionId });
  }

  async updateProfile(user: User, dto: UpdateProfileDto): Promise<User> {
    Object.assign(user, dto);
    return this.users.save(user);
  }
}
