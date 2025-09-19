// User routes - defines endpoints for user authentication
import express from 'express';
import { signup, login, getUsers, getProfile } from '../controllers/usersController.js';
import { authenticateToken, optionalAuth } from '../middleware/auth.js';

const router = express.Router();

// POST /users/signup - Register a new user
router.post('/signup', signup);

// POST /users/login - Authenticate user login
router.post('/login', login);

// GET /users - Get all users (for testing/admin purposes)
router.get('/', getUsers);

// GET /users/profile - Get user profile (requires authentication)
router.get('/profile', authenticateToken, getProfile);

export default router;
