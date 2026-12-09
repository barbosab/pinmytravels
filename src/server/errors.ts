import { z } from 'zod'

/**
 * Errors with a message that is safe to show the user. Anything else thrown
 * on the server is reported as a generic failure.
 */
export class AppError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly status = 400,
  ) {
    super(message)
    this.name = code
  }
}

export class ValidationError extends AppError {
  constructor(message: string) {
    super('VALIDATION_ERROR', message, 400)
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = 'You need to sign in to do that.') {
    super('UNAUTHORIZED', message, 401)
  }
}

export class ForbiddenError extends AppError {
  constructor(message = "You don't have permission to do that.") {
    super('FORBIDDEN', message, 403)
  }
}

export class ConflictError extends AppError {
  constructor(message: string) {
    super('CONFLICT', message, 409)
  }
}

export class NotFoundError extends AppError {
  constructor(message = 'Not found.') {
    super('NOT_FOUND', message, 404)
  }
}

export class TooManyRequestsError extends AppError {
  constructor(readonly retryAfterSeconds: number) {
    super(
      'TOO_MANY_REQUESTS',
      `That's a lot of requests. Please wait ${retryAfterSeconds < 90 ? 'a minute' : 'a few minutes'} and try again.`,
      429,
    )
  }
}

/** What the person sees for anything that isn't an AppError. */
export const GENERIC_ERROR_MESSAGE = 'Something went wrong on our side. Please try again in a moment.'

/**
 * The error to send back for something thrown on the server: AppErrors as
 * they are (their messages are written for people), anything else replaced
 * by a generic message so no internals leak.
 */
export function toPublicError(err: unknown): { error: Error; status: number; unexpected: boolean } {
  if (err instanceof AppError) return { error: err, status: err.status, unexpected: false }
  // A request that failed a server function's input schema: the pages never
  // send one, so it's a stale page or a hand-made request.
  if (err instanceof z.ZodError) {
    const error = new ValidationError("That request wasn't valid. Reload the page and try again.")
    return { error, status: 400, unexpected: false }
  }
  return { error: new Error(GENERIC_ERROR_MESSAGE), status: 500, unexpected: true }
}
