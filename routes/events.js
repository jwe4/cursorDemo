// Event routes - defines endpoints for event management
import express from 'express';
import {
  createEventController,
  getAllEventsController,
  getEventByIdController,
  editEventController,
  deleteEventController,
  getMyEventsController
} from '../controllers/eventsController.js';
import {
  registerForEventController,
  unregisterFromEventController,
  getEventRegistrationsController,
  getRegistrationStatusController
} from '../controllers/registrationsController.js';
import { authenticateToken, optionalAuth } from '../middleware/auth.js';
import { handleImageUpload } from '../util/upload.js';

const router = express.Router();

// GET /events - Get all events (public, with optional auth for enhanced features)
// Query params: userId, limit, offset, sortBy, sortOrder, search
router.get('/', optionalAuth, getAllEventsController);

// GET /events/my - Get events created by authenticated user (protected)
router.get('/my', authenticateToken, getMyEventsController);

// GET /events/:id - Get a single event by ID (public)
router.get('/:id', getEventByIdController);

// POST /events - Create a new event (protected, with optional image upload)
router.post('/', authenticateToken, handleImageUpload, createEventController);

// PUT /events/:id - Update an event (protected, owner only, with optional image upload)
router.put('/:id', authenticateToken, handleImageUpload, editEventController);

// DELETE /events/:id - Delete an event (protected, owner only)
router.delete('/:id', authenticateToken, deleteEventController);

// POST /events/:id/register - Register for an event (protected)
router.post('/:id/register', authenticateToken, registerForEventController);

// DELETE /events/:id/register - Unregister from an event (protected)
router.delete('/:id/register', authenticateToken, unregisterFromEventController);

// GET /events/:id/registrations - Get all registrations for an event (public)
router.get('/:id/registrations', getEventRegistrationsController);

// GET /events/:id/registration-status - Check registration status (public, enhanced if authenticated)
router.get('/:id/registration-status', optionalAuth, getRegistrationStatusController);

export default router;
