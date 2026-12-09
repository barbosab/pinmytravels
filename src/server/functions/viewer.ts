import { createServerFn } from '@tanstack/react-start'
import type { Viewer } from '../../lib/types'
import { getViewer } from '../auth'

/** Runs in the root route for every page: who is looking. */
export const getViewerFn = createServerFn({ method: 'GET' }).handler(
  async (): Promise<Viewer> => getViewer(),
)
