// Events Controller - handles event management logic
import { 
  createEvent, 
  getAllEvents, 
  getEventById, 
  editEvent, 
  deleteEvent,
  getEventsCount,
  searchEvents
} from '../models/event.js';
import { deleteUploadedFile, getImageUrl } from '../util/upload.js';

/**
 * Create a new event
 * POST /events
 */
const createEventController = async (req, res) => {
  try {
    const { title, description, address, date } = req.body;
    
    // Check if user is authenticated
    if (!req.user || !req.user.id) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required to create events',
        data: null
      });
    }
    
    // Validate required fields
    if (!title || !description || !address || !date) {
      return res.status(400).json({
        success: false,
        message: 'Title, description, address, and date are required',
        data: null
      });
    }
    
    // Validate field types and content
    if (typeof title !== 'string' || title.trim().length < 3) {
      return res.status(400).json({
        success: false,
        message: 'Title must be a string with at least 3 characters',
        data: null
      });
    }
    
    if (typeof description !== 'string' || description.trim().length < 10) {
      return res.status(400).json({
        success: false,
        message: 'Description must be a string with at least 10 characters',
        data: null
      });
    }
    
    if (typeof address !== 'string' || address.trim().length < 5) {
      return res.status(400).json({
        success: false,
        message: 'Address must be a string with at least 5 characters',
        data: null
      });
    }
    
    // Validate date
    const eventDate = new Date(date);
    if (isNaN(eventDate.getTime())) {
      return res.status(400).json({
        success: false,
        message: 'Date must be a valid date',
        data: null
      });
    }
    
    if (eventDate < new Date()) {
      return res.status(400).json({
        success: false,
        message: 'Event date cannot be in the past',
        data: null
      });
    }
    
    // Get uploaded image filename if present
    const imageFilename = req.file ? req.file.filename : null;
    
    // Create the event
    const newEvent = await createEvent(
      { title, description, address, date, imageFilename },
      req.user.id
    );
    
    // Add image URL to response if image was uploaded
    const eventWithImageUrl = {
      ...newEvent,
      imageUrl: imageFilename ? getImageUrl(req, imageFilename) : null
    };
    
    // Return success response
    res.status(201).json({
      success: true,
      message: 'Event created successfully',
      data: {
        event: eventWithImageUrl
      }
    });
    
  } catch (error) {
    console.error('Create event error:', error);
    
    // Handle validation errors
    if (error.message.includes('Validation failed')) {
      return res.status(400).json({
        success: false,
        message: error.message,
        data: null
      });
    }
    
    // Handle server errors
    res.status(500).json({
      success: false,
      message: 'Internal server error during event creation',
      data: null
    });
  }
};

/**
 * Get all events or user's events
 * GET /events
 * Query parameters: userId, limit, offset, sortBy, sortOrder, search
 */
const getAllEventsController = async (req, res) => {
  try {
    const { 
      userId, 
      limit, 
      offset, 
      sortBy, 
      sortOrder, 
      search 
    } = req.query;
    
    let events;
    let totalCount;
    
    // Handle search functionality
    if (search && search.trim().length > 0) {
      events = await searchEvents(search, userId ? parseInt(userId) : null);
      totalCount = events.length;
    } else {
      // Parse query parameters
      const options = {
        limit: limit ? parseInt(limit) : null,
        offset: offset ? parseInt(offset) : 0,
        sortBy: sortBy || 'date',
        sortOrder: sortOrder || 'ASC'
      };
      
      // Validate limit and offset
      if (options.limit && (options.limit < 1 || options.limit > 100)) {
        return res.status(400).json({
          success: false,
          message: 'Limit must be between 1 and 100',
          data: null
        });
      }
      
      if (options.offset < 0) {
        return res.status(400).json({
          success: false,
          message: 'Offset must be 0 or greater',
          data: null
        });
      }
      
      // Get events and count
      events = await getAllEvents(
        userId ? parseInt(userId) : null, 
        options
      );
      
      totalCount = await getEventsCount(userId ? parseInt(userId) : null);
    }
    
    // Add image URLs to events
    const eventsWithImageUrls = events.map(event => ({
      ...event,
      imageUrl: event.image_filename ? getImageUrl(req, event.image_filename) : null
    }));
    
    // Return success response
    res.status(200).json({
      success: true,
      message: 'Events retrieved successfully',
      data: {
        events: eventsWithImageUrls,
        pagination: {
          total: totalCount,
          count: events.length,
          limit: limit ? parseInt(limit) : null,
          offset: offset ? parseInt(offset) : 0
        }
      }
    });
    
  } catch (error) {
    console.error('Get events error:', error);
    
    res.status(500).json({
      success: false,
      message: 'Internal server error while retrieving events',
      data: null
    });
  }
};

/**
 * Get a single event by ID
 * GET /events/:id
 */
const getEventByIdController = async (req, res) => {
  try {
    const { id } = req.params;
    
    // Validate ID parameter
    const eventId = parseInt(id);
    if (isNaN(eventId) || eventId < 1) {
      return res.status(400).json({
        success: false,
        message: 'Valid event ID is required',
        data: null
      });
    }
    
    // Get the event
    const event = await getEventById(eventId);
    
    if (!event) {
      return res.status(404).json({
        success: false,
        message: 'Event not found',
        data: null
      });
    }
    
    // Add image URL to response if event has an image
    const eventWithImageUrl = {
      ...event,
      imageUrl: event.image_filename ? getImageUrl(req, event.image_filename) : null
    };
    
    // Return success response
    res.status(200).json({
      success: true,
      message: 'Event retrieved successfully',
      data: {
        event: eventWithImageUrl
      }
    });
    
  } catch (error) {
    console.error('Get event by ID error:', error);
    
    res.status(500).json({
      success: false,
      message: 'Internal server error while retrieving event',
      data: null
    });
  }
};

/**
 * Edit/update an event
 * PUT /events/:id
 */
const editEventController = async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = req.body;
    
    // Check if user is authenticated
    if (!req.user || !req.user.id) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required to edit events',
        data: null
      });
    }
    
    // Validate ID parameter
    const eventId = parseInt(id);
    if (isNaN(eventId) || eventId < 1) {
      return res.status(400).json({
        success: false,
        message: 'Valid event ID is required',
        data: null
      });
    }
    
    // Check if there's data to update
    if (!updateData || Object.keys(updateData).length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Update data is required',
        data: null
      });
    }
    
    // Validate individual fields if provided
    if (updateData.title !== undefined) {
      if (typeof updateData.title !== 'string' || updateData.title.trim().length < 3) {
        return res.status(400).json({
          success: false,
          message: 'Title must be a string with at least 3 characters',
          data: null
        });
      }
    }
    
    if (updateData.description !== undefined) {
      if (typeof updateData.description !== 'string' || updateData.description.trim().length < 10) {
        return res.status(400).json({
          success: false,
          message: 'Description must be a string with at least 10 characters',
          data: null
        });
      }
    }
    
    if (updateData.address !== undefined) {
      if (typeof updateData.address !== 'string' || updateData.address.trim().length < 5) {
        return res.status(400).json({
          success: false,
          message: 'Address must be a string with at least 5 characters',
          data: null
        });
      }
    }
    
    if (updateData.date !== undefined) {
      const eventDate = new Date(updateData.date);
      if (isNaN(eventDate.getTime())) {
        return res.status(400).json({
          success: false,
          message: 'Date must be a valid date',
          data: null
        });
      }
      
      if (eventDate < new Date()) {
        return res.status(400).json({
          success: false,
          message: 'Event date cannot be in the past',
          data: null
        });
      }
    }
    
    // Handle image upload if present
    if (req.file) {
      updateData.imageFilename = req.file.filename;
    }
    
    // Get existing event to check for old image
    const existingEvent = await getEventById(eventId);
    const oldImageFilename = existingEvent ? existingEvent.image_filename : null;
    
    // Update the event
    const updatedEvent = await editEvent(eventId, updateData, req.user.id);
    
    // Delete old image if a new one was uploaded
    if (req.file && oldImageFilename && oldImageFilename !== req.file.filename) {
      deleteUploadedFile(oldImageFilename);
    }
    
    // Add image URL to response
    const eventWithImageUrl = {
      ...updatedEvent,
      imageUrl: updatedEvent.image_filename ? getImageUrl(req, updatedEvent.image_filename) : null
    };
    
    // Return success response
    res.status(200).json({
      success: true,
      message: 'Event updated successfully',
      data: {
        event: eventWithImageUrl
      }
    });
    
  } catch (error) {
    console.error('Edit event error:', error);
    
    // Handle specific errors
    if (error.message.includes('Event not found')) {
      return res.status(404).json({
        success: false,
        message: 'Event not found',
        data: null
      });
    }
    
    if (error.message.includes('only edit your own events')) {
      return res.status(403).json({
        success: false,
        message: 'You can only edit your own events',
        data: null
      });
    }
    
    if (error.message.includes('Validation failed')) {
      return res.status(400).json({
        success: false,
        message: error.message,
        data: null
      });
    }
    
    // Handle server errors
    res.status(500).json({
      success: false,
      message: 'Internal server error during event update',
      data: null
    });
  }
};

/**
 * Delete an event
 * DELETE /events/:id
 */
const deleteEventController = async (req, res) => {
  try {
    const { id } = req.params;
    
    // Check if user is authenticated
    if (!req.user || !req.user.id) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required to delete events',
        data: null
      });
    }
    
    // Validate ID parameter
    const eventId = parseInt(id);
    if (isNaN(eventId) || eventId < 1) {
      return res.status(400).json({
        success: false,
        message: 'Valid event ID is required',
        data: null
      });
    }
    
    // Get event before deletion to clean up image
    const eventToDelete = await getEventById(eventId);
    const imageFilename = eventToDelete ? eventToDelete.image_filename : null;
    
    // Delete the event
    await deleteEvent(eventId, req.user.id);
    
    // Clean up associated image file
    if (imageFilename) {
      deleteUploadedFile(imageFilename);
    }
    
    // Return success response
    res.status(200).json({
      success: true,
      message: 'Event deleted successfully',
      data: null
    });
    
  } catch (error) {
    console.error('Delete event error:', error);
    
    // Handle specific errors
    if (error.message.includes('Event not found')) {
      return res.status(404).json({
        success: false,
        message: 'Event not found',
        data: null
      });
    }
    
    if (error.message.includes('only delete your own events')) {
      return res.status(403).json({
        success: false,
        message: 'You can only delete your own events',
        data: null
      });
    }
    
    // Handle server errors
    res.status(500).json({
      success: false,
      message: 'Internal server error during event deletion',
      data: null
    });
  }
};

/**
 * Get events created by the authenticated user
 * GET /events/my
 */
const getMyEventsController = async (req, res) => {
  try {
    // Check if user is authenticated
    if (!req.user || !req.user.id) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required to view your events',
        data: null
      });
    }
    
    const { limit, offset, sortBy, sortOrder } = req.query;
    
    // Parse query parameters
    const options = {
      limit: limit ? parseInt(limit) : null,
      offset: offset ? parseInt(offset) : 0,
      sortBy: sortBy || 'date',
      sortOrder: sortOrder || 'ASC'
    };
    
    // Get user's events
    const events = await getAllEvents(req.user.id, options);
    const totalCount = await getEventsCount(req.user.id);
    
    // Add image URLs to events
    const eventsWithImageUrls = events.map(event => ({
      ...event,
      imageUrl: event.image_filename ? getImageUrl(req, event.image_filename) : null
    }));
    
    // Return success response
    res.status(200).json({
      success: true,
      message: 'Your events retrieved successfully',
      data: {
        events: eventsWithImageUrls,
        pagination: {
          total: totalCount,
          count: events.length,
          limit: options.limit,
          offset: options.offset
        }
      }
    });
    
  } catch (error) {
    console.error('Get my events error:', error);
    
    res.status(500).json({
      success: false,
      message: 'Internal server error while retrieving your events',
      data: null
    });
  }
};

export {
  createEventController,
  getAllEventsController,
  getEventByIdController,
  editEventController,
  deleteEventController,
  getMyEventsController
};
