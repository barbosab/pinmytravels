/**
 * The app's start instance: middleware that runs for every request and every
 * server function. src/server/middleware.ts has the details.
 */
import { createStart } from '@tanstack/react-start'
import { csrfMiddleware, errorMiddleware, securityHeadersMiddleware } from './server/middleware'

export const startInstance = createStart(() => ({
  requestMiddleware: [securityHeadersMiddleware, csrfMiddleware],
  functionMiddleware: [errorMiddleware],
}))
