// Centralized error handling utilities

// Custom error classes
class AppError extends Error {
  constructor(message, statusCode, errorCode = null) {
    super(message);
    this.statusCode = statusCode;
    this.errorCode = errorCode;
    this.isOperational = true;
    
    Error.captureStackTrace(this, this.constructor);
  }
}

class ValidationError extends AppError {
  constructor(message, field = null) {
    super(message, 400, 'VALIDATION_ERROR');
    this.field = field;
  }
}

class DatabaseError extends AppError {
  constructor(message) {
    super(message, 500, 'DATABASE_ERROR');
  }
}

class AuthenticationError extends AppError {
  constructor(message = 'Authentication failed') {
    super(message, 401, 'AUTHENTICATION_ERROR');
  }
}

class AuthorizationError extends AppError {
  constructor(message = 'Access denied') {
    super(message, 403, 'AUTHORIZATION_ERROR');
  }
}

class NotFoundError extends AppError {
  constructor(resource = 'Resource') {
    super(`${resource} not found`, 404, 'NOT_FOUND');
  }
}

class ConflictError extends AppError {
  constructor(message = 'Resource conflict') {
    super(message, 409, 'CONFLICT');
  }
}

// Error response formatter
const formatErrorResponse = (error, includeStack = false) => {
  const response = {
    error: {
      message: error.message,
      code: error.errorCode || 'INTERNAL_ERROR',
      statusCode: error.statusCode || 500
    }
  };
  
  if (includeStack && process.env.NODE_ENV === 'development') {
    response.error.stack = error.stack;
  }
  
  if (error.field) {
    response.error.field = error.field;
  }
  
  return response;
};

// Async error wrapper
const asyncHandler = (fn) => {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};

// Input validation helper
const validateRequired = (data, fields) => {
  const missing = [];
  
  fields.forEach(field => {
    if (!data[field] || (typeof data[field] === 'string' && data[field].trim() === '')) {
      missing.push(field);
    }
  });
  
  if (missing.length > 0) {
    throw new ValidationError(`Missing required fields: ${missing.join(', ')}`);
  }
};

// Email validation
const validateEmail = (email) => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    throw new ValidationError('Invalid email format', 'email');
  }
};

// Phone number validation
const validatePhone = (phone) => {
  const phoneRegex = /^[\+]?[1-9][\d]{0,15}$/;
  const cleanPhone = phone.replace(/[\s\-\(\)]/g, '');
  if (!phoneRegex.test(cleanPhone)) {
    throw new ValidationError('Invalid phone number format', 'phone');
  }
};

// Date validation
const validateDate = (date, fieldName = 'date') => {
  const dateObj = new Date(date);
  if (isNaN(dateObj.getTime())) {
    throw new ValidationError('Invalid date format', fieldName);
  }
  
  if (dateObj < new Date()) {
    throw new ValidationError('Date cannot be in the past', fieldName);
  }
  
  return dateObj;
};

// Time validation (HH:MM AM/PM format)
const validateTime = (time, fieldName = 'time') => {
  const timeRegex = /^(1[0-2]|0?[1-9]):([0-5][0-9]) (AM|PM)$/;
  if (!timeRegex.test(time)) {
    throw new ValidationError('Time must be in format: HH:MM AM/PM (e.g., 4:30 PM)', fieldName);
  }
  return time;
};

// MongoDB error handler
const handleMongoError = (error) => {
  if (error.name === 'ValidationError') {
    const messages = Object.values(error.errors).map(err => err.message);
    throw new ValidationError(`Validation failed: ${messages.join(', ')}`);
  }
  
  if (error.code === 11000) {
    const field = Object.keys(error.keyPattern)[0];
    throw new ConflictError(`${field} already exists`);
  }
  
  if (error.name === 'CastError') {
    throw new ValidationError('Invalid ID format');
  }
  
  throw new DatabaseError('Database operation failed');
};

// Rate limiting error
const createRateLimitError = (retryAfter = 60) => {
  return new AppError('Too many requests', 429, 'RATE_LIMIT_EXCEEDED');
};

// Logging utility
const logError = (error, req = null) => {
  const errorLog = {
    timestamp: new Date().toISOString(),
    message: error.message,
    stack: error.stack,
    statusCode: error.statusCode || 500,
    errorCode: error.errorCode || 'UNKNOWN_ERROR'
  };
  
  if (req) {
    errorLog.request = {
      method: req.method,
      url: req.url,
      ip: req.ip,
      userAgent: req.get('User-Agent')
    };
  }
  
  console.error('Error Log:', JSON.stringify(errorLog, null, 2));
};

// Global error handler middleware
const globalErrorHandler = (err, req, res, next) => {
  logError(err, req);
  
  // Handle known error types
  if (err instanceof AppError) {
    return res.status(err.statusCode).json(formatErrorResponse(err));
  }
  
  // Handle MongoDB errors
  if (err.name === 'MongoError' || err.name === 'ValidationError' || err.name === 'CastError') {
    try {
      handleMongoError(err);
    } catch (handledError) {
      return res.status(handledError.statusCode).json(formatErrorResponse(handledError));
    }
  }
  
  // Handle JSON parsing errors
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json(formatErrorResponse(new ValidationError('Invalid JSON format')));
  }
  
  // Handle unknown errors
  const unknownError = new AppError('An unexpected error occurred', 500);
  return res.status(500).json(formatErrorResponse(unknownError));
};

module.exports = {
  AppError,
  ValidationError,
  DatabaseError,
  AuthenticationError,
  AuthorizationError,
  NotFoundError,
  ConflictError,
  formatErrorResponse,
  asyncHandler,
  validateRequired,
  validateEmail,
  validatePhone,
  validateDate,
  validateTime,
  handleMongoError,
  createRateLimitError,
  logError,
  globalErrorHandler
};
