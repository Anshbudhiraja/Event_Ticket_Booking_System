import express, { type Application, type NextFunction, type Request, type Response } from 'express';
import helmet from 'helmet';
import { cookieParserMiddleware } from './config/cookie.js';
import { corsMiddleware } from './config/cors.js';
import { apiLogger } from './middleware/api-logger.js';
import { errorHandler } from './middleware/error-handler.js';
import { AppError } from './shared/errors/app-error.js';
import { successResponse } from './shared/utils/response.js';
import { setupSwagger } from './config/swagger.js';
import { getConnection } from './config/database.js';
import authRouter from './modules/auth/auth.routes.js';
import eventsRouter from './modules/events/events.routes.js';
import bookingsRouter from './modules/bookings/bookings.routes.js';

const app: Application = express();

const helmetMiddleware = typeof helmet === 'function' ? helmet : (helmet as unknown as { default?: typeof helmet }).default;
if(helmetMiddleware){
  app.use(helmet());
}

app.set('trust proxy', 1);

app.use(apiLogger);

app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: true, limit: '10kb' }));

app.use(corsMiddleware);
app.use(cookieParserMiddleware);

app.get('/health', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const connection = await getConnection();
    try {
      await connection.ping();
    } finally {
      connection.release();
    }

    successResponse(res, 200, 'API is running.', {
      uptime: process.uptime(),
      database: 'connected',
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    next(new AppError(503, 'Database health check failed'));
  }
});

setupSwagger(app);

app.use('/api/auth', authRouter);
app.use('/api/events', eventsRouter);
app.use('/api/bookings', bookingsRouter);

app.all(/(.*)/, (req: Request, _res: Response, next: NextFunction) => {
  next(new AppError(404, `Cannot find ${req.originalUrl} on this server!`));
});

app.use(errorHandler);

export default app;
