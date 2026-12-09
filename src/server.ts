/**
 * The server entry. Same as TanStack Start's default, except that it checks
 * the configuration when the server loads. A misconfigured instance then
 * fails every request, health checks included, and logs every problem,
 * instead of serving pages until someone tries to sign in.
 */
import {
  createServerEntry,
  createStartHandler,
  defaultStreamHandler,
} from '@tanstack/react-start/server'
import { getConfig } from './server/config/env'

getConfig()

export default createServerEntry({ fetch: createStartHandler(defaultStreamHandler) })
