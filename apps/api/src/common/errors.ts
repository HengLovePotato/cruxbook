import {
  ConflictException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { TransitionError } from '../domain/ascent.js';
import { GradeError } from '../domain/grades.js';

export const notFound = (what: string) => new NotFoundException(`${what} not found`);

/** Maps domain errors to HTTP errors; rethrows anything else unchanged. */
export function mapDomainError(err: unknown): never {
  if (err instanceof TransitionError) throw new ConflictException(err.message);
  if (err instanceof GradeError) throw new UnprocessableEntityException(err.message);
  throw err;
}
