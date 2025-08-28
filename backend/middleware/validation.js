const { validateRequired, validateEmail, validatePhone, validateDate, validateTime, ValidationError } = require('../utils/errorHandler');

// Chat input validation middleware
const validateChatInput = (req, res, next) => {
  try {
    const { userPrompt } = req.body;
    
    // Check if userPrompt exists
    if (!userPrompt) {
      throw new ValidationError('User prompt is required', 'userPrompt');
    }
    
    // Check if it's a string
    if (typeof userPrompt !== 'string') {
      throw new ValidationError('User prompt must be a string', 'userPrompt');
    }
    
    // Check if it's not empty
    if (userPrompt.trim().length === 0) {
      throw new ValidationError('User prompt cannot be empty', 'userPrompt');
    }
    
    // Check length limit
    if (userPrompt.length > 1000) {
      throw new ValidationError('User prompt cannot exceed 1000 characters', 'userPrompt');
    }
    
    // Sanitize input (basic XSS prevention)
    req.body.userPrompt = userPrompt.trim();
    
    next();
  } catch (error) {
    next(error);
  }
};

// Appointment validation middleware
const validateAppointmentData = (req, res, next) => {
  try {
    const { name, contact, doctor, date, time } = req.body;
    
    // Validate required fields
    validateRequired(req.body, ['name', 'contact', 'doctor', 'date', 'time']);
    
    // Validate name
    if (name.length < 2) {
      throw new ValidationError('Name must be at least 2 characters long', 'name');
    }
    
    if (name.length > 100) {
      throw new ValidationError('Name cannot exceed 100 characters', 'name');
    }
    
    if (!/^[a-zA-Z\s]+$/.test(name)) {
      throw new ValidationError('Name can only contain letters and spaces', 'name');
    }
    
    // Validate contact
    validatePhone(contact);
    
    // Validate doctor
    const validDoctors = ['surgeon', 'physician', 'specialist'];
    if (!validDoctors.includes(doctor)) {
      throw new ValidationError('Invalid doctor type', 'doctor');
    }
    
    // Validate date
    const appointmentDate = validateDate(date, 'date');
    
    // Validate time
    validateTime(time, 'time');
    
    // Check if appointment is within business hours (4-6 PM)
    const timeMatch = time.match(/(\d+):(\d+) (AM|PM)/);
    if (timeMatch) {
      let hour = parseInt(timeMatch[1]);
      const period = timeMatch[3];
      
      if (period === 'PM' && hour !== 12) hour += 12;
      if (period === 'AM' && hour === 12) hour = 0;
      
      if (hour < 16 || hour >= 18) {
        throw new ValidationError('Appointments are only available between 4:00 PM and 6:00 PM', 'time');
      }
    }
    
    // Sanitize and store validated data
    req.body.name = name.trim();
    req.body.contact = contact.trim();
    req.body.doctor = doctor.trim();
    req.body.date = appointmentDate;
    req.body.time = time.trim();
    
    next();
  } catch (error) {
    next(error);
  }
};

// Doctor validation middleware
const validateDoctorData = (req, res, next) => {
  try {
    const { name, specialty, contact, email, workingHours, workingDays } = req.body;
    
    // Validate required fields
    validateRequired(req.body, ['name', 'specialty', 'contact', 'workingHours', 'workingDays']);
    
    // Validate name
    if (name.length < 2) {
      throw new ValidationError('Doctor name must be at least 2 characters long', 'name');
    }
    
    if (name.length > 100) {
      throw new ValidationError('Doctor name cannot exceed 100 characters', 'name');
    }
    
    if (!/^[a-zA-Z\s\.]+$/.test(name)) {
      throw new ValidationError('Doctor name can only contain letters, spaces, and periods', 'name');
    }
    
    // Validate specialty
    if (specialty.length < 3) {
      throw new ValidationError('Specialty must be at least 3 characters long', 'specialty');
    }
    
    if (specialty.length > 200) {
      throw new ValidationError('Specialty cannot exceed 200 characters', 'specialty');
    }
    
    // Validate contact
    validatePhone(contact);
    
    // Validate email if provided
    if (email) {
      validateEmail(email);
    }
    
    // Validate working hours
    if (!workingHours.start || !workingHours.end) {
      throw new ValidationError('Both start and end times are required', 'workingHours');
    }
    
    validateTime(workingHours.start, 'workingHours.start');
    validateTime(workingHours.end, 'workingHours.end');
    
    // Check if end time is after start time
    const startTime = convertTimeToMinutes(workingHours.start);
    const endTime = convertTimeToMinutes(workingHours.end);
    
    if (startTime >= endTime) {
      throw new ValidationError('End time must be after start time', 'workingHours');
    }
    
    // Validate working days
    const validDays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
    if (!Array.isArray(workingDays) || workingDays.length === 0) {
      throw new ValidationError('At least one working day must be specified', 'workingDays');
    }
    
    for (const day of workingDays) {
      if (!validDays.includes(day)) {
        throw new ValidationError(`Invalid working day: ${day}`, 'workingDays');
      }
    }
    
    // Sanitize data
    req.body.name = name.trim();
    req.body.specialty = specialty.trim();
    req.body.contact = contact.trim();
    if (email) req.body.email = email.trim().toLowerCase();
    
    next();
  } catch (error) {
    next(error);
  }
};

// Helper function to convert time to minutes
const convertTimeToMinutes = (timeStr) => {
  const match = timeStr.match(/(\d+):(\d+) (AM|PM)/);
  if (!match) return 0;
  
  let hour = parseInt(match[1]);
  const minute = parseInt(match[2]);
  const period = match[3];
  
  if (period === 'PM' && hour !== 12) hour += 12;
  if (period === 'AM' && hour === 12) hour = 0;
  
  return hour * 60 + minute;
};

// Date range validation middleware
const validateDateRange = (req, res, next) => {
  try {
    const { startDate, endDate } = req.query;
    
    if (startDate) {
      const start = new Date(startDate);
      if (isNaN(start.getTime())) {
        throw new ValidationError('Invalid start date format', 'startDate');
      }
    }
    
    if (endDate) {
      const end = new Date(endDate);
      if (isNaN(end.getTime())) {
        throw new ValidationError('Invalid end date format', 'endDate');
      }
    }
    
    if (startDate && endDate) {
      const start = new Date(startDate);
      const end = new Date(endDate);
      
      if (start > end) {
        throw new ValidationError('Start date cannot be after end date');
      }
    }
    
    next();
  } catch (error) {
    next(error);
  }
};

// Pagination validation middleware
const validatePagination = (req, res, next) => {
  try {
    const { page, limit } = req.query;
    
    if (page) {
      const pageNum = parseInt(page);
      if (isNaN(pageNum) || pageNum < 1) {
        throw new ValidationError('Page must be a positive integer', 'page');
      }
    }
    
    if (limit) {
      const limitNum = parseInt(limit);
      if (isNaN(limitNum) || limitNum < 1 || limitNum > 100) {
        throw new ValidationError('Limit must be between 1 and 100', 'limit');
      }
    }
    
    next();
  } catch (error) {
    next(error);
  }
};

// ID validation middleware
const validateObjectId = (req, res, next) => {
  try {
    const { id } = req.params;
    
    if (!id) {
      throw new ValidationError('ID parameter is required');
    }
    
    // Basic MongoDB ObjectId validation (24 hex characters)
    if (!/^[0-9a-fA-F]{24}$/.test(id)) {
      throw new ValidationError('Invalid ID format');
    }
    
    next();
  } catch (error) {
    next(error);
  }
};

module.exports = {
  validateChatInput,
  validateAppointmentData,
  validateDoctorData,
  validateDateRange,
  validatePagination,
  validateObjectId
};
