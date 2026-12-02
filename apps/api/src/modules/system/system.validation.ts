import { z } from 'zod';

/**
 * Phase 01 system endpoints accept no query or body parameters.
 * Keeping validation explicit models the standard module pattern.
 */
export const systemQuerySchema = z.object({}).strict();
