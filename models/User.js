// User model - SQLite database implementation
import bcrypt from 'bcryptjs';
import { getDatabase } from '../database.js';

// User validation schema
const validateUser = (userData) => {
  const errors = [];
  
  if (!userData.email || typeof userData.email !== 'string') {
    errors.push('Email is required and must be a string');
  } else if (!isValidEmail(userData.email)) {
    errors.push('Email must be a valid email address');
  }
  
  if (!userData.password || typeof userData.password !== 'string') {
    errors.push('Password is required and must be a string');
  } else if (userData.password.length < 6) {
    errors.push('Password must be at least 6 characters long');
  }
  
  if (!userData.name || typeof userData.name !== 'string') {
    errors.push('Name is required and must be a string');
  } else if (userData.name.trim().length < 2) {
    errors.push('Name must be at least 2 characters long');
  }
  
  return errors;
};

// Email validation helper
const isValidEmail = (email) => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
};

// Hash password
const hashPassword = async (password) => {
  const saltRounds = 12;
  return await bcrypt.hash(password, saltRounds);
};

// Compare password
const comparePassword = async (password, hashedPassword) => {
  return await bcrypt.compare(password, hashedPassword);
};

// Create a new user
const createUser = async (userData) => {
  const db = getDatabase();
  
  // Validate user data
  const validationErrors = validateUser(userData);
  if (validationErrors.length > 0) {
    throw new Error(`Validation failed: ${validationErrors.join(', ')}`);
  }
  
  // Check if user already exists
  const existingUser = await findUserByEmail(userData.email);
  if (existingUser) {
    throw new Error('User with this email already exists');
  }
  
  // Hash password
  const hashedPassword = await hashPassword(userData.password);
  
  try {
    // Insert user into database
    const result = await db.run(
      `INSERT INTO users (name, email, password, created_at, updated_at) 
       VALUES (?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
      [userData.name.trim(), userData.email.toLowerCase().trim(), hashedPassword]
    );
    
    // Get the created user
    const newUser = await db.get(
      'SELECT id, name, email, created_at, updated_at FROM users WHERE id = ?',
      [result.lastID]
    );
    
    return newUser;
  } catch (error) {
    if (error.code === 'SQLITE_CONSTRAINT_UNIQUE') {
      throw new Error('User with this email already exists');
    }
    throw new Error(`Database error: ${error.message}`);
  }
};

// Find user by email
const findUserByEmail = async (email) => {
  const db = getDatabase();
  
  try {
    const user = await db.get(
      'SELECT * FROM users WHERE email = ?',
      [email.toLowerCase().trim()]
    );
    return user || null;
  } catch (error) {
    throw new Error(`Database error: ${error.message}`);
  }
};

// Find user by ID
const findUserById = async (id) => {
  const db = getDatabase();
  
  try {
    const user = await db.get(
      'SELECT * FROM users WHERE id = ?',
      [parseInt(id)]
    );
    return user || null;
  } catch (error) {
    throw new Error(`Database error: ${error.message}`);
  }
};

// Get user without password field
const getUserWithoutPassword = (user) => {
  if (!user) return null;
  
  const { password, ...userWithoutPassword } = user;
  return userWithoutPassword;
};

// Authenticate user (for login)
const authenticateUser = async (email, password) => {
  const user = await findUserByEmail(email);
  if (!user) {
    throw new Error('Invalid email or password');
  }
  
  const isPasswordValid = await comparePassword(password, user.password);
  if (!isPasswordValid) {
    throw new Error('Invalid email or password');
  }
  
  return getUserWithoutPassword(user);
};

// Get all users (for testing purposes)
const getAllUsers = async () => {
  const db = getDatabase();
  
  try {
    const users = await db.all(
      'SELECT id, name, email, created_at, updated_at FROM users ORDER BY created_at DESC'
    );
    return users;
  } catch (error) {
    throw new Error(`Database error: ${error.message}`);
  }
};

// Clear all users (for testing purposes)
const clearAllUsers = async () => {
  const db = getDatabase();
  
  try {
    await db.run('DELETE FROM users');
    await db.run('DELETE FROM sqlite_sequence WHERE name = "users"'); // Reset auto-increment
    return true;
  } catch (error) {
    throw new Error(`Database error: ${error.message}`);
  }
};

// Update user
const updateUser = async (id, updateData) => {
  const db = getDatabase();
  
  try {
    // Build dynamic update query
    const allowedFields = ['name', 'email'];
    const updates = [];
    const values = [];
    
    for (const [key, value] of Object.entries(updateData)) {
      if (allowedFields.includes(key) && value !== undefined) {
        updates.push(`${key} = ?`);
        values.push(key === 'email' ? value.toLowerCase().trim() : value.trim());
      }
    }
    
    if (updates.length === 0) {
      throw new Error('No valid fields to update');
    }
    
    updates.push('updated_at = CURRENT_TIMESTAMP');
    values.push(parseInt(id));
    
    const result = await db.run(
      `UPDATE users SET ${updates.join(', ')} WHERE id = ?`,
      values
    );
    
    if (result.changes === 0) {
      throw new Error('User not found');
    }
    
    // Return updated user
    return await findUserById(id);
  } catch (error) {
    if (error.code === 'SQLITE_CONSTRAINT_UNIQUE') {
      throw new Error('Email already exists');
    }
    throw new Error(`Database error: ${error.message}`);
  }
};

// Delete user
const deleteUser = async (id) => {
  const db = getDatabase();
  
  try {
    const result = await db.run(
      'DELETE FROM users WHERE id = ?',
      [parseInt(id)]
    );
    
    if (result.changes === 0) {
      throw new Error('User not found');
    }
    
    return true;
  } catch (error) {
    throw new Error(`Database error: ${error.message}`);
  }
};

export {
  createUser,
  findUserByEmail,
  findUserById,
  authenticateUser,
  getUserWithoutPassword,
  getAllUsers,
  clearAllUsers,
  updateUser,
  deleteUser,
  validateUser
};