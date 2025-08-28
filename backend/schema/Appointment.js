const mongoose = require('mongoose');

const appointmentSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Name is required'],
    trim: true,
    minlength: [2, 'Name must be at least 2 characters long'],
    maxlength: [100, 'Name cannot exceed 100 characters'],
    validate: {
      validator: function(v) {
        return /^[a-zA-Z\s]+$/.test(v);
      },
      message: 'Name can only contain letters and spaces'
    }
  },
  contact: {
    type: String,
    required: [true, 'Contact number is required'],
    trim: true,
    validate: {
      validator: function(v) {
        // Basic phone number validation (adjust regex as needed for your region)
        return /^[\+]?[1-9][\d]{0,15}$/.test(v.replace(/[\s\-\(\)]/g, ''));
      },
      message: 'Please provide a valid contact number'
    }
  },
  doctor: {
    type: String,
    required: [true, 'Doctor information is required'],
    trim: true,
    enum: {
      values: ['surgeon', 'physician', 'specialist'],
      message: 'Doctor type must be one of: surgeon, physician, specialist'
    }
  },
  date: {
    type: Date,
    required: [true, 'Appointment date is required'],
    validate: {
      validator: function(v) {
        // Check if date is not in the past
        return v >= new Date(new Date().setHours(0, 0, 0, 0));
      },
      message: 'Appointment date cannot be in the past'
    }
  },
  time: {
    type: String,
    required: [true, 'Appointment time is required'],
    trim: true,
    validate: {
      validator: function(v) {
        // Basic time format validation (HH:MM AM/PM)
        return /^(1[0-2]|0?[1-9]):([0-5][0-9]) (AM|PM)$/.test(v);
      },
      message: 'Time must be in format: HH:MM AM/PM (e.g., 4:30 PM)'
    }
  },
  status: {
    type: String,
    enum: ['scheduled', 'confirmed', 'cancelled', 'completed'],
    default: 'scheduled'
  },
  notes: {
    type: String,
    maxlength: [500, 'Notes cannot exceed 500 characters'],
    trim: true
  }
}, {
  timestamps: true,
});

// Compound index to prevent duplicate appointments
appointmentSchema.index({ date: 1, time: 1 }, { unique: true });

// Pre-save middleware for additional validation
appointmentSchema.pre('save', function(next) {
  // Check if appointment is within business hours (4-6 PM)
  const timeStr = this.time;
  const timeMatch = timeStr.match(/(\d+):(\d+) (AM|PM)/);
  
  if (timeMatch) {
    let hour = parseInt(timeMatch[1]);
    const minute = parseInt(timeMatch[2]);
    const period = timeMatch[3];
    
    // Convert to 24-hour format for comparison
    if (period === 'PM' && hour !== 12) hour += 12;
    if (period === 'AM' && hour === 12) hour = 0;
    
    // Check if time is between 4 PM (16:00) and 6 PM (18:00)
    if (hour < 16 || hour >= 18) {
      return next(new Error('Appointments are only available between 4:00 PM and 6:00 PM'));
    }
  }
  
  next();
});

// Static method to check availability
appointmentSchema.statics.checkAvailability = async function(date, time) {
  try {
    const existingAppointment = await this.findOne({ date, time });
    return !existingAppointment;
  } catch (error) {
    throw new Error(`Error checking availability: ${error.message}`);
  }
};

// Static method to get appointments by date range
appointmentSchema.statics.getAppointmentsByDateRange = async function(startDate, endDate) {
  try {
    return await this.find({
      date: {
        $gte: startDate,
        $lte: endDate
      }
    }).sort({ date: 1, time: 1 });
  } catch (error) {
    throw new Error(`Error fetching appointments: ${error.message}`);
  }
};

// Instance method to cancel appointment
appointmentSchema.methods.cancelAppointment = function() {
  this.status = 'cancelled';
  return this.save();
};

// Error handling for duplicate key errors
appointmentSchema.post('save', function(error, doc, next) {
  if (error.name === 'MongoError' && error.code === 11000) {
    next(new Error('This time slot is already booked. Please choose another time.'));
  } else {
    next(error);
  }
});

module.exports = mongoose.model("Appointment", appointmentSchema);

