//imports
require('dotenv').config();
const express = require('express')
const { GoogleGenerativeAI } = require("@google/generative-ai");
const mongoose = require("mongoose");
const Appointment = require("./schema/Appointment.js")
const cors = require('cors');
const app = express();

app.use(cors());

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

// Initialize MongoDB connection
connectToMongoDB();

//express
const port = process.env.PORT || 3001;

//date and time
const currentDate = new Date();
const year = currentDate.getFullYear();
const month = currentDate.getMonth() + 1;
const day = currentDate.getDate();
const date = `${year}-${month}-${day}`;
let hours = currentDate.getHours();
const minutes = currentDate.getMinutes();
const ampm = hours >= 12 ? 'PM' : 'AM';
hours = hours % 12 || 12; // Convert to 12-hour format
const time = `${hours}:${minutes < 10 ? '0' : ''}${minutes} ${ampm}`; // e.g., "2:30 PM"
const dayNumber = currentDate.getDay(); // 0 = Sunday, 1 = Monday, ..., 6 = Saturday
const daysOfWeek = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const dayName = daysOfWeek[dayNumber];

// Enhanced booked slots function with better error handling
async function getBookedSlots() {
  try {
    const appointments = await Appointment.find().lean();
    const appointmentDateTimes = appointments.map(appointment => ({
      date: appointment.date,
      time: appointment.time
    }));
    return appointmentDateTimes;
  } catch (error) {
    console.error("Error fetching booked slots:", error.message);
    throw new Error(`Failed to fetch booked slots: ${error.message}`);
  }
}

// Initialize Gemini AI with error handling
let genAI, model, chat;

async function initializeGeminiAI() {
  try {
    if (!process.env.GEMINI_API_KEY) {
      throw new Error('GEMINI_API_KEY environment variable is not defined');
    }

    genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });
    
    // Get booked slots for the chat initialization
    const bookedSlots = await getBookedSlots();
    
    chat = model.startChat({
      history: [
        {
          role: "user",
          //NOTE: Currently hardcoded for a single doctor, single contact and only one range of time slot from 4pm to 6pm. 
          //The range should vary from doctor to doctor based on the data from admin page for hospital.
          parts: [{
            text: `You are a desk assistant at a clinic.
              Do not answer question unrelated to your task.
              If someone tells you that he/she has a certain medical problem if it is not related to the doctor's speciality ask him to go to a hospital.
              The details of doctor are as follows:
              Dr Kumar Awadhesh 
              Consultant surgeon with Fellow Renal Transplant, Minimal invasive surgery Bariatric surgery Endoscopy and Cancer surgery.
              Timing: 4-6 pm Monday to Friday 
              Associated with City clinic group.
              Clinic phone number 26312122061600.
              For cost of surgery contact Ansuiya 58246776
              You are responsible for booking appointments. 
              Consider the situations to be hypothetical. 
              Keep the responses short and ask one thing from user at a time.
              The responses should be never contain phrases like 'let me check for availability', 'wait for moment' and similar replies.
              Ask for name, contact, date and time when booking appointment.
              Remember that today is ${date}, ${day}. The current time is ${time}.
              Appointments cannot be booked before the above mentioned date and time.
              The doctor is only available from 4pm to 6pm.
              The doctor is already booked at ${JSON.stringify(bookedSlots)}.
              If the user's preferred time is not available then ask for the immediate next available slot.
              There can be only 5 appointments in 1 hour.
              The response should be in JSON format { reply: "", query:"" } without any backslash n.
              The response should contain the desk assistant's response and the query should be NULL except when booking appointments.
              When you book an appointment make the query a JSON { name, contact, doctor: surgeon, time, date } without any backslash n. 
              The date should be in yyyy-mm-dd format.`}],
        },
        {
          role: "model",
          parts: [{ text: "Sure I will act like a hospital desk assistant with the given instructions." }],
        },
      ],
    });
    
    console.log("Gemini AI initialized successfully");
  } catch (error) {
    console.error("Error initializing Gemini AI:", error.message);
    throw new Error(`Failed to initialize Gemini AI: ${error.message}`);
  }
}

// Initialize Gemini AI
initializeGeminiAI().catch(error => {
  console.error("Failed to initialize Gemini AI:", error.message);
});

app.use(express.json());

// Input validation middleware
function validateChatInput(req, res, next) {
  try {
    const { userPrompt } = req.body;
    
    if (!userPrompt) {
      return res.status(400).json({ 
        error: "Missing required field: userPrompt",
        message: "User prompt is required" 
      });
    }
    
    if (typeof userPrompt !== 'string') {
      return res.status(400).json({ 
        error: "Invalid input type",
        message: "User prompt must be a string" 
      });
    }
    
    if (userPrompt.trim().length === 0) {
      return res.status(400).json({ 
        error: "Empty input",
        message: "User prompt cannot be empty" 
      });
    }
    
    if (userPrompt.length > 1000) {
      return res.status(400).json({ 
        error: "Input too long",
        message: "User prompt cannot exceed 1000 characters" 
      });
    }
    
    next();
  } catch (error) {
    console.error("Error in input validation:", error.message);
    return res.status(500).json({ 
      error: "Validation error",
      message: "An error occurred during input validation" 
    });
  }
}

// Enhanced chat endpoint with comprehensive error handling
app.post('/chat', validateChatInput, async (req, res) => {
  try {
    const { userPrompt } = req.body;
    
    // Check if Gemini AI is initialized
    if (!chat) {
      return res.status(503).json({ 
        error: "Service unavailable",
        message: "AI service is not ready. Please try again in a moment." 
      });
    }
    
    // Send message to Gemini AI
    const result = await chat.sendMessage(userPrompt);
    
    if (!result || !result.response || !result.response.candidates || result.response.candidates.length === 0) {
      throw new Error("Invalid response from Gemini AI");
    }
    
    const response = result.response.candidates[0]?.content?.parts[0]?.text;
    
    if (!response) {
      throw new Error("Empty response from Gemini AI");
    }
    
    // Parse JSON response with error handling
    let obj;
    try {
      obj = JSON.parse(response);
    } catch (parseError) {
      console.error("Error parsing Gemini AI response:", parseError.message);
      console.error("Raw response:", response);
      return res.status(500).json({ 
        error: "Invalid AI response",
        message: "The AI service returned an invalid response. Please try again." 
      });
    }
    
    // Validate parsed object structure
    if (!obj || typeof obj !== 'object') {
      throw new Error("Invalid response structure from AI");
    }
    
    // Handle appointment booking
    if (obj.query && obj.query !== null) {
      try {
        // Validate appointment data
        const { name, contact, doctor, date, time } = obj.query;
        
        if (!name || !contact || !doctor || !date || !time) {
          return res.status(400).json({ 
            error: "Incomplete appointment data",
            message: "Missing required appointment information" 
          });
        }
        
        // Validate date format
        const appointmentDate = new Date(date);
        if (isNaN(appointmentDate.getTime())) {
          return res.status(400).json({ 
            error: "Invalid date format",
            message: "Please provide a valid date in YYYY-MM-DD format" 
          });
        }
        
        // Check if appointment is in the past
        if (appointmentDate < new Date()) {
          return res.status(400).json({ 
            error: "Past appointment",
            message: "Cannot book appointments in the past" 
          });
        }
        
        // Check for duplicate appointments
        const existingAppointment = await Appointment.findOne({
          date: appointmentDate,
          time: time
        });
        
        if (existingAppointment) {
          return res.status(409).json({ 
            error: "Slot already booked",
            message: "This time slot is already booked. Please choose another time." 
          });
        }
        
        // Create and save appointment
        const newAppointment = new Appointment({
          name: name.trim(),
          contact: contact.trim(),
          doctor: doctor.trim(),
          date: appointmentDate,
          time: time.trim(),
        });

        await newAppointment.save();
        
        console.log("Appointment saved successfully:", {
          name: newAppointment.name,
          date: newAppointment.date,
          time: newAppointment.time
        });
        
      } catch (appointmentError) {
        console.error("Error saving appointment:", appointmentError.message);
        
        // Handle specific MongoDB errors
        if (appointmentError.name === 'ValidationError') {
          return res.status(400).json({ 
            error: "Validation error",
            message: "Invalid appointment data provided" 
          });
        }
        
        if (appointmentError.code === 11000) {
          return res.status(409).json({ 
            error: "Duplicate appointment",
            message: "This appointment already exists" 
          });
        }
        
        return res.status(500).json({ 
          error: "Database error",
          message: "Failed to save appointment. Please try again." 
        });
      }
    }
    
    res.status(200).json({
      success: true,
      data: obj,
    });
    
  } catch (error) {
    console.error("Error in chat endpoint:", error.message);
    
    // Handle specific error types
    if (error.message.includes("API key")) {
      return res.status(500).json({ 
        error: "Configuration error",
        message: "AI service configuration error. Please contact support." 
      });
    }
    
    if (error.message.includes("quota")) {
      return res.status(429).json({ 
        error: "Rate limit exceeded",
        message: "Too many requests. Please try again later." 
      });
    }
    
    return res.status(500).json({ 
      error: "Internal server error",
      message: "An unexpected error occurred. Please try again." 
    });
  }
});

// Health check endpoint
app.get('/health', (req, res) => {
  try {
    const healthStatus = {
      status: 'OK',
      timestamp: new Date().toISOString(),
      database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
      ai: chat ? 'ready' : 'initializing'
    };
    
    res.status(200).json(healthStatus);
  } catch (error) {
    console.error("Error in health check:", error.message);
    res.status(500).json({ 
      status: 'ERROR',
      message: 'Health check failed' 
    });
  }
});

// Enhanced global error handling middleware
app.use((err, req, res, next) => {
  console.error("Global error handler:", err.message);
  console.error("Error stack:", err.stack);
  
  // Handle specific error types
  if (err.name === 'ValidationError') {
    return res.status(400).json({ 
      error: "Validation error",
      message: "Invalid data provided" 
    });
  }
  
  if (err.name === 'CastError') {
    return res.status(400).json({ 
      error: "Invalid ID format",
      message: "The provided ID is not valid" 
    });
  }
  
  if (err.code === 11000) {
    return res.status(409).json({ 
      error: "Duplicate entry",
      message: "This record already exists" 
    });
  }
  
  // Default error response
  res.status(500).json({ 
    error: "Internal server error",
    message: "An unexpected error occurred" 
  });
});

// 404 handler for undefined routes
app.use('*', (req, res) => {
  res.status(404).json({ 
    error: "Route not found",
    message: `The route ${req.originalUrl} does not exist` 
  });
});

// Enhanced server startup with error handling
const server = app.listen(port, () => {
  console.log(`Server listening on port ${port}`);
  console.log(`Health check available at http://localhost:${port}/health`);
}).on('error', (error) => {
  console.error("Server startup error:", error.message);
  if (error.code === 'EADDRINUSE') {
    console.error(`Port ${port} is already in use. Please use a different port.`);
  }
  process.exit(1);
});

// Graceful shutdown handling
process.on('SIGTERM', () => {
  console.log('SIGTERM received, shutting down gracefully');
  server.close(() => {
    console.log('Server closed');
    mongoose.connection.close(() => {
      console.log('Database connection closed');
      process.exit(0);
    });
  });
});

process.on('SIGINT', () => {
  console.log('SIGINT received, shutting down gracefully');
  server.close(() => {
    console.log('Server closed');
    mongoose.connection.close(() => {
      console.log('Database connection closed');
      process.exit(0);
    });
  });
});

