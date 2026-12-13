import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/auth.middleware.js';
import { validate } from '../../middleware/validate.middleware.js';
import { eventsController } from './events.controller.js';
import { addSeatsRouteSchema, createEventRouteSchema, deleteEventRouteSchema, getEventByIdRouteSchema, getUpcomingEventsRouteSchema, searchEventsRouteSchema, updateEventRouteSchema } from './events.schema.js';

const eventsRouter = Router();

// Public discovery & search routes (declare specific paths before /:id)
eventsRouter.get('/upcoming', validate(getUpcomingEventsRouteSchema), eventsController.upcoming);
eventsRouter.get('/search', validate(searchEventsRouteSchema), eventsController.search);
eventsRouter.get('/:id', validate(getEventByIdRouteSchema), eventsController.getById);

// ADMIN-only routes
eventsRouter.post('/',validate(createEventRouteSchema), authenticate, authorize('ADMIN'), eventsController.create);
eventsRouter.patch('/:id', validate(updateEventRouteSchema), authenticate, authorize('ADMIN'), eventsController.update);
eventsRouter.put('/:id',validate(updateEventRouteSchema), authenticate, authorize('ADMIN'), eventsController.update);
eventsRouter.delete('/:id', validate(deleteEventRouteSchema), authenticate, authorize('ADMIN'), eventsController.remove);
eventsRouter.post('/:id/seats', validate(addSeatsRouteSchema), authenticate, authorize('ADMIN'), eventsController.addSeats);

export default eventsRouter;