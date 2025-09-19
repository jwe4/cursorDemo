// SQLite database configuration and setup
import sqlite3 from 'sqlite3';
import { open } from 'sqlite';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Database file path
const dbPath = path.resolve(__dirname, 'data', 'users.db');

let db = null;

// Initialize database connection
const initializeDatabase = async () => {
  try {
    // Open database connection
    db = await open({
      filename: dbPath,
      driver: sqlite3.Database
    });

    console.log('✅ Connected to SQLite database');

    // Create users table if it doesn't exist
    await createUsersTable();
    
    // Create events table if it doesn't exist
    await createEventsTable();
    
    // Create registrations table if it doesn't exist
    await createRegistrationsTable();

    return db;
  } catch (error) {
    console.error('❌ Error connecting to database:', error.message);
    throw error;
  }
};

// Create users table
const createUsersTable = async () => {
  try {
    const sql = `
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE,
        password TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
    `;

    await db.exec(sql);
    console.log('✅ Users table created or already exists');
  } catch (error) {
    console.error('❌ Error creating users table:', error.message);
    throw error;
  }
};

// Create events table
const createEventsTable = async () => {
  try {
    const sql = `
      CREATE TABLE IF NOT EXISTS events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        description TEXT NOT NULL,
        address TEXT NOT NULL,
        date DATETIME NOT NULL,
        image_filename TEXT,
        user_id INTEGER NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
      );
    `;

    await db.exec(sql);
    console.log('✅ Events table created or already exists');
    
    // Add image_filename column to existing events table if it doesn't exist
    await addImageColumnIfNotExists();
  } catch (error) {
    console.error('❌ Error creating events table:', error.message);
    throw error;         
  }
};

// Add image_filename column to existing events table
const addImageColumnIfNotExists = async () => {
  try {
    // Check if column exists
    const tableInfo = await db.all("PRAGMA table_info(events)");
    const hasImageColumn = tableInfo.some(column => column.name === 'image_filename');
    
    if (!hasImageColumn) {
      await db.exec('ALTER TABLE events ADD COLUMN image_filename TEXT');
      console.log('✅ Added image_filename column to events table');
    }
  } catch (error) {
    console.error('❌ Error adding image_filename column:', error.message);
    // Don't throw error here as the table might already have the column
  }
};

// Create registrations table
const createRegistrationsTable = async () => {
  try {
    const sql = `
      CREATE TABLE IF NOT EXISTS registrations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        event_id INTEGER NOT NULL,
        user_id INTEGER NOT NULL,
        registered_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        status TEXT DEFAULT 'registered' CHECK (status IN ('registered', 'cancelled')),
        FOREIGN KEY (event_id) REFERENCES events (id) ON DELETE CASCADE,
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
        UNIQUE (event_id, user_id)
      );
    `;

    await db.exec(sql);
    console.log('✅ Registrations table created or already exists');
  } catch (error) {
    console.error('❌ Error creating registrations table:', error.message);
    throw error;
  }
};

// Get database instance
const getDatabase = () => {
  if (!db) {                                                                                              
    throw new Error('Database not initialized. Call initializeDatabase() first.');
  }
  return db;
};

// Close database connection
const closeDatabase = async () => {
  if (db) {
    await db.close();
    console.log('✅ Database connection closed');
  }
};

// Handle graceful shutdown
process.on('SIGINT', async () => {
  await closeDatabase();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  await closeDatabase();
  process.exit(0);
});

export {
  initializeDatabase,
  getDatabase,
  closeDatabase
};
