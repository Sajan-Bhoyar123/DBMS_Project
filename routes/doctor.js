const express = require("express");
const router = express.Router();
const multer = require("multer");
const path = require("path");
const doctorController = require("../controllers/doctor");
const AIService = require('../utils/aiService');
const { isAuthenticated } = require("../middleware");

// Configure multer for uploads
const storage = require("../cloudConfig.js").storage;
const upload = multer({ storage });

// GET routes
router.get("/dashboard", isAuthenticated, doctorController.dashboard);
router.get("/availability", isAuthenticated, doctorController.availability);
router.get("/appointments", isAuthenticated, doctorController.appointments);
router.get("/pastappointments", isAuthenticated, doctorController.pastAppointments);
router.get("/todaysappointments", isAuthenticated, doctorController.todaysAppointments);
router.get("/upcomingappointments", isAuthenticated, doctorController.upcomingAppointments);
router.get("/filterdoctorappointments", isAuthenticated, doctorController.filterDoctorAppointments);
router.get("/api/appointment-counts", isAuthenticated, doctorController.getFilteredAppointmentCounts);
router.get("/patients", isAuthenticated, doctorController.patients);
router.get("/patient/:id/healthrecords", isAuthenticated, doctorController.healthRecords);
router.get("/:doctorId/patient/:patientId/prescriptions", isAuthenticated, doctorController.prescriptions);
router.get("/calendar", isAuthenticated, doctorController.calendar);

// POST routes for availability management
router.post("/availability", isAuthenticated, doctorController.updateAvailability);

// Doctor cancellation route
router.post("/cancel-appointment/:id", isAuthenticated, doctorController.cancelAppointment);

// Combined routes using `router.route()`
router
  .route("/appointments/addAppointmentDetails/:id")
  .get(isAuthenticated, doctorController.renderAddAppointmentDetails)
  .post(
    isAuthenticated,
    upload.fields([
      { name: "patient[prescription]", maxCount: 1 },
      { name: "patient[medicalReports]", maxCount: 5 },
      { name: "patient[bill]", maxCount: 1 },
    ]),
    doctorController.addAppointmentDetails
  );

router
  .route("/appointments/edit/:id")
  .get(isAuthenticated, doctorController.renderEditAppointment)
  .post(
    isAuthenticated,
    upload.fields([
      { name: "patient[prescription]", maxCount: 1 },
      { name: "patient[medicalReports]", maxCount: 5 },
      { name: "patient[bill]", maxCount: 1 },
    ]),
    doctorController.editAppointment
  );

// Edit appointment details route
router
  .route("/appointments/editAppointmentDetails/:id")
  .get(isAuthenticated, doctorController.renderEditAppointment)
  .post(
    isAuthenticated,
    upload.fields([
      { name: "patient[prescription]", maxCount: 1 },
      { name: "patient[medicalReports]", maxCount: 5 },
      { name: "patient[bill]", maxCount: 1 },
    ]),
    doctorController.editAppointment
  );

// POST-only routes
router.post("/generate-certificate/:patientId", isAuthenticated, doctorController.generateCertificate);
router.post("/appointments/confirm/:id", isAuthenticated, doctorController.confirmAppointment);
router.post("/appointments/reject/:id", isAuthenticated, doctorController.rejectAppointment);
router.post("/appointments/patient-not-come/:id", isAuthenticated, doctorController.markPatientNotCome);
router.post("/appointments/complete/:id", isAuthenticated, doctorController.completeAppointment);

// Chat routes
router.get("/chat", isAuthenticated, async (req, res) => {
  try {
    const doctorId = req.user._id;
    const doctor = await require("../models/doctor").findById(doctorId);
    res.render("doctor/chat", { doctor });
  } catch (error) {
    console.error('Chat page error:', error);
    res.redirect("/doctor/dashboard");
  }
});

router.post("/chat", async (req, res) => {
  try {
    const { message } = req.body;
    const doctorId = req.user._id;
    const doctor = await require("../models/doctor").findById(doctorId);

    if (!message || message.trim() === '') {
      return res.status(400).json({ error: 'Message is required' });
    }

    // Generate AI response using the new AI service
    const aiResponse = await AIService.generateResponse(message, 'doctor', doctor.username);

    res.json({ 
      response: aiResponse,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('Chat error:', error);
    res.status(500).json({ 
      response: "I'm having trouble processing your message right now. Please try again in a moment.",
      timestamp: new Date().toISOString()
    });
  }
});

// Review routes for doctor dashboard
router.get("/reviews", isAuthenticated, doctorController.reviewsDashboard);
router.delete("/reviews/delete/:id", isAuthenticated, doctorController.deleteReview);

module.exports = router;
