const fs = require("fs");
const path = require("path");

const Doctor = require("../models/doctor");
const Patient = require("../models/patient");
const Appointment = require("../models/appointment");
const HealthRecord = require("../models/healthrecord");
const Billing = require("../models/billing");
const Review = require("../models/review");
const { isSlotAvailable } = require("../utils/availabilityUtils");
const { generateAppointmentSlots } = require("../utils/availabilityUtils");
const { validateAppointmentDate, validateAppointmentTime, validateAppointmentTimeWithBuffer } = require("../utils/availabilityUtils");
const { appointmentSchema } = require('../schema');
const ExpressError = require("../utils/ExpressError");
const notificationService = require("../utils/notificationService");

/**
 * Render the patient's dashboard.
 */
module.exports.dashboard = async (req, res, next) => {
  try {
    const patient = await Patient.findById(req.user._id);
    if (!patient) {
      req.flash("danger", "Patient not found.");
      return res.redirect("/auth/login");
    }
    res.render("patient/dashboard", { patient });
  } catch (err) {
    console.error("Error fetching patient data:", err);
    req.flash("danger", "Internal Server Error.");
    res.redirect("/auth/login");
  }
};

/**
 * Render upcoming appointments.
 */
module.exports.upcomingAppointments = async (req, res, next) => {
  try {
    const patientId = req.user._id;
    const tomorrow = new Date();
    tomorrow.setHours(0, 0, 0, 0); // Start of next day

    const appointments = await Appointment.find({
      patientId,
      date: { $gte: tomorrow }
    })
      .populate("patientId")
      .populate("doctorId");
    
    // Add utility functions to handle auto-rejection
    const { autoRejectExpiredAppointments } = require("../utils/availabilityUtils");
    
    // Auto-reject expired appointments
    const updatedAppointments = await autoRejectExpiredAppointments(appointments);
    
    // If any appointments were auto-rejected, show a message
    if (updatedAppointments.length > 0) {
      req.flash("info", `${updatedAppointments.length} expired appointment(s) have been automatically rejected by the system.`);
    }
    
    // Fetch updated appointments after auto-rejection
    const updatedAppointmentsList = await Appointment.find({
      patientId,
      date: { $gte: tomorrow }
    })
      .populate("patientId")
      .populate("doctorId");
    
    const patient = await Patient.findById(patientId);
    res.render("patient/appointments/upcomingappointments", { 
      appointments: updatedAppointmentsList, 
      patient 
    });
  } catch (err) {
    console.error("Error fetching upcoming appointments:", err);
    req.flash("error", "Internal Server Error.");
    res.redirect("/patient/dashboard");
  }
};

/**
 * Render today's appointments.
 */
module.exports.todaysAppointments = async (req, res, next) => {
  try {
    const patientId = req.user._id;
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date();
    endOfDay.setHours(23, 59, 59, 999);

    const appointments = await Appointment.find({
      patientId,
      date: { $gte: startOfDay, $lte: endOfDay }
    })
      .populate("patientId")
      .populate("doctorId");
    const patient = await Patient.findById(patientId);
    res.render("patient/appointments/todaysappointments", { appointments,patient });
  } catch (err) {
    console.error("Error fetching today's appointments:", err);
    req.flash("error", "Internal Server Error.");
    res.redirect("/patient/dashboard");
  }
};

/**
 * Render past appointments.
 */
module.exports.pastAppointments = async (req, res, next) => {
  try {
    const patientId = req.user._id;
    const today = new Date();
    today.setHours(0, 0, 0, 0); // Start of today

    const appointments = await Appointment.find({
      patientId,
      date: { $lt: today }
    })
      .populate("patientId")
      .populate("doctorId");
    
    // Add utility functions to handle auto-rejection
    const { autoRejectExpiredAppointments } = require("../utils/availabilityUtils");
    
    // Auto-reject expired appointments
    const updatedAppointments = await autoRejectExpiredAppointments(appointments);
    
    // If any appointments were auto-rejected, show a message
    if (updatedAppointments.length > 0) {
      req.flash("info", `${updatedAppointments.length} expired appointment(s) have been automatically rejected by the system.`);
    }
    
    // Fetch updated appointments after auto-rejection
    const updatedAppointmentsList = await Appointment.find({
      patientId,
      date: { $lt: today }
    })
      .populate("patientId")
      .populate("doctorId");
    
    const patient = await Patient.findById(patientId);
    res.render("patient/appointments/pastappointments", { 
      appointments: updatedAppointmentsList, 
      patient 
    });
  } catch (err) {
    console.error("Error fetching past appointments:", err);
    req.flash("error", "Internal Server Error.");
    res.redirect("/patient/dashboard");
  }
};

// Get appointment data for reschedule
module.exports.getAppointment = async (req, res) => {
    try {
        const appointmentId = req.params.id;
        const appointment = await Appointment.findById(appointmentId)
            .populate('patientId', 'username email phone gender')
            .populate('doctorId', 'username');
        
        if (!appointment) {
            return res.status(404).json({ success: false, message: 'Appointment not found' });
        }
        
        // Check if appointment belongs to current patient
        if (appointment.patientId._id.toString() !== req.user._id.toString()) {
            return res.status(403).json({ success: false, message: 'Unauthorized' });
        }
        
        res.json({
            success: true,
            appointment: {
                patientName: appointment.patientId.username,
                patientGender: appointment.patientId.gender,
                patientPhone: appointment.patientId.phone,
                reason: appointment.reason,
                doctorName: appointment.doctorId.username
            }
        });
    } catch (error) {
        console.error('Error fetching appointment:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
};

// Reschedule appointment
module.exports.rescheduleAppointment = async (req, res) => {
    try {
        const { rescheduleId, patient } = req.body;
        const { appointmentDate, timeSlot, mobile } = patient;
        
        // Find the existing appointment
        const existingAppointment = await Appointment.findById(rescheduleId)
            .populate('doctorId patientId');
        
        if (!existingAppointment) {
            req.flash('error', 'Appointment not found');
            return res.redirect('/patient/upcoming-appointments');
        }
        
        // Check if appointment belongs to current patient
        if (existingAppointment.patientId._id.toString() !== req.user._id.toString()) {
            req.flash('error', 'Unauthorized to reschedule this appointment');
            return res.redirect('/patient/upcoming-appointments');
        }
        
        // Debug reschedule data
        console.log('Full request body:', req.body);
        console.log('Reschedule data received:', { 
            appointmentDate, 
            timeSlot, 
            mobile,
            fullPatientData: patient 
        });
        
        // Extract data properly from nested patient object
        const newDate = patient?.appointmentDate || appointmentDate;
        const newTimeSlot = patient?.timeSlot || timeSlot;
        const newMobile = patient?.mobile || mobile;
        
        console.log('Extracted reschedule data:', { newDate, newTimeSlot, newMobile });
        
        // Basic validation only
        if (!newDate || !newTimeSlot) {
            console.log('Validation failed - missing date or time slot');
            req.flash('error', 'Please select appointment date and time slot');
            return res.redirect(`/patient/book-appointment?reschedule=${rescheduleId}`);
        }
        
        // Check slot availability for reschedule (exclude current appointment)
        const existingAppointmentsForSlot = await Appointment.find({
            doctorId: existingAppointment.doctorId._id,
            date: new Date(newDate),
            timeSlot: newTimeSlot,
            status: { $in: ['pending', 'confirmed'] },
            _id: { $ne: rescheduleId } // Exclude current appointment being rescheduled
        });
        
        console.log('Slot availability check:', {
            doctorId: existingAppointment.doctorId._id,
            newDate,
            newTimeSlot,
            existingAppointments: existingAppointmentsForSlot.length,
            rescheduleId
        });
        
        if (existingAppointmentsForSlot.length > 0) {
            req.flash('error', 'Selected time slot is not available');
            return res.redirect(`/patient/book-appointment?reschedule=${rescheduleId}`);
        }
        
        // Store original date/time BEFORE updating the appointment
        const originalDate = new Date(existingAppointment.date).toLocaleDateString('en-IN', {
            day: 'numeric',
            month: 'numeric',
            year: 'numeric'
        });
        const originalTimeSlot = existingAppointment.timeSlot;
        
        // Update appointment with new date, time, mobile number (keep status as confirmed)
        existingAppointment.date = new Date(newDate);
        existingAppointment.timeSlot = newTimeSlot;
        existingAppointment.isRescheduled = true; // Track that appointment was rescheduled
        existingAppointment.statusUpdatedAt = new Date();
        existingAppointment.notes = `${existingAppointment.notes || ''}\nRescheduled by patient on ${new Date().toLocaleDateString()}`.trim();
        
        // Update patient's mobile number only if provided and not empty
        if (newMobile && newMobile.trim() && newMobile.trim().length > 0) {
            const Patient = require('../models/patient');
            await Patient.findByIdAndUpdate(existingAppointment.patientId, { 
                phone: newMobile.trim() 
            });
            console.log('Patient mobile number updated to:', newMobile.trim());
        } else {
            console.log('Mobile number not provided or empty - skipping mobile update');
        }
        
        await existingAppointment.save();
        
        // Send reschedule confirmation emails
        const notificationService = require('../utils/notificationService');
        const currentDateTime = new Date();
        
        // Patient and doctor data already populated from initial query
        
        const emailData = {
            patientName: existingAppointment.patientId.username,
            doctorName: existingAppointment.doctorId.username,
            originalDate: originalDate,
            originalTimeSlot: originalTimeSlot,
            newDate: new Date(newDate).toLocaleDateString('en-IN', {
                day: 'numeric',
                month: 'numeric',
                year: 'numeric'
            }),
            newTimeSlot: newTimeSlot,
            rescheduledDate: currentDateTime.toLocaleDateString('en-IN', {
                day: 'numeric',
                month: 'numeric',
                year: 'numeric'
            }),
            rescheduledTime: currentDateTime.toLocaleTimeString('en-IN', {
                hour: '2-digit',
                minute: '2-digit',
                hour12: true
            })
        };
        
        // Send email to patient
        try {
            await notificationService.sendEmail(
                existingAppointment.patientId.email,
                'appointment_rescheduled',
                { ...emailData, recipientName: existingAppointment.patientId.username }
            );
            console.log('Reschedule email sent to patient:', existingAppointment.patientId.email);
        } catch (error) {
            console.error('Error sending reschedule email to patient:', error);
        }
        
        // Send email to doctor
        try {
            await notificationService.sendEmail(
                existingAppointment.doctorId.email,
                'appointment_rescheduled',
                { ...emailData, recipientName: `Dr. ${existingAppointment.doctorId.username}` }
            );
            console.log('Reschedule email sent to doctor:', existingAppointment.doctorId.email);
        } catch (error) {
            console.error('Error sending reschedule email to doctor:', error);
        }
        
        req.flash('success', 'Successfully Rescheduled Appointment');
        res.redirect('/patient/dashboard');
        
    } catch (error) {
        console.error('Error rescheduling appointment:', error);
        req.flash('error', 'Failed to reschedule appointment');
        res.redirect('/patient/upcoming-appointments');
    }
};

/**
 * Cancel an appointment with refund processing.
 * Implements comprehensive cancellation rules with Razorpay refunds.
 */
module.exports.cancelAppointment = async (req, res) => {
  try {
    const { id } = req.params;
    const { cancellationReason } = req.body;
    
    const refundService = require("../utils/refundService");
    const cancellationResult = await refundService.cancelAppointmentWithRefund(
      id, 
      'patient', 
      cancellationReason || 'Patient requested cancellation'
    );
    
    if (!cancellationResult.success) {
      // Check if it's an AJAX request
      if (req.headers['content-type'] === 'application/json' || req.xhr) {
        return res.json({ success: false, message: cancellationResult.message });
      }
      req.flash("error", cancellationResult.message);
      const referer = req.get("referer") || "/patient/dashboard";
      return res.redirect(referer);
    }
    
    // Calculate days before appointment for messaging
    const appointment = cancellationResult.appointment;
    const appointmentDate = new Date(appointment.date);
    const now = new Date();
    const timeDifference = appointmentDate - now;
    const daysUntilAppointment = Math.ceil(timeDifference / (1000 * 60 * 60 * 24));
    
    // Build success message with refund details
    let successMessage = "Appointment cancelled successfully!";
    
    if (cancellationResult.refundCalculation.refundAmount > 0) {
      successMessage += ` Refund of ₹${cancellationResult.refundCalculation.refundAmount} has been processed.`;
      if (cancellationResult.refundCalculation.deductionAmount > 0) {
        successMessage += ` Cancellation fee: ₹${cancellationResult.refundCalculation.deductionAmount}.`;
      }
    } else if (cancellationResult.refundCalculation.deductionAmount > 0) {
      successMessage += ` No refund applicable due to cancellation policy.`;
    }
    
    // Check if it's an AJAX request
    if (req.headers['content-type'] === 'application/json' || req.xhr) {
      return res.json({ 
        success: true, 
        message: successMessage,
        appointment: cancellationResult.appointment,
        refundCalculation: cancellationResult.refundCalculation,
        daysUntilAppointment: daysUntilAppointment
      });
    }
    
    req.flash("success", successMessage);
    const referer = req.get("referer") || "/patient/dashboard";
    res.redirect(referer);
    
  } catch (error) {
    console.error("Error canceling appointment:", error);
    
    // Check if it's an AJAX request
    if (req.headers['content-type'] === 'application/json' || req.xhr) {
      return res.json({ success: false, message: "Internal Server Error." });
    }
    
    req.flash("error", "Internal Server Error.");
    const referer = req.get("referer") || "/patient/dashboard";
    res.redirect(referer);
  }
};

/**
 * Reschedule an appointment to a new date and time.
 */

/**
 * Get cancellation and reschedule options for an appointment.
 */
module.exports.getAppointmentOptions = async (req, res, next) => {
  try {
    const { id } = req.params;
    const appointment = await Appointment.findById(id).populate('doctorId patientId');
    
    if (!appointment) {
      return res.status(404).json({ success: false, message: 'Appointment not found' });
    }

    // Check if user owns this appointment
    if (appointment.patientId._id.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Unauthorized' });
    }

    // Check if appointment is in the past
    const appointmentDateTime = new Date(appointment.date);
    appointmentDateTime.setHours(parseInt(appointment.timeSlot.split(':')[0]), parseInt(appointment.timeSlot.split(':')[1]));
    const now = new Date();
    
    if (appointmentDateTime < now) {
      return res.json({
        success: true,
        options: {
          canCancel: false,
          canReschedule: false,
          reason: 'Past appointments cannot be modified'
        }
      });
    }

    // Check if appointment is already cancelled or completed
    if (['cancelled_by_patient', 'cancelled_by_doctor', 'completed'].includes(appointment.status)) {
      return res.json({
        success: true,
        options: {
          canCancel: false,
          canReschedule: false,
          reason: 'Appointment is already cancelled or completed'
        }
      });
    }

    // Calculate hours remaining until appointment
    const hoursUntilAppointment = (appointmentDateTime - now) / (1000 * 60 * 60);
    
    // Check if less than 24 hours remaining
    if (hoursUntilAppointment < 24) {
      return res.json({
        success: true,
        options: {
          canCancel: false,
          canReschedule: false,
          reason: 'Cannot cancel or reschedule within 24 hours of appointment'
        }
      });
    }

    // Payment-based logic with 24-hour restriction
    const paymentType = appointment.paymentType;
    const paidAmount = appointment.paidAmount || 0;
    const consultationFee = appointment.doctorId.consultantFees;
    
    let canCancel = false;
    let canReschedule = false;
    let refundInfo = null;
    let reason = null;

    if (paymentType === 'advance' || (paidAmount > 0 && paidAmount < consultationFee)) {
      // 60% payment - only reschedule allowed (before 24 hours)
      canCancel = false;
      canReschedule = hoursUntilAppointment >= 24;
      
      if (hoursUntilAppointment < 24) {
        reason = 'Cannot reschedule within 24 hours of appointment';
      } else {
        // Check reschedule count limit
        const rescheduleCount = appointment.rescheduleCount || 0;
        if (rescheduleCount >= 3) {
          canReschedule = false;
          reason = 'Maximum reschedule limit (3) reached';
        }
      }
    } else if (paymentType === 'full' || paidAmount >= consultationFee) {
      // 100% payment - only cancel allowed (before 24 hours)
      canCancel = hoursUntilAppointment >= 24;
      canReschedule = false;
      
      if (hoursUntilAppointment < 24) {
        reason = 'Cannot cancel within 24 hours of appointment';
      } else {
        // Calculate refund information
        const refundService = require('../utils/refundService');
        const refundCalculation = await refundService.calculateRefund(appointment, 'patient');
        refundInfo = refundCalculation;
      }
    } else {
      // No payment or invalid payment
      canCancel = false;
      canReschedule = false;
      reason = 'No valid payment found for this appointment';
    }

    return res.json({
      success: true,
      options: {
        canCancel,
        canReschedule,
        refundInfo,
        rescheduleInfo: canReschedule ? { 
          maxReschedules: 3, 
          currentCount: appointment.rescheduleCount || 0 
        } : null,
        reason,
        doctorId: appointment.doctorId._id,
        paymentType: appointment.paymentType,
        paidAmount: appointment.paidAmount,
        hoursRemaining: Math.floor(hoursUntilAppointment)
      }
    });

  } catch (error) {
    console.error('Error getting appointment options:', error);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};

/**
 * Filter appointments based on query parameters.
 */
module.exports.filterAppointments = async (req, res, next) => {
  try {
    let patientId = req.user._id;
    const patient = await Patient.findById(patientId);
    const { search, date, status, timeSlot } = req.query;
    
    // Base filter with patient ID
    let filter = { patientId };

    // Add specific filters
    if (date) filter.date = date;
    if (status) filter.status = status;
    if (timeSlot) filter.timeSlot = timeSlot;

    // Determine which page we're filtering for based on referer
    const referer = req.get("referer");
    let appointments;

    if (referer && referer.includes("/pastappointments")) {
      // Filter past appointments (before today)
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      filter.date = { ...filter.date, $lt: today };
      
      appointments = await Appointment.find(filter).populate("doctorId");
      
      // Apply search filter if provided
      if (search) {
        appointments = appointments.filter((appointment) =>
          appointment.doctorId.username.toLowerCase().includes(search.toLowerCase()) ||
          appointment.reason.toLowerCase().includes(search.toLowerCase()) ||
          appointment.disease.toLowerCase().includes(search.toLowerCase())
        );
      }
      
      return res.render("patient/appointments/pastappointments", { appointments, patient });
      
    } else if (referer && referer.includes("/upcomingappointments")) {
      // Filter upcoming appointments (from tomorrow onwards)
      const tomorrow = new Date();
      tomorrow.setHours(0, 0, 0, 0); // Start of today
      filter.date = { ...filter.date, $gte: tomorrow };
      
      appointments = await Appointment.find(filter).populate("doctorId");
      
      // Apply search filter if provided
      if (search) {
        appointments = appointments.filter((appointment) =>
          appointment.doctorId.username.toLowerCase().includes(search.toLowerCase()) ||
          appointment.reason.toLowerCase().includes(search.toLowerCase()) ||
          appointment.disease.toLowerCase().includes(search.toLowerCase())
        );
      }
      
      return res.render("patient/appointments/upcomingappointments", { appointments, patient });
      
    } else {
      // Filter today's appointments
      const startOfDay = new Date();
      startOfDay.setHours(0, 0, 0, 0);
      const endOfDay = new Date();
      endOfDay.setHours(23, 59, 59, 999);
      
      filter.date = { 
        ...filter.date, 
        $gte: startOfDay, 
        $lte: endOfDay 
      };
      
      appointments = await Appointment.find(filter).populate("doctorId");
      
      // Apply search filter if provided
      if (search) {
        appointments = appointments.filter((appointment) =>
          appointment.doctorId.username.toLowerCase().includes(search.toLowerCase()) ||
          appointment.reason.toLowerCase().includes(search.toLowerCase()) ||
          appointment.disease.toLowerCase().includes(search.toLowerCase())
        );
      }
      
      return res.render("patient/appointments/todaysappointments", { appointments, patient });
    }
  } catch (error) {
    console.error("Error filtering appointments:", error);
    req.flash("error", "Something went wrong while filtering appointments.");
    res.redirect(req.get("referer") || "/patient/dashboard");
  }
};

/**
 * Render appointment booking page.
 */
module.exports.bookAppointmentPage = async (req, res, next) => {
  try {
    const patientId = req.user._id;
    const patient = await Patient.findById(patientId);
    let {doctorId} = req.params;
    
    // Check if this is a reschedule request
    const rescheduleId = req.query.reschedule;
    let doctor;
    
    if (rescheduleId) {
      // For reschedule, get doctor from existing appointment
      const appointment = await Appointment.findById(rescheduleId).populate('doctorId');
      if (!appointment) {
        req.flash("error", "Appointment not found for reschedule.");
        return res.redirect("/patient/upcoming-appointments");
      }
      doctor = appointment.doctorId;
    } else {
      // For new booking, get doctor from params
      doctor = await Doctor.findById(doctorId);
      if (!doctor) {
        req.flash("error", "Doctor not found.");
        return res.redirect("/patient/doctors");
      }
    }
    
    // Add date validation functions to the view context
    const { getMinBookingDate, getMaxBookingDate } = require("../utils/availabilityUtils");
    
    res.render("patient/appointments/bookappointment", { 
      doctor, 
      patient, 
      minBookingDate: getMinBookingDate(),
      maxBookingDate: getMaxBookingDate()
    });
  } catch (err) {
    console.error("Error rendering appointment booking page:", err);
    req.flash("error", "Internal Server Error.");
    res.redirect("/patient/dashboard");
  }
};

/**
 * Render health records for the patient.
 */
module.exports.healthRecords = async (req, res, next) => {
  try {
    const patientId = req.user._id;
    const patient = await Patient.findById(patientId);
    const records = await HealthRecord.find({ patientId }).populate("doctorId");
    res.render("patient/healthrecords", { records,patient });
  } catch (err) {
    console.error("Error fetching health records:", err);
    req.flash("error", "Internal Server Error.");
    res.redirect("/patient/dashboard");
  }
};

/**
 * Render prescriptions for the patient.
 */
module.exports.prescriptions = async (req, res, next) => {
  try {
    const patientId = req.user._id;
    // Only show appointments that have been completed and have attachments (prescriptions)
    const appointments = await Appointment.find({ 
      patientId,
      status: 'completed',
      attachments: { $exists: true, $ne: [] }
    }).populate("doctorId");
     const patient = await Patient.findById(patientId);
    res.render("patient/prescriptions", { appointments,patient });
  } catch (err) {
    console.error("Error fetching prescriptions:", err);
    req.flash("error", "Internal Server Error.");
    res.redirect("/patient/dashboard");
  }
};

/**
 * Remove a prescription (file) from an appointment's attachments.
 */
module.exports.deletePrescription = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { file } = req.query;

    if (!file) {
      req.flash("error", "Invalid file path.");
      return res.redirect("back");
    }

    const appointment = await Appointment.findById(id);
    if (!appointment) {
      req.flash("error", "Appointment not found.");
      return res.redirect("back");
    }
    appointment.attachments = appointment.attachments.filter((attachment) => attachment !== file);
    await appointment.save();

    req.flash("success", "Prescription deleted successfully.");
    res.redirect("back");
  } catch (error) {
    console.error("Error deleting prescription:", error);
    req.flash("error", "Something went wrong.");
    res.redirect("back");
  }
};

/**
 * Render billing records for the patient.
 */
module.exports.billings = async (req, res, next) => {
  try {
    const patientId = req.user._id;
    // Get all billing records for completed appointments
    const bills = await Billing.find({ patientId }).populate("doctorId");
    const patient = await Patient.findById(patientId);
    res.render("patient/billings", { bills,patient,razorpayKeyId: process.env.RZP_KEY_ID });
  } catch (err) {
    console.error("Error fetching billings:", err);
    req.flash("error", "Internal Server Error.");
    res.redirect("/patient/dashboard");
  }
};

/**
 * Render payment checkout page for appointment booking.
 */
module.exports.paymentCheckout = async (req, res, next) => {
  try {
    const appointmentId = req.params.appointmentId;
    const appointment = await Appointment.findById(appointmentId).populate('doctorId patientId');
    
    if (!appointment) {
      req.flash("error", "Appointment not found.");
      return res.redirect("/patient/dashboard");
    }

    // Get payment details from session
    const pendingPayment = req.session.pendingPayment;
    if (!pendingPayment || pendingPayment.appointmentId !== appointmentId) {
      req.flash("error", "Payment session expired. Please book again.");
      return res.redirect("/patient/dashboard");
    }

    // Get patient details
    const patient = await Patient.findById(req.user._id);
    if (!patient) {
      req.flash("error", "Patient not found.");
      return res.redirect("/patient/dashboard");
    }

    res.render("patient/payment-checkout", { 
      appointment,
      doctor: appointment.doctorId,
      patient: patient,
      paymentType: pendingPayment.paymentType,
      consultationFee: pendingPayment.consultationFee,
      razorpayKeyId: process.env.RZP_KEY_ID
    });
  } catch (err) {
    console.error("Error loading payment checkout:", err);
    req.flash("error", "Internal Server Error.");
    res.redirect("/patient/dashboard");
  }
};

/**
 * Process appointment payment after booking.
 */
module.exports.processAppointmentPayment = async (req, res, next) => {
  try {
    const appointmentId = req.params.appointmentId;
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature, paymentType, amount, consultationFee } = req.body;

    // Verify payment signature
    const crypto = require('crypto');
    const hmac = crypto.createHmac('sha256', process.env.RZP_KEY_SECRET);
    hmac.update(`${razorpay_order_id}|${razorpay_payment_id}`);
    const expectedSignature = hmac.digest('hex');

    if (expectedSignature !== razorpay_signature) {
      return res.status(400).json({ success: false, error: 'Invalid payment signature' });
    }

    const appointment = await Appointment.findById(appointmentId);
    if (!appointment) {
      return res.status(404).json({ success: false, error: 'Appointment not found' });
    }

    // Create billing record
    const invoiceNo = `INV-${Math.floor(Math.random() * 9000) + 1000}`;
    const billing = new Billing({
      patientId: appointment.patientId._id,
      doctorId: appointment.doctorId._id,
      appointmentId: appointment._id,
      invoiceNo,
      date: new Date(),
      appointmentDate: appointment.date,
      timeSlot: appointment.timeSlot,
      amount: consultationFee,
      advancePercentage: paymentType === 'advance' ? 30 : 100,
      reason: appointment.reason,
      status: "pending",
      paymentMethod: "UPI"
    });

    // Process payment
    billing.addPayment({
      amount: amount,
      paymentType: paymentType,
      transactionId: razorpay_payment_id,
      paymentMethod: 'UPI'
    });

    await billing.save();

    // Send notifications
    try {
      await notificationService.sendAppointmentBookingNotifications(
        appointmentId,
        appointment.patientId._id,
        appointment.doctorId._id
      );

      await notificationService.sendPaymentConfirmationNotifications(
        billing._id,
        appointment.patientId._id,
        appointment.doctorId._id,
        {
          transactionId: razorpay_payment_id,
          amount: amount,
          totalAmount: consultationFee,
          paymentType: paymentType,
          remainingAmount: billing.remainingAmount,
          date: new Date(),
          doctorName: appointment.doctorId.username,
          patientName: appointment.patientId.username,
          appointmentDate: appointment.date,
          timeSlot: appointment.timeSlot,
          invoiceNo: billing.invoiceNo,
          reason: appointment.reason,
          status: billing.status
        }
      );
    } catch (notificationError) {
      console.error('Error sending notifications:', notificationError);
    }

    // Clear session
    delete req.session.pendingPayment;

    // Set success flash message for dashboard
    req.flash("success", `🎉 Payment Successful! Your appointment with Dr. ${appointment.doctorId.username} has been confirmed for ${new Date(appointment.date).toLocaleDateString()} at ${appointment.timeSlot}. ${paymentType === 'advance' ? 'You can pay the remaining amount after consultation.' : 'Full payment completed.'}`);

    res.json({ success: true });
  } catch (error) {
    console.error("Error processing appointment payment:", error);
    res.status(500).json({ success: false, error: 'Payment processing failed' });
  }
};

/**
 * Delete a billing file from the attachments.
 */
module.exports.deleteBilling = async (req, res, next) => {
  try {
    const billingId = req.params.id;
    const filePath = req.query.file;

    if (!filePath) {
      req.flash("error", "Invalid file path.");
      return res.redirect("back");
    }

    const billing = await Billing.findById(billingId);
    if (!billing) {
      req.flash("error", "Billing record not found.");
      return res.redirect("back");
    }

    billing.attachments = billing.attachments.filter(file => file !== filePath);
    await billing.save();

    req.flash("success", "Billing deleted successfully.");
    res.redirect("back");
  } catch (error) {
    console.error("Error deleting billing:", error);
    req.flash("error", "Something went wrong.");
    res.redirect("back");
  }
};

/**
 * Render the patient's list of doctors.
 */
module.exports.doctors = async (req, res, next) => {
  try {
    const patientId = req.user._id;
    const patient = await Patient.findById(patientId).populate("doctors");
    if (!patient) {
      req.flash("error", "Patient not found.");
      return res.redirect("/patient/dashboard");
    }
    res.render("patient/doctors", { doctors: patient.doctors,patient });
  } catch (error) {
    console.error("Error fetching doctors:", error);
    req.flash("error", "Internal Server Error.");
    res.redirect("/patient/dashboard");
  }
};

/**
 * Process booking of a new appointment.
 */
module.exports.bookAppointment = async (req, res, next) => {
  try {
    // User must be authenticated; otherwise, this route should not be reached.
    if (!req.user) {
      return res.status(401).json({ message: "Unauthorized: Please log in." });
    }

    const { error, value } = appointmentSchema.validate(req.body);
    if (error) {
      const messages = error.details.map(err => err.message);
      req.flash("error", messages.join(", "));
      const doctorIdFromReq = req.body?.patient?.doctorId;
      return res.redirect(doctorIdFromReq ? `/patient/bookappointment/${doctorIdFromReq}` : "/patient/dashboard");
    }

    const patientId = req.user._id;
    const { doctorId, appointmentDate, timeSlot, reason, paymentOption } = value.patient;

    // Validate payment option - only allow advance (60%) or full payment
    if (!paymentOption || (paymentOption !== 'advance' && paymentOption !== 'full')) {
      req.flash("error", "Payment is required to book an appointment. Please select either 60% advance or full payment.");
      return res.redirect(`/patient/bookappointment/${doctorId}`);
    }

    // Get doctor details to check availability
    const doctor = await Doctor.findById(doctorId);
    if (!doctor) {
      req.flash("error", "Doctor not found.");
      return res.redirect(`/patient/bookappointment/${doctorId}`);
    }

    // Check if the requested time slot is available
    // Parse date string properly to avoid timezone issues
    let appointmentDateObj;
    if (typeof appointmentDate === 'string') {
        const dateParts = appointmentDate.split('-');
        if (dateParts.length === 3) {
            appointmentDateObj = new Date(parseInt(dateParts[0]), parseInt(dateParts[1]) - 1, parseInt(dateParts[2]));
        } else {
            appointmentDateObj = new Date(appointmentDate);
        }
    } else {
        appointmentDateObj = new Date(appointmentDate);
    }
    
    // Debug logging
    console.log('Appointment booking debug:', {
        originalDate: appointmentDate,
        parsedDate: appointmentDateObj.toDateString(),
        currentTime: new Date().toLocaleString()
    });
    
    // Validate appointment date (today to 1 week in advance)
    const { validateAppointmentDate, validateAppointmentTime } = require("../utils/availabilityUtils");
    const dateValidation = validateAppointmentDate(appointmentDateObj);
    
    if (!dateValidation.isValid) {
      req.flash("error", dateValidation.message);
      return res.redirect(`/patient/bookappointment/${doctorId}`);
    }
    
    // Validate appointment time for same-day bookings
    //const timeValidation = validateAppointmentTime(appointmentDateObj, timeSlot);
    const timeValidation = validateAppointmentTimeWithBuffer(appointmentDateObj, timeSlot);
    
    if (!timeValidation.isValid) {
      req.flash("error", timeValidation.message);
      return res.redirect(`/patient/bookappointment/${doctorId}`);
    }
    if (!isSlotAvailable(doctor, appointmentDateObj, timeSlot)) {
      req.flash("error", "The selected time slot is not available. Please choose a different time.");
      return res.redirect(`/patient/bookappointment/${doctorId}`);
    }

    // ENHANCED SLOT VALIDATION: Check slot status and prevent booking of reserved/confirmed slots
    const existingAppointment = await Appointment.findOne({
      doctorId,
      date: appointmentDateObj,
      timeSlot
    });

    if (existingAppointment) {
      let errorMessage = "";
      switch (existingAppointment.status) {
        case 'pending':
          errorMessage = "This time slot is currently reserved by another patient and awaiting doctor confirmation. Please choose a different time.";
          break;
        case 'confirmed':
          errorMessage = "This time slot is already confirmed and booked. Please choose a different time.";
          break;
        case 'rejected':
        case 'cancelled':
        case 'completed':
          // These slots should be available, but double-check
          break;
        default:
          errorMessage = "This time slot is not available. Please choose a different time.";
      }
      
      if (errorMessage) {
        req.flash("error", errorMessage);
        return res.redirect(`/patient/bookappointment/${doctorId}`);
      }
    }

    // ENHANCED DOUBLE-BOOKING PREVENTION: Final check for concurrent bookings
    const concurrentCheck = await Appointment.findOne({
      doctorId,
      date: appointmentDateObj,
      timeSlot,
      status: { $in: ["pending", "confirmed"] }
    });

    if (concurrentCheck) {
      // Check if this is the same patient trying to book again
      if (concurrentCheck.patientId.toString() === patientId.toString()) {
        req.flash("error", "You already have a booking for this time slot. Please check your appointments.");
      } else {
        req.flash("error", "This time slot was just reserved by another patient. Please refresh and choose a different time.");
      }
      return res.redirect(`/patient/bookappointment/${doctorId}`);
    }

    // Calculate payment amounts for 60%/100% options
    const totalFee = doctor.consultantFees;
    const paymentAmount = paymentOption === 'advance' ? Math.round(totalFee * 0.6) : totalFee;
    
    // Store booking data in session for payment processing (don't create appointment yet)
    req.session.pendingBooking = {
      patientId,
      doctorId,
      date: appointmentDateObj,
      timeSlot,
      reason,
      paymentType: paymentOption,
      consultationFee: totalFee,
      paymentAmount: paymentAmount
    };
    
    // Redirect to payment without creating appointment
    return res.redirect(`/patient/payment-process`);
  } catch (error) {
    console.error("Error booking appointment:", error);
    req.flash("error", "Failed to book appointment. Please try again.");
    const fallbackDoctorId = req.body?.patient?.doctorId;
    res.redirect(fallbackDoctorId ? `/patient/bookappointment/${fallbackDoctorId}` : "/patient/dashboard");
  }
};

/**
 * Get available slots for a specific doctor and date
 */
module.exports.getAvailableSlots = async (req, res, next) => {
  try {
    const { doctorId, date } = req.params;
    const patientId = req.user._id;

    // Validate that the patient is trying to book for themselves
    if (patientId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ error: "Unauthorized access" });
    }

    const doctor = await Doctor.findById(doctorId);
    if (!doctor) {
      return res.status(404).json({ error: "Doctor not found" });
    }

    const appointmentDate = new Date(date);
    if (isNaN(appointmentDate.getTime())) {
      return res.status(400).json({ error: "Invalid date format" });
    }

    // ENHANCED SLOT VISIBILITY: Get ALL appointments to show slot status
    const allAppointments = await Appointment.find({
      doctorId,
      date: appointmentDate
    }).populate('patientId', 'username');

    // Generate all possible slots
    const allSlots = generateAppointmentSlots(doctor, appointmentDate);
    
    // Enhanced debug logging
    console.log('=== SLOT AVAILABILITY DEBUG ===');
    console.log('Doctor ID:', doctorId);
    console.log('Selected Date:', appointmentDate);
    console.log('All appointments found:', allAppointments.map(apt => ({
      id: apt._id,
      timeSlot: apt.timeSlot,
      status: apt.status,
      patientName: apt.patientId?.username || 'Unknown'
    })));
    console.log('Generated slots:', allSlots);
    console.log('================================');

    // Create slots with status indicators for frontend - ONLY show available and reserved slots
    const { validateAppointmentTime } = require("../utils/availabilityUtils");
    const slotsWithStatus = allSlots.map(slot => {
      const slotTime = `${slot.startTime}-${slot.endTime}`;
      
      // CRITICAL FIX: Find ALL appointments for this slot, not just the first one
      const allAppointmentsForSlot = allAppointments.filter(appointment => appointment.timeSlot === slotTime);
      
      let status = 'available';
      let disabled = false;
      let statusText = '';
      let shouldShow = true; // New flag to control visibility
      
      // Enhanced debugging for slot matching
      console.log(`Checking slot ${slotTime}:`, {
        allAppointmentsForSlot: allAppointmentsForSlot.map(apt => ({
          id: apt._id,
          timeSlot: apt.timeSlot,
          status: apt.status,
          patientName: apt.patientId?.username
        }))
      });
      
      if (allAppointmentsForSlot.length > 0) {
        // PRIORITY LOGIC: Check appointments in order of priority
        // 1. Confirmed appointments (highest priority - hide slot)
        // 2. Pending appointments (show as reserved or your_pending)
        // 3. Rejected/cancelled appointments (lowest priority - show as available)
        
        const confirmedAppointment = allAppointmentsForSlot.find(apt => apt.status === 'confirmed');
        const pendingAppointment = allAppointmentsForSlot.find(apt => apt.status === 'pending');
        
        if (confirmedAppointment) {
          // CONFIRMED appointment takes precedence - HIDE the slot
          console.log(`HIDING CONFIRMED SLOT: ${slotTime} - Patient: ${confirmedAppointment.patientId?.username}`);
          shouldShow = false;
          status = 'confirmed';
          disabled = true;
          statusText = ' ✅ Booked';
        } else if (pendingAppointment) {
          // PENDING appointment - show as reserved or your_pending
          if (pendingAppointment.patientId && pendingAppointment.patientId._id.toString() === patientId.toString()) {
            status = 'your_pending';
            disabled = false;
            statusText = ' ⏳ Your booking (Pending doctor approval)';
            shouldShow = true;
          } else {
            status = 'reserved';
            disabled = true;
            statusText = ' 🔒 Reserved by other patient (Not Confirmed)';
            shouldShow = true;
          }
        }
        // If only rejected/cancelled appointments exist, slot remains available (default values)
      }
      
      // Legacy single appointment handling (keeping for backward compatibility)
      const existingAppointment = allAppointmentsForSlot[0]; // For logging purposes
      
      
      // TIME BUFFER CHECK: Disable slots too close to current time for same-day bookings
      const timeValidation = validateAppointmentTimeWithBuffer(appointmentDate, slotTime);
      if (!timeValidation.isValid && shouldShow) {
        disabled = true;
        statusText = ' - Too soon (30 min buffer required)';
      }
      
      return {
        ...slot,
        status,
        disabled,
        statusText,
        slotTime,
        shouldShow
      };
    }).filter(slot => slot.shouldShow); // Only return slots that should be visible

    // Enhanced debugging for final results
    console.log('Final slots being returned:', slotsWithStatus.map(slot => ({
      slotTime: slot.slotTime,
      status: slot.status,
      disabled: slot.disabled,
      shouldShow: slot.shouldShow,
      statusText: slot.statusText
    })));

    // For backward compatibility, also provide availableSlots (only bookable ones)
    const availableSlots = slotsWithStatus.filter(slot => !slot.disabled);

    res.json({
      success: true,
      date: date,
      allSlotsWithStatus: slotsWithStatus,
      availableSlots: availableSlots,
      totalSlots: allSlots.length,
      bookedSlots: allAppointments.filter(apt => apt.status === 'pending' || apt.status === 'confirmed').length,
      confirmedSlots: allAppointments.filter(apt => apt.status === 'confirmed').length
    });

  } catch (error) {
    console.error("Error fetching available slots:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

/**
 * Render calendar for the patient.
 */
module.exports.calendar = async (req, res, next) => {
  try {
    const patientId = req.user._id;
    const patient = await Patient.findById(patientId);
    const appointments = await Appointment.find({ patientId }).populate("doctorId");
    res.render("patient/calendar", { appointments, patient });
  } catch (err) {
    console.error("Error fetching calendar:", err);
    req.flash("error", "Internal Server Error.");
    res.redirect("/patient/dashboard");
  }
};

/**
 * Toggle like for a doctor
 */
module.exports.toggleLike = async (req, res) => {
  try {
    const { doctorId } = req.params;
    const patientId = req.user._id;

    // Check if like already exists
    const existingLike = await Review.findOne({
      doctorId,
      patientId,
      type: 'like'
    });

    if (existingLike) {
      // Toggle like status
      existingLike.isLiked = !existingLike.isLiked;
      await existingLike.save();
      
      res.json({ 
        success: true, 
        liked: existingLike.isLiked,
        message: existingLike.isLiked ? 'Doctor liked!' : 'Like removed!'
      });
    } else {
      // Create new like
      const newLike = new Review({
        doctorId,
        patientId,
        type: 'like',
        isLiked: true
      });
      await newLike.save();
      
      res.json({ 
        success: true, 
        liked: true,
        message: 'Doctor liked!'
      });
    }
  } catch (error) {
    console.error('Error toggling like:', error);
    res.status(500).json({ success: false, message: 'Error processing like' });
  }
};

/**
 * Add comment and rating for a doctor
 */
module.exports.addComment = async (req, res) => {
  try {
    const { doctorId } = req.params;
    const patientId = req.user._id;
    const { comment, rating } = req.body;

    // Validate input
    if (!comment || !comment.trim()) {
      return res.status(400).json({ success: false, message: 'Comment is required' });
    }
    
    if (!rating || rating < 1 || rating > 5) {
      return res.status(400).json({ success: false, message: 'Rating must be between 1 and 5' });
    }

    // Create new comment
    const newComment = new Review({
      doctorId,
      patientId,
      type: 'comment',
      comment: comment.trim(),
      rating: parseInt(rating)
    });

    await newComment.save();
    
    res.json({ 
      success: true, 
      message: 'Comment added successfully!'
    });
  } catch (error) {
    console.error('Error adding comment:', error);
    res.status(500).json({ success: false, message: 'Error adding comment' });
  }
};

/**
 * Get reviews for a doctor
 */
module.exports.getReviews = async (req, res) => {
  try {
    const { doctorId } = req.params;
    const currentPatientId = req.user ? req.user._id : null;

    // Get comments with patient details
    const comments = await Review.find({
      doctorId,
      type: 'comment'
    })
    .populate('patientId', 'username')
    .sort({ createdAt: -1 });

    // Get total likes count
    const likesCount = await Review.countDocuments({
      doctorId,
      type: 'like',
      isLiked: true
    });

    // Check if current user has liked
    let userHasLiked = false;
    if (currentPatientId) {
      const userLike = await Review.findOne({
        doctorId,
        patientId: currentPatientId,
        type: 'like',
        isLiked: true
      });
      userHasLiked = !!userLike;
    }

    // Calculate average rating
    const ratings = comments.map(c => c.rating);
    const averageRating = ratings.length > 0 ? 
      (ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length).toFixed(1) : 0;

    res.json({
      success: true,
      comments: comments.map(comment => ({
        id: comment._id,
        patientName: comment.patientId.username,
        comment: comment.comment,
        rating: comment.rating,
        createdAt: comment.createdAt
      })),
      likesCount,
      userHasLiked,
      averageRating,
      totalReviews: comments.length
    });
  } catch (error) {
    console.error('Error fetching reviews:', error);
    res.status(500).json({ success: false, message: 'Error fetching reviews' });
  }
};
