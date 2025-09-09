const Appointment = require("../models/appointment");
const Doctor = require("../models/doctor");
const Patient = require("../models/patient");
const Billing = require("../models/billing");
const notificationService = require("../utils/notificationService");
const crypto = require('crypto');

/**
 * Render payment process page for appointment booking.
 */
module.exports.paymentProcess = async (req, res, next) => {
  try {
    // Get booking details from session
    const pendingBooking = req.session.pendingBooking;
    if (!pendingBooking) {
      req.flash("error", "Booking session expired. Please try booking again.");
      return res.redirect("/patient/dashboard");
    }

    // Get doctor details
    const doctor = await Doctor.findById(pendingBooking.doctorId);
    if (!doctor) {
      req.flash("error", "Doctor not found.");
      return res.redirect("/patient/dashboard");
    }

    // Get patient details
    const patient = await Patient.findById(req.user._id);
    if (!patient) {
      req.flash("error", "Patient not found.");
      return res.redirect("/patient/dashboard");
    }

    res.render("patient/payment-process", { 
      booking: pendingBooking,
      doctor: doctor,
      patient: patient,
      razorpayKeyId: process.env.RZP_KEY_ID
    });
  } catch (err) {
    console.error("Error loading payment process:", err);
    req.flash("error", "Internal Server Error.");
    res.redirect("/patient/dashboard");
  }
};

/**
 * Process payment and create appointment only after successful payment.
 */
module.exports.processPayment = async (req, res, next) => {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature, paymentType, amount, consultationFee } = req.body;

    console.log('=== PAYMENT VERIFICATION DEBUG ===');
    console.log('Request body:', { razorpay_order_id, razorpay_payment_id, razorpay_signature, paymentType, amount, consultationFee });
    console.log('RZP_KEY_SECRET exists:', !!process.env.RZP_KEY_SECRET);

    // Get booking details from session
    const pendingBooking = req.session.pendingBooking;
    console.log('Pending booking from session:', pendingBooking);
    
    if (!pendingBooking) {
      console.log('ERROR: No pending booking in session');
      return res.status(400).json({ success: false, error: 'Booking session expired. Please try booking again.' });
    }

    // Verify payment signature
    const hmac = crypto.createHmac('sha256', process.env.RZP_KEY_SECRET);
    hmac.update(`${razorpay_order_id}|${razorpay_payment_id}`);
    const expectedSignature = hmac.digest('hex');

    console.log('Signature verification:');
    console.log('Expected signature:', expectedSignature);
    console.log('Received signature:', razorpay_signature);
    console.log('Signatures match:', expectedSignature === razorpay_signature);

    if (expectedSignature !== razorpay_signature) {
      console.log('ERROR: Payment signature verification failed');
      return res.status(400).json({ success: false, error: 'Invalid payment signature' });
    }

    console.log('Payment signature verification successful');

    // Final slot availability check before creating appointment
    const existingAppointment = await Appointment.findOne({
      doctorId: pendingBooking.doctorId,
      date: pendingBooking.date,
      timeSlot: pendingBooking.timeSlot,
      status: { $in: ["pending", "confirmed"] }
    });

    console.log('Slot availability check:', existingAppointment ? 'SLOT TAKEN' : 'SLOT AVAILABLE');

    if (existingAppointment) {
      console.log('ERROR: Slot already taken by appointment:', existingAppointment._id);
      return res.status(400).json({ 
        success: false, 
        error: 'This time slot was just booked by another patient. Please choose a different time.' 
      });
    }

    // Calculate payment amounts
    const totalFee = consultationFee;
    const paidAmount = paymentType === 'advance' ? Math.round(totalFee * 0.6) : totalFee;
    const paymentStatus = paymentType === 'advance' ? 'partial' : 'paid';
    
    // Create appointment with auto-confirmation for 60%/100% payments
    console.log('Creating appointment with data:', {
      patientId: pendingBooking.patientId,
      doctorId: pendingBooking.doctorId,
      date: pendingBooking.date,
      timeSlot: pendingBooking.timeSlot,
      paidAmount: paidAmount,
      paymentStatus: paymentStatus,
      paymentType: paymentType
    });

    const newAppointment = new Appointment({
      patientId: pendingBooking.patientId,
      doctorId: pendingBooking.doctorId,
      date: pendingBooking.date,
      timeSlot: pendingBooking.timeSlot,
      status: "confirmed", // Auto-confirm for 60%/100% payments
      reason: pendingBooking.reason,
      notes: "",
      disease: "",
      summary: "",
      attachments: [],
      paidAmount: paidAmount,
      paymentStatus: paymentStatus,
      transactionId: razorpay_payment_id,
      paymentType: paymentType,
      statusUpdatedAt: new Date()
      // cancelledBy and other optional fields will use schema defaults
    });

    const savedAppointment = await newAppointment.save();
    console.log('Appointment created successfully:', savedAppointment._id);

    // Update both doctor and patient records with the new appointment
    await Doctor.findByIdAndUpdate(pendingBooking.doctorId, { $push: { appointments: savedAppointment._id } });
    await Patient.findByIdAndUpdate(pendingBooking.patientId, { $push: { appointments: savedAppointment._id } });

    // Create billing record
    const invoiceNo = `INV-${Math.floor(Math.random() * 9000) + 1000}`;
    const billing = new Billing({
      patientId: savedAppointment.patientId,
      doctorId: savedAppointment.doctorId,
      appointmentId: savedAppointment._id,
      invoiceNo,
      date: new Date(),
      appointmentDate: savedAppointment.date,
      timeSlot: savedAppointment.timeSlot,
      amount: consultationFee,
      advancePercentage: paymentType === 'advance' ? 60 : 100,
      reason: savedAppointment.reason,
      status: paymentType === 'full' ? "fully_paid" : "advance_paid",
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

    // Get populated appointment for notifications
    const populatedAppointment = await Appointment.findById(savedAppointment._id).populate('doctorId patientId');

    // Send notifications
    console.log('Sending notifications...');
    try {
      console.log('Sending appointment booking notifications...');
      await notificationService.sendAppointmentBookingNotifications(
        savedAppointment._id,
        savedAppointment.patientId,
        savedAppointment.doctorId
      );
      console.log('Appointment booking notifications sent successfully');

      console.log('Sending payment confirmation notifications...');
      await notificationService.sendPaymentConfirmationNotifications(
        billing._id,
        savedAppointment.patientId,
        savedAppointment.doctorId,
        {
          transactionId: razorpay_payment_id,
          amount: amount,
          totalAmount: consultationFee,
          paymentType: paymentType,
          remainingAmount: billing.remainingAmount,
          date: new Date(),
          doctorName: populatedAppointment.doctorId.username,
          patientName: populatedAppointment.patientId.username,
          appointmentDate: savedAppointment.date,
          timeSlot: savedAppointment.timeSlot,
          invoiceNo: billing.invoiceNo,
          reason: savedAppointment.reason,
          status: billing.status,
          paidAmount: paidAmount,
          totalFees: consultationFee
        }
      );
      console.log('Payment confirmation notifications sent successfully');
    } catch (notificationError) {
      console.error('Error sending notifications:', notificationError);
      // Don't fail the payment process if notifications fail
    }

    // Clear session
    console.log('Clearing session and setting success message...');
    delete req.session.pendingBooking;

    // Set success flash message for dashboard
    const remainingAmount = paymentType === 'advance' ? consultationFee - paidAmount : 0;
    req.flash("success", `🎉 Payment Successful! Your appointment with Dr. ${populatedAppointment.doctorId.username} has been AUTO-CONFIRMED for ${new Date(savedAppointment.date).toLocaleDateString()} at ${savedAppointment.timeSlot}. ${paymentType === 'advance' ? `Paid: ₹${paidAmount}, Remaining: ₹${remainingAmount} (to be paid after consultation)` : 'Full payment completed - No doctor approval needed!'}`);

    console.log('=== PAYMENT PROCESSING COMPLETED SUCCESSFULLY ===');
    res.json({ success: true });
  } catch (error) {
    console.error("=== PAYMENT PROCESSING ERROR ===");
    console.error("Error processing payment:", error);
    console.error("Stack trace:", error.stack);
    res.status(500).json({ success: false, error: 'Payment processing failed: ' + error.message });
  }
};
