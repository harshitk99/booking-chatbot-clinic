# Error Handling Guide

This document outlines the comprehensive error handling improvements made to the AI Chatbot backend.

## Overview

The backend now includes robust error handling with:
- Custom error classes
- Centralized error handling utilities
- Input validation middleware
- Enhanced database error handling
- Proper HTTP status codes
- Detailed error logging

## File Structure

```
backend/
├── server.js                 # Main server with enhanced error handling
├── schema/
│   ├── Appointment.js        # Enhanced with validation and error handling
│   └── Doctor.js            # Enhanced with validation and error handling
├── utils/
│   └── errorHandler.js      # Centralized error handling utilities
├── middleware/
│   └── validation.js        # Input validation middleware
└── ERROR_HANDLING_GUIDE.md  # This file
```

## Error Classes

### AppError (Base Class)
- Custom error class with status code and error code
- Extends the built-in Error class
- Includes stack trace capture

### Specific Error Types
- `ValidationError` (400) - Input validation failures
- `DatabaseError` (500) - Database operation failures
- `AuthenticationError` (401) - Authentication failures
- `AuthorizationError` (403) - Authorization failures
- `NotFoundError` (404) - Resource not found
- `ConflictError` (409) - Resource conflicts (e.g., duplicate entries)

## Key Improvements

### 1. Server.js Enhancements

#### MongoDB Connection
```javascript
// Enhanced MongoDB connection with better error handling
async function connectToMongoDB() {
  try {
    if (!process.env.MONGO_DB_URI) {
      throw new Error('MONGO_DB_URI environment variable is not defined');
    }
    
    await mongoose.connect(process.env.MONGO_DB_URI, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });
    console.log("Connected to MongoDB successfully");
  } catch (error) {
    console.error("MongoDB connection error:", error.message);
    process.exit(1); // Exit if we can't connect to database
  }
}
```

#### Chat Endpoint
- Input validation middleware
- JSON parsing error handling
- Appointment data validation
- Duplicate appointment checking
- Comprehensive error responses

#### Global Error Handling
- Enhanced error middleware
- Specific error type handling
- Proper HTTP status codes
- 404 handler for undefined routes

#### Graceful Shutdown
- SIGTERM and SIGINT handlers
- Proper server and database cleanup

### 2. Schema Enhancements

#### Appointment Schema
- Field validation with custom messages
- Pre-save middleware for business logic
- Compound index to prevent duplicates
- Static methods for common operations
- Post-save error handling

#### Doctor Schema
- Comprehensive field validation
- Working hours validation
- Static methods for queries
- Instance methods for operations
- Error handling for validation failures

### 3. Utility Functions

#### Error Handler (`utils/errorHandler.js`)
- Custom error classes
- Error response formatter
- Async error wrapper
- Input validation helpers
- MongoDB error handler
- Logging utility

#### Validation Functions
- `validateRequired()` - Check required fields
- `validateEmail()` - Email format validation
- `validatePhone()` - Phone number validation
- `validateDate()` - Date validation
- `validateTime()` - Time format validation

### 4. Middleware

#### Validation Middleware (`middleware/validation.js`)
- `validateChatInput()` - Chat input validation
- `validateAppointmentData()` - Appointment data validation
- `validateDoctorData()` - Doctor data validation
- `validateDateRange()` - Date range validation
- `validatePagination()` - Pagination parameters validation
- `validateObjectId()` - MongoDB ObjectId validation

## Error Response Format

All error responses follow a consistent format:

```json
{
  "error": {
    "message": "Human-readable error message",
    "code": "ERROR_CODE",
    "statusCode": 400,
    "field": "fieldName" // Optional, for validation errors
  }
}
```

## HTTP Status Codes

- `200` - Success
- `400` - Bad Request (validation errors)
- `401` - Unauthorized
- `403` - Forbidden
- `404` - Not Found
- `409` - Conflict (duplicate entries)
- `429` - Too Many Requests
- `500` - Internal Server Error
- `503` - Service Unavailable

## Usage Examples

### Using Custom Error Classes
```javascript
const { ValidationError, NotFoundError } = require('./utils/errorHandler');

// Throw validation error
if (!userInput) {
  throw new ValidationError('User input is required', 'userInput');
}

// Throw not found error
if (!appointment) {
  throw new NotFoundError('Appointment');
}
```

### Using Validation Middleware
```javascript
const { validateChatInput } = require('./middleware/validation');

app.post('/chat', validateChatInput, async (req, res) => {
  // Handler code
});
```

### Using Async Error Wrapper
```javascript
const { asyncHandler } = require('./utils/errorHandler');

app.get('/appointments', asyncHandler(async (req, res) => {
  const appointments = await Appointment.find();
  res.json(appointments);
}));
```

## Error Logging

All errors are logged with:
- Timestamp
- Error message and stack trace
- HTTP status code
- Request details (method, URL, IP, user agent)
- Error code for categorization

## Best Practices

1. **Always use try-catch blocks** for async operations
2. **Validate input data** before processing
3. **Use appropriate HTTP status codes**
4. **Provide meaningful error messages**
5. **Log errors for debugging**
6. **Handle database errors specifically**
7. **Use custom error classes** for consistency
8. **Sanitize user input** to prevent XSS
9. **Check for duplicate entries** before saving
10. **Implement graceful shutdown** for clean exits

## Testing Error Handling

To test the error handling:

1. **Validation Errors**: Send invalid data to endpoints
2. **Database Errors**: Disconnect database or send invalid queries
3. **Authentication Errors**: Send requests without proper authentication
4. **Rate Limiting**: Send too many requests quickly
5. **Graceful Shutdown**: Use Ctrl+C or kill signals

## Monitoring

Monitor these error types:
- `VALIDATION_ERROR` - Input validation issues
- `DATABASE_ERROR` - Database connection/query issues
- `AUTHENTICATION_ERROR` - Authentication failures
- `RATE_LIMIT_EXCEEDED` - Too many requests
- `INTERNAL_ERROR` - Unexpected errors

## Future Improvements

1. Add request rate limiting
2. Implement API key authentication
3. Add request/response logging
4. Implement error reporting service integration
5. Add performance monitoring
6. Create error recovery mechanisms
