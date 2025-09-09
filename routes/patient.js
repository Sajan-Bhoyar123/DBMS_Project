const express = require("express");
const router = express.Router();
const patientController = require("../controllers/patient");
const paymentController = require("../controllers/paymentController");
const { isAuthenticated, isAuthorized } = require("../middleware");
const { appointmentSchema } = require('../schema');
const Appointment = require("../models/appointment");
const Billing = require("../models/billing");
const Patient = require("../models/patient")
const AIService = require('../utils/aiService');

// GET routes
router.get("/", isAuthenticated, patientController.dashboard);
router.get("/dashboard", isAuthenticated, patientController.dashboard);
router.get("/upcomingappointments", isAuthenticated, patientController.upcomingAppointments);
router.get("/todaysappointments", isAuthenticated, patientController.todaysAppointments);
router.get("/pastappointments", isAuthenticated, patientController.pastAppointments);
router.get("/filterappointments", isAuthenticated, patientController.filterAppointments);
router.get("/bookappointment/:doctorId", isAuthenticated, patientController.bookAppointmentPage);
router.get("/book-appointment", isAuthenticated, patientController.bookAppointmentPage);
router.get("/healthrecords", isAuthenticated, patientController.healthRecords);
router.get("/prescriptions", isAuthenticated, patientController.prescriptions);
router.get("/doctors", isAuthenticated, patientController.doctors);
router.get("/billings", isAuthenticated, patientController.billings);

// Calendar route
router.get("/calendar", patientController.calendar);

// New cancellation and reschedule routes
router.post("/cancel-appointment/:id", isAuthenticated, patientController.cancelAppointment);
router.get("/get-appointment/:id", isAuthenticated, patientController.getAppointment);
router.post("/reschedule-appointment", isAuthenticated, patientController.rescheduleAppointment);
router.get("/appointment-options/:id", isAuthenticated, patientController.getAppointmentOptions);

// Grouped DELETE routes for canceling appointments (legacy)
["upcomingappointments", "todaysappointments", "pastappointments"].forEach(type => {
  router
    .route(`/${type}/cancel/:id`)
    .delete(
      isAuthenticated,
      isAuthorized(Appointment, "id", "patientId"),
      patientController.cancelAppointment
    );
});

// POST routes for deleting files
router
  .route("/prescriptions/delete/:id")
  .post(
    isAuthenticated,
    isAuthorized(Appointment, "id", "patientId"),
    patientController.deletePrescription
  );

router
  .route("/billings/delete/:id")
  .post(
    isAuthenticated,
    isAuthorized(Billing, "id", "patientId"),
    patientController.deleteBilling
  );

// POST route for booking appointment
router
  .route("/bookappointment")
  .post(isAuthenticated, patientController.bookAppointment);

// GET route for available slots
router.get("/available-slots/:doctorId/:date", isAuthenticated, patientController.getAvailableSlots);

// Payment routes - new payment-first flow
router.get("/payment-process", isAuthenticated, paymentController.paymentProcess);
router.post("/process-payment", isAuthenticated, paymentController.processPayment);

// Legacy payment checkout routes (keep for existing functionality)
router.get("/payment-checkout/:appointmentId", isAuthenticated, patientController.paymentCheckout);
router.post("/process-appointment-payment/:appointmentId", isAuthenticated, patientController.processAppointmentPayment);

router.get("/chat",async (req, res) => {
   const patientId = req.user._id;
  const patient = await Patient.findById(patientId);
  res.render("patient/chat",{patient});
});  

// POST route for chat messages
router.post("/chat", async (req, res) => {
  try {
    const { message } = req.body;
    const patientId = req.user._id;
    const patient = await Patient.findById(patientId);

    if (!message || message.trim() === '') {
      return res.status(400).json({ error: 'Message is required' });
    }

    // Generate AI response using the new AI service
    const aiResponse = await AIService.generateResponse(message, 'patient', patient.username);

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

// Review routes
router.post("/reviews/like/:doctorId", isAuthenticated, patientController.toggleLike);
router.post("/reviews/comment/:doctorId", isAuthenticated, patientController.addComment);
router.get("/reviews/:doctorId", patientController.getReviews);

module.exports = router;
