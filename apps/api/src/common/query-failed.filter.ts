import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Response } from 'express';
import { QueryFailedError } from 'typeorm';

/** PostgreSQL error codes we translate into client errors instead of a 500. */
const PG_UNIQUE_VIOLATION = '23505';
const PG_FOREIGN_KEY_VIOLATION = '23503';
const PG_CHECK_VIOLATION = '23514';
const PG_INVALID_TEXT = '22P02';

/**
 * Turns database constraint violations that slip past validation (for example two requests
 * racing to create the same row) into 409/422 responses with the same body shape as NestJS
 * HttpExceptions. Anything else is logged and returned as a plain 500.
 */
@Catch(QueryFailedError)
export class QueryFailedFilter implements ExceptionFilter {
  private readonly logger = new Logger('Database');

  catch(exception: QueryFailedError & { code?: string; constraint?: string }, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>();
    const driver = exception.driverError as { code?: string; constraint?: string } | undefined;
    const code = driver?.code ?? exception.code;
    const constraint = driver?.constraint ?? exception.constraint;
    let status: number = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = 'Unexpected database error';
    if (code === PG_UNIQUE_VIOLATION) {
      status = HttpStatus.CONFLICT;
      message = `That already exists (${constraint ?? 'unique constraint'})`;
    } else if (code === PG_FOREIGN_KEY_VIOLATION) {
      status = HttpStatus.CONFLICT;
      message = 'This record is still referenced by other records';
    } else if (code === PG_CHECK_VIOLATION) {
      status = HttpStatus.UNPROCESSABLE_ENTITY;
      message = `A value is out of range (${constraint ?? 'check constraint'})`;
    } else if (code === PG_INVALID_TEXT) {
      status = HttpStatus.BAD_REQUEST;
      message = 'Malformed identifier or value';
    } else {
      this.logger.error(exception.message, exception.stack);
    }
    res.status(status).json({
      statusCode: status,
      error: HttpStatus[status]
        ?.replace(/_/g, ' ')
        .toLowerCase()
        .replace(/^\w/, (c) => c.toUpperCase()),
      message,
    });
  }
}
