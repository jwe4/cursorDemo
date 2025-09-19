// Users Controller - handles user authentication logic
import { createUser, authenticateUser, getAllUsers } from '../models/User.js';
import { generateToken, generateRefreshToken } from '../util/auth.js';

// User signup controller
const signup = async (req, res) => {
  try {
    const { name, email, password } = req.body;

    // Helper functions for validation
    const isBlank = (str) => !str || /^\s*$/.test(str);
    const isValidEmail = (str) =>
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(str);

    // Validate required fields
    if (isBlank(name) || isBlank(email) || isBlank(password)) {
      return res.status(400).json({
        success: false,
        message: 'Name, email, and password are required and must not be blank',
        data: null
      });
    }

    // Validate email format
    if (!isValidEmail(email)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid email address format',
        data: null
      });
    }

    // Validate password length
    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 6 characters long',
        data: null
      });
    }

    // Check if email is already taken
    const existingUsers = await getAllUsers();
    const emailTaken = existingUsers.some(
      (user) => user.email.toLowerCase() === email.toLowerCase()
    );
    if (emailTaken) {
      return res.status(400).json({
        success: false,
        message: 'Email is already taken',
        data: null
      });
    }
    
    // Create new user
    const newUser = await createUser({ name, email, password });
    
    // Return success response
    res.status(201).json({
      success: true,
      message: 'User created successfully',
      data: {
        user: newUser
      }
    });
    
  } catch (error) {
    console.error('Signup error:', error);
    
    // Handle validation errors
    if (error.message.includes('Validation failed') || 
        error.message.includes('already exists')) {
      return res.status(400).json({
        success: false,
        message: error.message,
        data: null
      });
    }
    
    // Handle server errors
    res.status(500).json({
      success: false,
      message: 'Internal server error during signup',
      data: null
    });
  }
};

// User login controller
const login = async (req, res) => {
  try {
    const { email, password } = req.body;
    
    // Check if all required fields are provided and not just blanks
    if (
      !email || !password ||
      typeof email !== 'string' || typeof password !== 'string' ||
      email.trim() === '' || password.trim() === ''
    ) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required and cannot be blank',
        data: null
      });
    }
    
    // Authenticate user
    const user = await authenticateUser(email, password);
    
    // Generate JWT tokens
    const accessToken = generateToken(user);
    const refreshToken = generateRefreshToken(user);
    
    // Return success response with tokens
    res.status(200).json({
      success: true,
      message: 'Login successful',
      data: {
        user: user,
        tokens: {
          accessToken: accessToken,
          refreshToken: refreshToken,
          tokenType: 'Bearer',
          expiresIn: '7d'
        }
      }
    });
    
  } catch (error) {
    console.error('Login error:', error);
    
    // Handle authentication errors
    if (error.message.includes('Invalid email or password')) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password',
        data: null
      });
    }
    
    // Handle server errors
    res.status(500).json({
      success: false,
      message: 'Internal server error during login',
      data: null
    });
  }
};

// Get all users (for testing/admin purposes)
const getUsers = async (req, res) => {
  try {
    const users = await getAllUsers();
    
    res.status(200).json({
      success: true,
      message: 'Users retrieved successfully',
      data: {
        users: users,
        count: users.length
      }
    });
    
  } catch (error) {
    console.error('Get users error:', error);
    
    res.status(500).json({
      success: false,
      message: 'Internal server error while retrieving users',
      data: null
    });
  }
};

// User profile - returns authenticated user's profile
const getProfile = async (req, res) => {
  try {
    // req.user is set by the authenticateToken middleware
    const user = req.user;
    
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'User not authenticated',
        data: null
      });
    }
    
    // Return user profile (password already excluded by middleware)
    res.status(200).json({
      success: true,
      message: 'Profile retrieved successfully',
      data: {
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          created_at: user.created_at,
          updated_at: user.updated_at
        }
      }
    });
  } catch (error) {
    console.error('Get profile error:', error);
    
    res.status(500).json({
      success: false,
      message: 'Internal server error while retrieving profile',
      data: null
    });
  }
};

export {
  signup,
  login,
  getUsers,
  getProfile
};
