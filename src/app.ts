import express, { type Application, type NextFunction, type Request, type Response } from 'express';
import helmet from 'helmet';
import { cookieParserMiddleware } from './config/cookie.js';
import { corsMiddleware } from './config/cors.js';
import { apiLogger } from './middleware/api-logger.js';
import { errorHandler } from './middleware/error-handler.js';
import { AppError } from './shared/errors/app-error.js';
import { successResponse } from './shared/utils/response.js';

const app: Application = express();

app.use(helmet());
app.set('trust proxy', 1);

app.use(apiLogger);

app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: true, limit: '10kb' }));

app.use(corsMiddleware);
app.use(cookieParserMiddleware);

app.get('/health', (_req: Request, res: Response) => {
  successResponse(res, 200, 'API is running.', {
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  });
});

app.all(/(.*)/, (req: Request, _res: Response, next: NextFunction) => {
  next(new AppError(404, `Cannot find ${req.originalUrl} on this server!`));
});

app.use(errorHandler);

export default app;