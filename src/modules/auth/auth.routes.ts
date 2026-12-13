import { Router } from 'express';
import { authenticate } from '../../middleware/auth.middleware.js';
import { validate } from '../../middleware/validate.middleware.js';
import { authController } from './auth.controller.js';
import {
  loginRouteSchema,
  logoutRouteSchema,
  meRouteSchema,
  refreshRouteSchema,
  registerRouteSchema,
} from './auth.schema.js';

const authRouter = Router();

authRouter.post('/register', validate(registerRouteSchema), authController.register);
authRouter.post('/login', validate(loginRouteSchema), authController.login);
authRouter.post('/refresh', validate(refreshRouteSchema), authController.refresh);
authRouter.post('/logout', validate(logoutRouteSchema), authController.logout);
authRouter.get('/me', validate(meRouteSchema), authenticate, authController.me);

export default authRouter;
