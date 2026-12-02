import { Router } from 'express';
import { asyncHandler } from '../../middlewares/async-handler';
import { validate } from '../../middlewares/validate';
import { SystemController } from './system.controller';
import { SystemRepository, type DatabasePingFn } from './system.repository';
import { SystemService } from './system.service';
import { systemQuerySchema } from './system.validation';

export function createSystemRouter(pingFn?: DatabasePingFn): Router {
  const router = Router();
  const repository = new SystemRepository(pingFn);
  const service = new SystemService(repository);
  const controller = new SystemController(service);

  router.get('/health', validate({ query: systemQuerySchema }), controller.health);
  router.get('/ready', validate({ query: systemQuerySchema }), asyncHandler(controller.ready));

  return router;
}
