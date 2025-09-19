// Registration routes - defines endpoints for event registration management
import express from 'express';
import {
  registerForEventController,
  unregisterFromEventController,
  getEventRegistrationsController,
  getMyRegistrationsController,
  getRegistrationStatusController,
  getRegistrationStatsController
} from '../controllers/registrationsController.js';
import { authenticateToken, optionalAuth } from '../middleware/auth.js';

const router = express.Router();

// GET /registrations/my - Get authenticated user's registrations (protected)
router.get('/my', authenticateToken, getMyRegistrationsController);

// GET /registrations/stats - Get registration statistics (future admin feature)
router.get('/stats', getRegistrationStatsController);

export default router;
