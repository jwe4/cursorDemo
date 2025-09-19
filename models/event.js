// Event Management Functions
import { getDatabase } from '../database.js';

// Event validation schema
const validateEvent = (eventData) => {
  const errors = [];
  
  if (!eventData.title || typeof eventData.title !== 'string') {
    errors.push('Title is required and must be a string');
  } else if (eventData.title.trim().length < 3) {
    errors.push('Title must be at least 3 characters long');
  }
  
  if (!eventData.description || typeof eventData.description !== 'string') {
    errors.push('Description is required and must be a string');
  } else if (eventData.description.trim().length < 10) {
    errors.push('Description must be at least 10 characters long');
  }
  
  if (!eventData.address || typeof eventData.address !== 'string') {
    errors.push('Address is required and must be a string');
  } else if (eventData.address.trim().length < 5) {
    errors.push('Address must be at least 5 characters long');
  }
  
  if (!eventData.date) {
    errors.push('Date is required');
  } else {
    const eventDate = new Date(eventData.date);
    if (isNaN(eventDate.getTime())) {
      errors.push('Date must be a valid date');
    } else if (eventDate < new Date()) {
      errors.push('Event date cannot be in the past');
    }
  }
  
  return errors;
};

// Initialize events table
const initializeEventsTable = async () => {
  const db = getDatabase();
  
  try {
    const sql = `
      CREATE TABLE IF NOT EXISTS events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        description TEXT NOT NULL,
        address TEXT NOT NULL,
        date DATETIME NOT NULL,
        user_id INTEGER NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
      );
    `;

    await db.exec(sql);
    console.log('✅ Events table created or already exists');
  } catch (error) {
    console.error('❌ Error creating events table:', error.message);
    throw error;
  }
};

/**
 * Create a new event
 * @param {Object} eventData - Event data
 * @param {string} eventData.title - Event title
 * @param {string} eventData.description - Event description
 * @param {string} eventData.address - Event address
 * @param {string} eventData.date - Event date (ISO string or valid date format)
 * @param {string} eventData.imageFilename - Optional image filename
 * @param {number} userId - ID of the user creating the event
 * @returns {Object} Created event object
 */
const createEvent = async (eventData, userId) => {
  const db = getDatabase();
  
  // Validate event data
  const validationErrors = validateEvent(eventData);
  if (validationErrors.length > 0) {
    throw new Error(`Validation failed: ${validationErrors.join(', ')}`);
  }
  
  if (!userId || typeof userId !== 'number') {
    throw new Error('Valid user ID is required');
  }
  
  try {
    // Format date for database storage
    const eventDate = new Date(eventData.date).toISOString();
    
    // Insert event into database
    const result = await db.run(
      `INSERT INTO events (title, description, address, date, image_filename, user_id, created_at, updated_at) 
       VALUES (?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
      [
        eventData.title.trim(),
        eventData.description.trim(),
        eventData.address.trim(),
        eventDate,
        eventData.imageFilename || null,
        userId
      ]
    );
    
    // Get the created event
    const newEvent = await db.get(
      'SELECT * FROM events WHERE id = ?',
      [result.lastID]
    );
    
    return newEvent;
  } catch (error) {
    throw new Error(`Database error: ${error.message}`);
  }
};

/**
 * Get all events or events by user
 * @param {number} userId - Optional: Filter events by user ID
 * @param {Object} options - Optional: Query options
 * @param {number} options.limit - Limit number of results
 * @param {number} options.offset - Offset for pagination
 * @param {string} options.sortBy - Sort field (date, title, created_at)
 * @param {string} options.sortOrder - Sort order (ASC, DESC)
 * @returns {Array} Array of event objects
 */
const getAllEvents = async (userId = null, options = {}) => {
  const db = getDatabase();
  
  try {
    const {
      limit = null,
      offset = 0,
      sortBy = 'date',
      sortOrder = 'ASC'
    } = options;
    
    // Validate sort parameters
    const validSortFields = ['date', 'title', 'created_at', 'updated_at'];
    const validSortOrders = ['ASC', 'DESC'];
    
    const sortField = validSortFields.includes(sortBy) ? sortBy : 'date';
    const sortDirection = validSortOrders.includes(sortOrder.toUpperCase()) ? sortOrder.toUpperCase() : 'ASC';
    
    let query = `
      SELECT e.*, u.name as creator_name, u.email as creator_email
      FROM events e
      LEFT JOIN users u ON e.user_id = u.id
    `;
    
    const params = [];
    
    if (userId) {
      query += ' WHERE e.user_id = ?';
      params.push(userId);
    }
    
    query += ` ORDER BY e.${sortField} ${sortDirection}`;
    
    if (limit) {
      query += ' LIMIT ? OFFSET ?';
      params.push(limit, offset);
    }
    
    const events = await db.all(query, params);
    return events;
  } catch (error) {
    throw new Error(`Database error: ${error.message}`);
  }
};

/**
 * Get a single event by ID
 * @param {number} eventId - Event ID
 * @returns {Object|null} Event object or null if not found
 */
const getEventById = async (eventId) => {
  const db = getDatabase();
  
  if (!eventId || typeof eventId !== 'number') {
    throw new Error('Valid event ID is required');
  }
  
  try {
    const event = await db.get(
      `SELECT e.*, u.name as creator_name, u.email as creator_email
       FROM events e
       LEFT JOIN users u ON e.user_id = u.id
       WHERE e.id = ?`,
      [eventId]
    );
    
    return event || null;
  } catch (error) {
    throw new Error(`Database error: ${error.message}`);
  }
};

/**
 * Edit/update an event
 * @param {number} eventId - Event ID to update
 * @param {Object} updateData - Data to update
 * @param {number} userId - ID of user making the update (for ownership check)
 * @returns {Object} Updated event object
 */
const editEvent = async (eventId, updateData, userId) => {
  const db = getDatabase();
  
  if (!eventId || typeof eventId !== 'number') {
    throw new Error('Valid event ID is required');
  }
  
  if (!userId || typeof userId !== 'number') {
    throw new Error('Valid user ID is required');
  }
  
  try {
    // Check if event exists and user owns it
    const existingEvent = await db.get(
      'SELECT * FROM events WHERE id = ?',
      [eventId]
    );
    
    if (!existingEvent) {
      throw new Error('Event not found');
    }
    
    if (existingEvent.user_id !== userId) {
      throw new Error('You can only edit your own events');
    }
    
    // Validate update data if provided
    const fieldsToUpdate = {};
    if (updateData.title !== undefined) fieldsToUpdate.title = updateData.title;
    if (updateData.description !== undefined) fieldsToUpdate.description = updateData.description;
    if (updateData.address !== undefined) fieldsToUpdate.address = updateData.address;
    if (updateData.date !== undefined) fieldsToUpdate.date = updateData.date;
    if (updateData.imageFilename !== undefined) fieldsToUpdate.image_filename = updateData.imageFilename;
    
    if (Object.keys(fieldsToUpdate).length === 0) {
      throw new Error('No valid fields to update');
    }
    
    // Validate the update data
    const validationErrors = validateEvent({ ...existingEvent, ...fieldsToUpdate });
    if (validationErrors.length > 0) {
      throw new Error(`Validation failed: ${validationErrors.join(', ')}`);
    }
    
    // Build dynamic update query
    const updates = [];
    const values = [];
    
    for (const [key, value] of Object.entries(fieldsToUpdate)) {
      updates.push(`${key} = ?`);
      if (key === 'date') {
        values.push(new Date(value).toISOString());
      } else if (key === 'image_filename') {
        values.push(value); // Allow null values for image removal
      } else {
        values.push(typeof value === 'string' ? value.trim() : value);
      }
    }
    
    updates.push('updated_at = CURRENT_TIMESTAMP');
    values.push(eventId);
    
    // Update the event
    const result = await db.run(
      `UPDATE events SET ${updates.join(', ')} WHERE id = ?`,
      values
    );
    
    if (result.changes === 0) {
      throw new Error('Event not found');
    }
    
    // Return updated event
    return await getEventById(eventId);
  } catch (error) {
    throw new Error(`Database error: ${error.message}`);
  }
};

/**
 * Delete an event
 * @param {number} eventId - Event ID to delete
 * @param {number} userId - ID of user making the deletion (for ownership check)
 * @returns {boolean} True if deleted successfully
 */
const deleteEvent = async (eventId, userId) => {
  const db = getDatabase();
  
  if (!eventId || typeof eventId !== 'number') {
    throw new Error('Valid event ID is required');
  }
  
  if (!userId || typeof userId !== 'number') {
    throw new Error('Valid user ID is required');
  }
  
  try {
    // Check if event exists and user owns it
    const existingEvent = await db.get(
      'SELECT * FROM events WHERE id = ?',
      [eventId]
    );
    
    if (!existingEvent) {
      throw new Error('Event not found');
    }
    
    if (existingEvent.user_id !== userId) {
      throw new Error('You can only delete your own events');
    }
    
    // Delete the event
    const result = await db.run(
      'DELETE FROM events WHERE id = ?',
      [eventId]
    );
    
    if (result.changes === 0) {
      throw new Error('Event not found');
    }
    
    return true;
  } catch (error) {
    throw new Error(`Database error: ${error.message}`);
  }
};

/**
 * Get events count for a user
 * @param {number} userId - Optional: User ID to count events for
 * @returns {number} Number of events
 */
const getEventsCount = async (userId = null) => {
  const db = getDatabase();
  
  try {
    let query = 'SELECT COUNT(*) as count FROM events';
    const params = [];
    
    if (userId) {
      query += ' WHERE user_id = ?';
      params.push(userId);
    }
    
    const result = await db.get(query, params);
    return result.count;
  } catch (error) {
    throw new Error(`Database error: ${error.message}`);
  }
};

/**
 * Search events by title or description
 * @param {string} searchTerm - Search term
 * @param {number} userId - Optional: Filter by user ID
 * @returns {Array} Array of matching events
 */
const searchEvents = async (searchTerm, userId = null) => {
  const db = getDatabase();
  
  if (!searchTerm || typeof searchTerm !== 'string') {
    throw new Error('Search term is required');
  }
  
  try {
    let query = `
      SELECT e.*, u.name as creator_name, u.email as creator_email
      FROM events e
      LEFT JOIN users u ON e.user_id = u.id
      WHERE (e.title LIKE ? OR e.description LIKE ?)
    `;
    
    const searchPattern = `%${searchTerm.trim()}%`;
    const params = [searchPattern, searchPattern];
    
    if (userId) {
      query += ' AND e.user_id = ?';
      params.push(userId);
    }
    
    query += ' ORDER BY e.date ASC';
    
    const events = await db.all(query, params);
    return events;
  } catch (error) {
    throw new Error(`Database error: ${error.message}`);
  }
};

export {
  initializeEventsTable,
  createEvent,
  getAllEvents,
  getEventById,
  editEvent,
  deleteEvent,
  getEventsCount,
  searchEvents,
  validateEvent
};
