// Authentication Middleware
import { verifyToken, extractTokenFromHeader } from '../util/auth.js';
import { findUserById } from '../models/User.js';

/**
 * Middleware to authenticate JWT tokens
 * Adds user information to req.user if token is valid
 */
const authenticateToken = async (req, res, next) => {
  try {
    // Get token from Authorization header
    const authHeader = req.headers.authorization;
    const token = extractTokenFromHeader(authHeader);

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Access token is required',
        data: null
      });
    }

    // Verify the token
    const decoded = verifyToken(token);
    
    // Optional: Verify user still exists in database
    const user = await findUserById(decoded.userId);
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'User no longer exists',
        data: null
      });
    }

    // Add user info to request object
    req.user = {
      id: decoded.userId,
      email: decoded.email,
      ...user // Include full user data from database
    };

    next();
  } catch (error) {
    console.error('Authentication error:', error);

    // Handle specific JWT errors
    if (error.message.includes('expired')) {
      return res.status(401).json({
        success: false,
        message: 'Token has expired',
        data: null
      });
    } else if (error.message.includes('invalid') || error.message.includes('Invalid')) {
      return res.status(401).json({
        success: false,
        message: 'Invalid token',
        data: null
      });
    }

    // Generic authentication error
    res.status(401).json({
      success: false,
      message: 'Authentication failed',
      data: null
    });
  }
};

/**
 * Middleware to optionally authenticate JWT tokens
 * Sets req.user if token is valid, but doesn't block request if invalid
 */
const optionalAuth = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    const token = extractTokenFromHeader(authHeader);

    if (!token) {
      req.user = null;
      return next();
    }

    const decoded = verifyToken(token);
    const user = await findUserById(decoded.userId);
    
    req.user = user ? {
      id: decoded.userId,
      email: decoded.email,
      ...user
    } : null;

  } catch (error) {
    // Silently fail for optional auth
    req.user = null;
  }
  
  next();
};

/**
 * Middleware to check if user owns the resource
 * Should be used after authenticateToken
 */
const requireOwnership = (userIdParam = 'userId') => {
  return (req, res, next) => {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          message: 'Authentication required',
          data: null
        });
      }

      const resourceUserId = req.params[userIdParam];
      
      if (!resourceUserId) {
        return res.status(400).json({
          success: false,
          message: `Missing ${userIdParam} parameter`,
          data: null
        });
      }

      if (parseInt(resourceUserId) !== req.user.id) {
        return res.status(403).json({
          success: false,
          message: 'Access denied: You can only access your own resources',
          data: null
        });
      }

      next();
    } catch (error) {
      console.error('Ownership check error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error during authorization',
        data: null
      });
    }
  };
};

export {
  authenticateToken,
  optionalAuth,
  requireOwnership
};
