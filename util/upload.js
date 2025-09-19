// Multer configuration for file uploads
import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Ensure .@public/images directory exists
const uploadsDir = path.resolve(__dirname, '../.@public/images');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// Configure storage
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (req, file, cb) => {
    // Generate unique filename: timestamp-random-originalname
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const fileExtension = path.extname(file.originalname);
    const fileName = `event-${uniqueSuffix}${fileExtension}`;
    cb(null, fileName);
  }
});

// File filter for images only
const fileFilter = (req, file, cb) => {
  // Check if file is an image
  if (file.mimetype.startsWith('image/')) {
    cb(null, true);
  } else {
    cb(new Error('Only image files are allowed!'), false);
  }
};

// Configure multer
const upload = multer({
  storage: storage,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB limit
    files: 1 // Only one file at a time
  },
  fileFilter: fileFilter
});

// Middleware for single image upload
const uploadEventImage = upload.single('image');

// Custom middleware with error handling
const handleImageUpload = (req, res, next) => {
  uploadEventImage(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({
          success: false,
          message: 'File too large. Maximum size is 5MB.',
          data: null
        });
      }
      if (err.code === 'LIMIT_FILE_COUNT') {
        return res.status(400).json({
          success: false,
          message: 'Too many files. Only one image allowed.',
          data: null
        });
      }
      if (err.code === 'LIMIT_UNEXPECTED_FILE') {
        return res.status(400).json({
          success: false,
          message: 'Unexpected field. Use "image" field name.',
          data: null
        });
      }
      return res.status(400).json({
        success: false,
        message: `Upload error: ${err.message}`,
        data: null
      });
    }
    
    if (err) {
      if (err.message === 'Only image files are allowed!') {
        return res.status(400).json({
          success: false,
          message: 'Only image files (PNG, JPG, JPEG, GIF, WebP) are allowed.',
          data: null
        });
      }
      return res.status(500).json({
        success: false,
        message: `Server error during upload: ${err.message}`,
        data: null
      });
    }
    
    next();
  });
};

// Helper function to delete uploaded file
const deleteUploadedFile = (filename) => {
  if (!filename) return;
  
  const filePath = path.join(uploadsDir, filename);
  fs.unlink(filePath, (err) => {
    if (err && err.code !== 'ENOENT') {
      console.error('Error deleting file:', err);
    }
  });
};

// Helper function to get file path
const getImagePath = (filename) => {
  if (!filename) return null;
  return path.join(uploadsDir, filename);
};

// Helper function to get image URL for API responses
const getImageUrl = (req, filename) => {
  if (!filename) return null;
  const protocol = req.protocol;
  const host = req.get('host');
  return `${protocol}://${host}/public/images/${filename}`;
};

// Middleware to serve uploaded images
const serveUploads = (req, res, next) => {
  const filename = req.params.filename;
  const filePath = path.join(uploadsDir, filename);
  
  // Check if file exists
  if (!fs.existsSync(filePath)) {
    return res.status(404).json({
      success: false,
      message: 'Image not found',
      data: null
    });
  }
  
  // Serve the file
  res.sendFile(filePath);
};

export {
  handleImageUpload,
  deleteUploadedFile,
  getImagePath,
  getImageUrl,
  serveUploads,
  uploadsDir
};
