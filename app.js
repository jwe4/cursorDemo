// Main Express application
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';

// Import database
import { initializeDatabase } from './database.js';

// Import routes
import usersRoutes from './routes/users.js';
import eventsRoutes from './routes/events.js';
import registrationsRoutes from './routes/registrations.js';

const app = express();
const PORT = process.env.PORT || 3000;

// Security middleware
app.use(helmet()); // Set security headers

// Configure CORS for frontend access
app.use(cors({
  origin: [
    'http://localhost:3000',
    'http://localhost:3001', 
    'http://localhost:5173', // Vite default port
    'http://localhost:8080', // Vue CLI default port
    'http://127.0.0.1:3000',
    'http://127.0.0.1:3001',
    'http://127.0.0.1:5173'
  ],
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: true // Allow cookies and credentials
}));

// Serve static files from public directory
app.use('/public', express.static('.@public', {
  maxAge: '1d', // Cache for 1 day
  etag: true,
  lastModified: true
}));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  message: {
    success: false,
    message: 'Too many requests from this IP, please try again later.',
    data: null
  }
});
app.use(limiter);

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// API routes
app.use('/users', usersRoutes);
app.use('/events', eventsRoutes);
app.use('/registrations', registrationsRoutes); // Registration routes mounted at /registrations

// Health check endpoint
app.get('/', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'REST API with User Authentication is running',
    data: {
      version: '1.0.0',
      endpoints: {
        // User endpoints
        'POST /users/signup': 'Register a new user',
        'POST /users/login': 'Login user',
        'GET /users': 'Get all users',
        'GET /users/profile': 'Get user profile (requires auth)',
        
        // Event endpoints
        'GET /events': 'Get all events (public)',
        'GET /events/my': 'Get my events (requires auth)',
        'GET /events/:id': 'Get event by ID (public)',
        'POST /events': 'Create new event (requires auth)',
        'PUT /events/:id': 'Update event (requires auth, owner only)',
        'DELETE /events/:id': 'Delete event (requires auth, owner only)',
        
        // Registration endpoints
        'POST /events/:id/register': 'Register for event (requires auth)',
        'DELETE /events/:id/register': 'Unregister from event (requires auth)',
        'GET /events/:id/registrations': 'Get event registrations (public)',
        'GET /events/:id/registration-status': 'Check registration status (public)',
        'GET /registrations/my': 'Get my registrations (requires auth)',
        'GET /registrations/stats': 'Get registration statistics'
      }
    }
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Route ${req.originalUrl} not found`,
    data: null
  });
});

// Global error handler
app.use((error, req, res, next) => {
  console.error('Global error handler:', error);
  
  res.status(error.status || 500).json({
    success: false,
    message: error.message || 'Internal server error',
    data: null
  });
});

// Initialize database and start server
const startServer = async () => {
  try {
    // Initialize database
    await initializeDatabase();
    
    // Start server
    app.listen(PORT, () => {
      console.log(`🚀 Server is running on port ${PORT}`);
      console.log(`💾 SQLite database initialized`);
      console.log(`📝 API Documentation:`);
      console.log(`   GET  http://localhost:${PORT}/           - Health check`);
      console.log(`\n👤 User Endpoints:`);
      console.log(`   POST http://localhost:${PORT}/users/signup - Register user`);
      console.log(`   POST http://localhost:${PORT}/users/login  - Login user`);
      console.log(`   GET  http://localhost:${PORT}/users        - Get all users`);
      console.log(`   GET  http://localhost:${PORT}/users/profile - Get user profile`);
      console.log(`\n📅 Event Endpoints:`);
      console.log(`   GET  http://localhost:${PORT}/events       - Get all events`);
      console.log(`   GET  http://localhost:${PORT}/events/my    - Get my events (auth)`);
      console.log(`   GET  http://localhost:${PORT}/events/:id   - Get event by ID`);
      console.log(`   POST http://localhost:${PORT}/events       - Create event (auth)`);
      console.log(`   PUT  http://localhost:${PORT}/events/:id   - Update event (auth)`);
      console.log(`   DEL  http://localhost:${PORT}/events/:id   - Delete event (auth)`);
      console.log(`\n🎫 Registration Endpoints:`);
      console.log(`   POST http://localhost:${PORT}/events/:id/register        - Register for event (auth)`);
      console.log(`   DEL  http://localhost:${PORT}/events/:id/register        - Unregister from event (auth)`);
      console.log(`   GET  http://localhost:${PORT}/events/:id/registrations   - Get event registrations`);
      console.log(`   GET  http://localhost:${PORT}/events/:id/registration-status - Check registration status`);
      console.log(`   GET  http://localhost:${PORT}/registrations/my           - Get my registrations (auth)`);
    });
  } catch (error) {
    console.error('❌ Failed to start server:', error.message);
    process.exit(1);
  }
};

// Start the application
startServer();

export default app;
