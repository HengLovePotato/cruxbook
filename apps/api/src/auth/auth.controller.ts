import {
  Body,
  Controller,
  Get,
  HttpCode,
  Inject,
  Patch,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import {
  ApiConflictResponse,
  ApiCookieAuth,
  ApiNoContentResponse,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { ThrottlerGuard } from '@nestjs/throttler';
import type { CookieOptions, Response } from 'express';
import { type AuthedRequest, CurrentUser, Public } from '../common/decorators.js';
import { ErrorDto } from '../common/shared.dto.js';
import type { AppConfig } from '../config/config.js';
import { APP_CONFIG } from '../config/config.module.js';
import type { User } from '../database/entities.js';
import { LoginDto, RegisterDto, SessionStateDto, UpdateProfileDto, UserDto } from './auth.dto.js';
import { AuthService, toUserDto } from './auth.service.js';
import { SESSION_COOKIE } from './tokens.js';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    @Inject(AuthService) private readonly auth: AuthService,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  private cookieOptions(expires?: Date): CookieOptions {
    return {
      httpOnly: true,
      sameSite: 'lax',
      secure: this.config.cookieSecure,
      path: '/api',
      ...(expires ? { expires } : {}),
    };
  }

  private async signIn(res: Response, user: User) {
    const { token, expiresAt } = await this.auth.startSession(user.id, this.config.sessionTtlDays);
    res.cookie(SESSION_COOKIE, token, this.cookieOptions(expiresAt));
  }

  /** Creates an account and signs it in (sets the session cookie). */
  @Public()
  @UseGuards(ThrottlerGuard)
  @Post('register')
  @ApiConflictResponse({ type: ErrorDto, description: 'Email already registered' })
  @ApiTooManyRequestsResponse({ type: ErrorDto })
  async register(
    @Body() dto: RegisterDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<UserDto> {
    const user = await this.auth.register(dto);
    await this.signIn(res, user);
    return toUserDto(user);
  }

  /** Signs in with email and password (sets the session cookie). */
  @Public()
  @UseGuards(ThrottlerGuard)
  @Post('login')
  @HttpCode(200)
  @ApiUnauthorizedResponse({ type: ErrorDto, description: 'Wrong email or password' })
  @ApiTooManyRequestsResponse({ type: ErrorDto })
  async login(@Body() dto: LoginDto, @Res({ passthrough: true }) res: Response): Promise<UserDto> {
    const user = await this.auth.verifyCredentials(dto.email, dto.password);
    await this.signIn(res, user);
    return toUserDto(user);
  }

  /** Ends the current session and clears the cookie. Safe to call when signed out. */
  @Public()
  @Post('logout')
  @HttpCode(204)
  @ApiNoContentResponse()
  async logout(@Req() req: AuthedRequest, @Res({ passthrough: true }) res: Response) {
    if (req.sessionId) await this.auth.endSession(req.sessionId);
    res.clearCookie(SESSION_COOKIE, this.cookieOptions());
  }

  /**
   * Who is signed in, without failing when nobody is: always 200. The web app calls this on
   * start-up instead of /auth/me so a signed-out visit does not log a 401.
   */
  @Public()
  @Get('session')
  session(@Req() req: AuthedRequest): SessionStateDto {
    return { user: req.user ? toUserDto(req.user) : null };
  }

  /** The signed-in climber (401 when signed out). */
  @ApiCookieAuth()
  @Get('me')
  @ApiUnauthorizedResponse({ type: ErrorDto })
  me(@CurrentUser() user: User): UserDto {
    return toUserDto(user);
  }

  /** Updates display name, time zone or preferred grade scales. */
  @ApiCookieAuth()
  @Patch('me')
  async updateMe(@CurrentUser() user: User, @Body() dto: UpdateProfileDto): Promise<UserDto> {
    return toUserDto(await this.auth.updateProfile(user, dto));
  }
}
