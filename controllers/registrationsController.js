// Registrations Controller - handles event registration logic
import {
  registerForEvent,
  unregisterFromEvent,
  getEventRegistrations,
  getUserRegistrations,
  isUserRegistered,
  getRegistrationCount,
  getUserRegistrationStats
} from '../models/registration.js';

/**
 * Register user for an event
 * POST /events/:id/register
 */
const registerForEventController = async (req, res) => {
  try {
    const { id } = req.params;
    
    // Check if user is authenticated
    if (!req.user || !req.user.id) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required to register for events',
        data: null
      });
    }
    
    // Validate event ID parameter
    const eventId = parseInt(id);
    if (isNaN(eventId) || eventId < 1) {
      return res.status(400).json({
        success: false,
        message: 'Valid event ID is required',
        data: null
      });
    }
    
    // Register user for the event
    const registration = await registerForEvent(eventId, req.user.id);
    
    // Return success response
    res.status(201).json({
      success: true,
      message: 'Successfully registered for event',
      data: {
        registration: registration
      }
    });
    
  } catch (error) {
    console.error('Register for event error:', error);
    
    // Handle specific errors
    if (error.message.includes('Event not found')) {
      return res.status(404).json({
        success: false,
        message: 'Event not found',
        data: null
      });
    }
    
    if (error.message.includes('Cannot register for past events')) {
      return res.status(400).json({
        success: false,
        message: 'Cannot register for past events',
        data: null
      });
    }
    
    if (error.message.includes('Cannot register for your own event')) {
      return res.status(400).json({
        success: false,
        message: 'Cannot register for your own event',
        data: null
      });
    }
    
    if (error.message.includes('Already registered')) {
      return res.status(409).json({
        success: false,
        message: 'Already registered for this event',
        data: null
      });
    }
    
    // Handle server errors
    res.status(500).json({
      success: false,
      message: 'Internal server error during registration',
      data: null
    });
  }
};

/**
 * Unregister user from an event
 * DELETE /events/:id/register
 */
const unregisterFromEventController = async (req, res) => {
  try {
    const { id } = req.params;
    
    // Check if user is authenticated
    if (!req.user || !req.user.id) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required to unregister from events',
        data: null
      });
    }
    
    // Validate event ID parameter
    const eventId = parseInt(id);
    if (isNaN(eventId) || eventId < 1) {
      return res.status(400).json({
        success: false,
        message: 'Valid event ID is required',
        data: null
      });
    }
    
    // Unregister user from the event
    await unregisterFromEvent(eventId, req.user.id);
    
    // Return success response
    res.status(200).json({
      success: true,
      message: 'Successfully unregistered from event',
      data: null
    });
    
  } catch (error) {
    console.error('Unregister from event error:', error);
    
    // Handle specific errors
    if (error.message.includes('Registration not found') || error.message.includes('already cancelled')) {
      return res.status(404).json({
        success: false,
        message: 'Registration not found or already cancelled',
        data: null
      });
    }
    
    if (error.message.includes('Cannot unregister from past events')) {
      return res.status(400).json({
        success: false,
        message: 'Cannot unregister from past events',
        data: null
      });
    }
    
    // Handle server errors
    res.status(500).json({
      success: false,
      message: 'Internal server error during unregistration',
      data: null
    });
  }
};

/**
 * Get all registrations for an event
 * GET /events/:id/registrations
 */
const getEventRegistrationsController = async (req, res) => {
  try {
    const { id } = req.params;
    
    // Validate event ID parameter
    const eventId = parseInt(id);
    if (isNaN(eventId) || eventId < 1) {
      return res.status(400).json({
        success: false,
        message: 'Valid event ID is required',
        data: null
      });
    }
    
    // Get event registrations
    const registrations = await getEventRegistrations(eventId);
    const registrationCount = await getRegistrationCount(eventId);
    
    // Return success response
    res.status(200).json({
      success: true,
      message: 'Event registrations retrieved successfully',
      data: {
        registrations: registrations,
        count: registrationCount
      }
    });
    
  } catch (error) {
    console.error('Get event registrations error:', error);
    
    res.status(500).json({
      success: false,
      message: 'Internal server error while retrieving registrations',
      data: null
    });
  }
};

/**
 * Get user's registrations
 * GET /registrations/my
 */
const getMyRegistrationsController = async (req, res) => {
  try {
    // Check if user is authenticated
    if (!req.user || !req.user.id) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required to view registrations',
        data: null
      });
    }
    
    const { status } = req.query;
    const validStatuses = ['registered', 'cancelled', 'all'];
    const registrationStatus = validStatuses.includes(status) ? status : 'registered';
    
    // Get user's registrations
    const registrations = await getUserRegistrations(req.user.id, registrationStatus);
    const stats = await getUserRegistrationStats(req.user.id);
    
    // Return success response
    res.status(200).json({
      success: true,
      message: 'Your registrations retrieved successfully',
      data: {
        registrations: registrations,
        statistics: stats
      }
    });
    
  } catch (error) {
    console.error('Get my registrations error:', error);
    
    res.status(500).json({
      success: false,
      message: 'Internal server error while retrieving your registrations',
      data: null
    });
  }
};

/**
 * Check if user is registered for an event
 * GET /events/:id/registration-status
 */
const getRegistrationStatusController = async (req, res) => {
  try {
    const { id } = req.params;
    
    // Validate event ID parameter
    const eventId = parseInt(id);
    if (isNaN(eventId) || eventId < 1) {
      return res.status(400).json({
        success: false,
        message: 'Valid event ID is required',
        data: null
      });
    }
    
    let isRegistered = false;
    let registration = null;
    
    // Check registration status if user is authenticated
    if (req.user && req.user.id) {
      registration = await isUserRegistered(eventId, req.user.id);
      isRegistered = !!registration;
    }
    
    // Get total registration count
    const registrationCount = await getRegistrationCount(eventId);
    
    // Return success response
    res.status(200).json({
      success: true,
      message: 'Registration status retrieved successfully',
      data: {
        isRegistered: isRegistered,
        registration: registration,
        totalRegistrations: registrationCount
      }
    });
    
  } catch (error) {
    console.error('Get registration status error:', error);
    
    res.status(500).json({
      success: false,
      message: 'Internal server error while checking registration status',
      data: null
    });
  }
};

/**
 * Get registration statistics for all events (admin/analytics)
 * GET /registrations/stats
 */
const getRegistrationStatsController = async (req, res) => {
  try {
    // Optional: Add admin authentication check here
    
    // This would be for admin/analytics purposes
    // For now, we'll just return a basic response
    res.status(200).json({
      success: true,
      message: 'Registration statistics endpoint - to be implemented for admin use',
      data: {
        message: 'This endpoint can be extended for admin analytics'
      }
    });
    
  } catch (error) {
    console.error('Get registration stats error:', error);
    
    res.status(500).json({
      success: false,
      message: 'Internal server error while retrieving registration statistics',
      data: null
    });
  }
};

export {
  registerForEventController,
  unregisterFromEventController,
  getEventRegistrationsController,
  getMyRegistrationsController,
  getRegistrationStatusController,
  getRegistrationStatsController
};
