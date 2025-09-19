// Registration Management Functions
import { getDatabase } from '../database.js';

/**
 * Register a user for an event
 * @param {number} eventId - Event ID to register for
 * @param {number} userId - User ID registering
 * @returns {Object} Registration object
 */
const registerForEvent = async (eventId, userId) => {
  const db = getDatabase();
  
  if (!eventId || typeof eventId !== 'number') {
    throw new Error('Valid event ID is required');
  }
  
  if (!userId || typeof userId !== 'number') {
    throw new Error('Valid user ID is required');
  }
  
  try {
    // Check if event exists
    const event = await db.get('SELECT * FROM events WHERE id = ?', [eventId]);
    if (!event) {
      throw new Error('Event not found');
    }
    
    // Check if event is in the future
    const eventDate = new Date(event.date);
    if (eventDate < new Date()) {
      throw new Error('Cannot register for past events');
    }
    
    // Check if user is trying to register for their own event
    if (event.user_id === userId) {
      throw new Error('Cannot register for your own event');
    }
    
    // Check if already registered
    const existingRegistration = await db.get(
      'SELECT * FROM registrations WHERE event_id = ? AND user_id = ?',
      [eventId, userId]
    );
    
    if (existingRegistration) {
      if (existingRegistration.status === 'registered') {
        throw new Error('Already registered for this event');
      } else {
        // Re-register (update cancelled registration)
        const result = await db.run(
          'UPDATE registrations SET status = ?, registered_at = CURRENT_TIMESTAMP WHERE id = ?',
          ['registered', existingRegistration.id]
        );
        
        // Return updated registration
        const updatedRegistration = await db.get(
          `SELECT r.*, e.title as event_title, e.date as event_date, e.address as event_address,
                  u.name as user_name, u.email as user_email
           FROM registrations r
           JOIN events e ON r.event_id = e.id
           JOIN users u ON r.user_id = u.id
           WHERE r.id = ?`,
          [existingRegistration.id]
        );
        
        return updatedRegistration;
      }
    }
    
    // Create new registration
    const result = await db.run(
      'INSERT INTO registrations (event_id, user_id, registered_at, status) VALUES (?, ?, CURRENT_TIMESTAMP, ?)',
      [eventId, userId, 'registered']
    );
    
    // Get the created registration with event and user details
    const newRegistration = await db.get(
      `SELECT r.*, e.title as event_title, e.date as event_date, e.address as event_address,
              u.name as user_name, u.email as user_email
       FROM registrations r
       JOIN events e ON r.event_id = e.id
       JOIN users u ON r.user_id = u.id
       WHERE r.id = ?`,
      [result.lastID]
    );
    
    return newRegistration;
  } catch (error) {
    if (error.code === 'SQLITE_CONSTRAINT_UNIQUE') {
      throw new Error('Already registered for this event');
    }
    throw new Error(`Registration error: ${error.message}`);
  }
};

/**
 * Unregister a user from an event
 * @param {number} eventId - Event ID to unregister from
 * @param {number} userId - User ID unregistering
 * @returns {boolean} Success indicator
 */
const unregisterFromEvent = async (eventId, userId) => {
  const db = getDatabase();
  
  if (!eventId || typeof eventId !== 'number') {
    throw new Error('Valid event ID is required');
  }
  
  if (!userId || typeof userId !== 'number') {
    throw new Error('Valid user ID is required');
  }
  
  try {
    // Check if registration exists
    const registration = await db.get(
      'SELECT * FROM registrations WHERE event_id = ? AND user_id = ? AND status = ?',
      [eventId, userId, 'registered']
    );
    
    if (!registration) {
      throw new Error('Registration not found or already cancelled');
    }
    
    // Check if event is in the future (optional - you might want to allow unregistering from past events)
    const event = await db.get('SELECT * FROM events WHERE id = ?', [eventId]);
    if (event) {
      const eventDate = new Date(event.date);
      if (eventDate < new Date()) {
        throw new Error('Cannot unregister from past events');
      }
    }
    
    // Update registration status to cancelled instead of deleting
    const result = await db.run(
      'UPDATE registrations SET status = ? WHERE id = ?',
      ['cancelled', registration.id]
    );
    
    if (result.changes === 0) {
      throw new Error('Registration not found');
    }
    
    return true;
  } catch (error) {
    throw new Error(`Unregistration error: ${error.message}`);
  }
};

/**
 * Get all registrations for an event
 * @param {number} eventId - Event ID
 * @returns {Array} Array of registrations with user details
 */
const getEventRegistrations = async (eventId) => {
  const db = getDatabase();
  
  if (!eventId || typeof eventId !== 'number') {
    throw new Error('Valid event ID is required');
  }
  
  try {
    const registrations = await db.all(
      `SELECT r.*, u.name as user_name, u.email as user_email
       FROM registrations r
       JOIN users u ON r.user_id = u.id
       WHERE r.event_id = ? AND r.status = ?
       ORDER BY r.registered_at ASC`,
      [eventId, 'registered']
    );
    
    return registrations;
  } catch (error) {
    throw new Error(`Database error: ${error.message}`);
  }
};

/**
 * Get all events a user is registered for
 * @param {number} userId - User ID
 * @param {string} status - Registration status ('registered', 'cancelled', or 'all')
 * @returns {Array} Array of events with registration details
 */
const getUserRegistrations = async (userId, status = 'registered') => {
  const db = getDatabase();
  
  if (!userId || typeof userId !== 'number') {
    throw new Error('Valid user ID is required');
  }
  
  try {
    let query = `
      SELECT r.*, e.title as event_title, e.description as event_description,
             e.address as event_address, e.date as event_date,
             creator.name as event_creator_name, creator.email as event_creator_email
      FROM registrations r
      JOIN events e ON r.event_id = e.id
      JOIN users creator ON e.user_id = creator.id
      WHERE r.user_id = ?
    `;
    
    const params = [userId];
    
    if (status !== 'all') {
      query += ' AND r.status = ?';
      params.push(status);
    }
    
    query += ' ORDER BY e.date ASC';
    
    const registrations = await db.all(query, params);
    
    return registrations;
  } catch (error) {
    throw new Error(`Database error: ${error.message}`);
  }
};

/**
 * Check if a user is registered for an event
 * @param {number} eventId - Event ID
 * @param {number} userId - User ID
 * @returns {Object|null} Registration object or null if not registered
 */
const isUserRegistered = async (eventId, userId) => {
  const db = getDatabase();
  
  if (!eventId || typeof eventId !== 'number') {
    throw new Error('Valid event ID is required');
  }
  
  if (!userId || typeof userId !== 'number') {
    throw new Error('Valid user ID is required');
  }
  
  try {
    const registration = await db.get(
      'SELECT * FROM registrations WHERE event_id = ? AND user_id = ? AND status = ?',
      [eventId, userId, 'registered']
    );
    
    return registration || null;
  } catch (error) {
    throw new Error(`Database error: ${error.message}`);
  }
};

/**
 * Get registration count for an event
 * @param {number} eventId - Event ID
 * @returns {number} Number of registered users
 */
const getRegistrationCount = async (eventId) => {
  const db = getDatabase();
  
  if (!eventId || typeof eventId !== 'number') {
    throw new Error('Valid event ID is required');
  }
  
  try {
    const result = await db.get(
      'SELECT COUNT(*) as count FROM registrations WHERE event_id = ? AND status = ?',
      [eventId, 'registered']
    );
    
    return result.count;
  } catch (error) {
    throw new Error(`Database error: ${error.message}`);
  }
};

/**
 * Get registration statistics for a user
 * @param {number} userId - User ID
 * @returns {Object} Registration statistics
 */
const getUserRegistrationStats = async (userId) => {
  const db = getDatabase();
  
  if (!userId || typeof userId !== 'number') {
    throw new Error('Valid user ID is required');
  }
  
  try {
    const stats = await db.get(
      `SELECT 
         COUNT(*) as total_registrations,
         SUM(CASE WHEN status = 'registered' THEN 1 ELSE 0 END) as active_registrations,
         SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END) as cancelled_registrations
       FROM registrations 
       WHERE user_id = ?`,
      [userId]
    );
    
    return {
      total: stats.total_registrations,
      active: stats.active_registrations,
      cancelled: stats.cancelled_registrations
    };
  } catch (error) {
    throw new Error(`Database error: ${error.message}`);
  }
};

export {
  registerForEvent,
  unregisterFromEvent,
  getEventRegistrations,
  getUserRegistrations,
  isUserRegistered,
  getRegistrationCount,
  getUserRegistrationStats
};
