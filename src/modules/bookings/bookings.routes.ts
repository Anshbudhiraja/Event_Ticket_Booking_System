import { Router } from 'express';
import { authenticate } from '../../middleware/auth.middleware.js';
import { validate } from '../../middleware/validate.middleware.js';
import { bookingsController } from './bookings.controller.js';
import {
  cancelBookingRouteSchema,
  createBookingRouteSchema,
  getBookingByIdRouteSchema,
  getMyBookingsRouteSchema,
} from './bookings.schema.js';

const bookingsRouter = Router();

// All booking routes require authentication
bookingsRouter.post('/', validate(createBookingRouteSchema), authenticate, bookingsController.create);
bookingsRouter.get('/me', validate(getMyBookingsRouteSchema), authenticate, bookingsController.myBookings);
bookingsRouter.get('/:id', validate(getBookingByIdRouteSchema), authenticate, bookingsController.getById);
bookingsRouter.post('/:id/cancel', validate(cancelBookingRouteSchema), authenticate, bookingsController.cancel);

export default bookingsRouter;