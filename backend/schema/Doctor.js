const mongoose = require('mongoose');

const doctorSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Doctor name is required'],
    trim: true,
    minlength: [2, 'Doctor name must be at least 2 characters long'],
    maxlength: [100, 'Doctor name cannot exceed 100 characters'],
    validate: {
      validator: function(v) {
        return /^[a-zA-Z\s\.]+$/.test(v);
      },
      message: 'Doctor name can only contain letters, spaces, and periods'
    }
  },
  specialty: {
    type: String,
    required: [true, 'Specialty is required'],
    trim: true,
    minlength: [3, 'Specialty must be at least 3 characters long'],
    maxlength: [200, 'Specialty cannot exceed 200 characters']
  },
  availableSlots: [{
    type: Date,
    validate: {
      validator: function(v) {
        return v >= new Date();
      },
      message: 'Available slots cannot be in the past'
    }
  }],
  contact: {
    type: String,
    required: [true, 'Contact information is required'],
    trim: true,
    validate: {
      validator: function(v) {
        // Basic phone number validation
        return /^[\+]?[1-9][\d]{0,15}$/.test(v.replace(/[\s\-\(\)]/g, ''));
      },
      message: 'Please provide a valid contact number'
    }
  },
  email: {
    type: String,
    trim: true,
    lowercase: true,
    validate: {
      validator: function(v) {
        if (!v) return true; // Email is optional
        return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
      },
      message: 'Please provide a valid email address'
    }
  },
  workingHours: {
    start: {
      type: String,
      required: [true, 'Working hours start time is required'],
      validate: {
        validator: function(v) {
          return /^(1[0-2]|0?[1-9]):([0-5][0-9]) (AM|PM)$/.test(v);
        },
        message: 'Start time must be in format: HH:MM AM/PM'
      }
    },
    end: {
      type: String,
      required: [true, 'Working hours end time is required'],
      validate: {
        validator: function(v) {
          return /^(1[0-2]|0?[1-9]):([0-5][0-9]) (AM|PM)$/.test(v);
        },
        message: 'End time must be in format: HH:MM AM/PM'
      }
    }
  },
  workingDays: {
    type: [String],
    required: [true, 'Working days are required'],
    enum: {
      values: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
      message: 'Working days must be valid day names'
    },
    validate: {
      validator: function(v) {
        return v.length > 0;
      },
      message: 'At least one working day must be specified'
    }
  },
  maxAppointmentsPerHour: {
    type: Number,
    default: 5,
    min: [1, 'Maximum appointments per hour must be at least 1'],
    max: [10, 'Maximum appointments per hour cannot exceed 10']
  },
  isActive: {
    type: Boolean,
    default: true
  },
  notes: {
    type: String,
    maxlength: [500, 'Notes cannot exceed 500 characters'],
    trim: true
  }
}, {
  timestamps: true,
});

// Index for efficient queries
doctorSchema.index({ name: 1 });
doctorSchema.index({ specialty: 1 });
doctorSchema.index({ isActive: 1 });

// Pre-save middleware for validation
doctorSchema.pre('save', function(next) {
  // Validate that end time is after start time
  if (this.workingHours && this.workingHours.start && this.workingHours.end) {
    const startTime = this.convertTimeToMinutes(this.workingHours.start);
    const endTime = this.convertTimeToMinutes(this.workingHours.end);
    
    if (startTime >= endTime) {
      return next(new Error('End time must be after start time'));
    }
  }
  
  next();
});

// Helper method to convert time string to minutes for comparison
doctorSchema.methods.convertTimeToMinutes = function(timeStr) {
  const match = timeStr.match(/(\d+):(\d+) (AM|PM)/);
  if (!match) return 0;
  
  let hour = parseInt(match[1]);
  const minute = parseInt(match[2]);
  const period = match[3];
  
  if (period === 'PM' && hour !== 12) hour += 12;
  if (period === 'AM' && hour === 12) hour = 0;
  
  return hour * 60 + minute;
};

// Static method to find doctors by specialty
doctorSchema.statics.findBySpecialty = async function(specialty) {
  try {
    return await this.find({ 
      specialty: { $regex: specialty, $options: 'i' },
      isActive: true 
    });
  } catch (error) {
    throw new Error(`Error finding doctors by specialty: ${error.message}`);
  }
};

// Static method to find available doctors
doctorSchema.statics.findAvailable = async function() {
  try {
    return await this.find({ isActive: true });
  } catch (error) {
    throw new Error(`Error finding available doctors: ${error.message}`);
  }
};

// Instance method to check if doctor is available on a specific day and time
doctorSchema.methods.isAvailable = function(day, time) {
  // Check if the day is a working day
  if (!this.workingDays.includes(day)) {
    return false;
  }
  
  // Check if time is within working hours
  const appointmentTime = this.convertTimeToMinutes(time);
  const startTime = this.convertTimeToMinutes(this.workingHours.start);
  const endTime = this.convertTimeToMinutes(this.workingHours.end);
  
  return appointmentTime >= startTime && appointmentTime < endTime;
};

// Instance method to add available slot
doctorSchema.methods.addAvailableSlot = function(dateTime) {
  if (dateTime < new Date()) {
    throw new Error('Cannot add past dates as available slots');
  }
  
  if (!this.availableSlots.includes(dateTime)) {
    this.availableSlots.push(dateTime);
  }
  
  return this.save();
};

// Instance method to remove available slot
doctorSchema.methods.removeAvailableSlot = function(dateTime) {
  this.availableSlots = this.availableSlots.filter(slot => 
    slot.getTime() !== dateTime.getTime()
  );
  return this.save();
};

// Error handling for validation errors
doctorSchema.post('save', function(error, doc, next) {
  if (error.name === 'ValidationError') {
    const messages = Object.values(error.errors).map(err => err.message);
    next(new Error(`Validation failed: ${messages.join(', ')}`));
  } else {
    next(error);
  }
});

module.exports = mongoose.model('Doctor', doctorSchema);
