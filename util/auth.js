// JWT Authentication Utilities
import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

// JWT Configuration
const JWT_SECRET = process.env.JWT_SECRET || 'fallback-secret-key-change-in-production';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';

/**
 * Generate a JWT token for a user
 * @param {Object} user - User object containing id and email
 * @param {number} user.id - User ID
 * @param {string} user.email - User email
 * @returns {string} JWT token
 */
const generateToken = (user) => {
  try {
    if (!user || !user.id || !user.email) {
      throw new Error('User object must contain id and email');
    }

    const payload = {
      userId: user.id,
      email: user.email,
      iat: Math.floor(Date.now() / 1000) // issued at time
    };

    const token = jwt.sign(payload, JWT_SECRET, {
      expiresIn: JWT_EXPIRES_IN,
      issuer: 'cursorDemo-api',
      subject: user.id.toString()
    });

    return token;
  } catch (error) {
    throw new Error(`Token generation failed: ${error.message}`);
  }
};

/**
 * Verify and decode a JWT token
 * @param {string} token - JWT token to verify
 * @returns {Object} Decoded token payload
 */
const verifyToken = (token) => {
  try {
    if (!token) {
      throw new Error('Token is required');
    }

    // Remove 'Bearer ' prefix if present
    const cleanToken = token.startsWith('Bearer ') ? token.slice(7) : token;

    const decoded = jwt.verify(cleanToken, JWT_SECRET, {
      issuer: 'cursorDemo-api'
    });

    return {
      userId: decoded.userId,
      email: decoded.email,
      iat: decoded.iat,
      exp: decoded.exp,
      iss: decoded.iss,
      sub: decoded.sub
    };
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      throw new Error('Token has expired');
    } else if (error.name === 'JsonWebTokenError') {
      throw new Error('Invalid token');
    } else if (error.name === 'NotBeforeError') {
      throw new Error('Token not active yet');
    } else {
      throw new Error(`Token verification failed: ${error.message}`);
    }
  }
};

/**
 * Extract token from Authorization header
 * @param {string} authHeader - Authorization header value
 * @returns {string|null} Extracted token or null if not found
 */
const extractTokenFromHeader = (authHeader) => {
  if (!authHeader) {
    return null;
  }

  // Check for Bearer token format
  if (authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7);
  }

  // Return the header value as-is if not Bearer format
  return authHeader;
};

/**
 * Generate a refresh token (longer expiration)
 * @param {Object} user - User object containing id and email
 * @returns {string} Refresh token
 */
const generateRefreshToken = (user) => {
  try {
    if (!user || !user.id || !user.email) {
      throw new Error('User object must contain id and email');
    }

    const payload = {
      userId: user.id,
      email: user.email,
      type: 'refresh',
      iat: Math.floor(Date.now() / 1000)
    };

    const refreshToken = jwt.sign(payload, JWT_SECRET, {
      expiresIn: '30d', // Refresh tokens last longer
      issuer: 'cursorDemo-api',
      subject: user.id.toString()
    });

    return refreshToken;
  } catch (error) {
    throw new Error(`Refresh token generation failed: ${error.message}`);
  }
};

/**
 * Check if a token is expired without throwing an error
 * @param {string} token - JWT token to check
 * @returns {boolean} True if expired, false otherwise
 */
const isTokenExpired = (token) => {
  try {
    jwt.verify(token, JWT_SECRET);
    return false;
  } catch (error) {
    return error.name === 'TokenExpiredError';
  }
};

/**
 * Decode token without verification (useful for getting payload from expired tokens)
 * @param {string} token - JWT token to decode
 * @returns {Object|null} Decoded payload or null if invalid
 */
const decodeTokenWithoutVerification = (token) => {
  try {
    const cleanToken = token.startsWith('Bearer ') ? token.slice(7) : token;
    return jwt.decode(cleanToken);
  } catch (error) {
    return null;
  }
};

export {
  generateToken,
  verifyToken,
  extractTokenFromHeader,
  generateRefreshToken,
  isTokenExpired,
  decodeTokenWithoutVerification
};
