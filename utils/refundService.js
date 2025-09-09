const Razorpay = require('razorpay');
const Appointment = require('../models/appointment');
const Billing = require('../models/billing');
const notificationService = require('./notificationService');

// Initialize Razorpay instance
const razorpay = new Razorpay({
    key_id: process.env.RZP_KEY_ID,
    key_secret: process.env.RZP_KEY_SECRET
});

/**
 * Calculate refund amount based on cancellation rules
 * @param {Object} appointment - Appointment object
 * @param {string} cancelledBy - 'patient' or 'doctor'
 * @returns {Object} - { refundAmount, deductionAmount, refundPercentage, canCancel, message }
 */
function calculateRefundAmount(appointment, cancelledBy) {
    const now = new Date();
    const appointmentDateTime = new Date(appointment.date);
    
    // Add time slot to appointment date for accurate calculation
    if (appointment.timeSlot) {
        const [startTime] = appointment.timeSlot.split('-');
        const [hours, minutes] = startTime.split(':');
        appointmentDateTime.setHours(parseInt(hours), parseInt(minutes), 0, 0);
    }
    
    const timeDifference = appointmentDateTime - now;
    const hoursUntilAppointment = timeDifference / (1000 * 60 * 60);
    const daysUntilAppointment = Math.ceil(hoursUntilAppointment / 24);
    
    const paidAmount = appointment.paidAmount || 0;
    
    // If doctor cancels, always full refund
    if (cancelledBy === 'doctor') {
        return {
            refundAmount: paidAmount,
            deductionAmount: 0,
            refundPercentage: 100,
            canCancel: true,
            message: 'Doctor cancellation - Full refund applicable'
        };
    }
    
    // Patient cancellation rules
    if (cancelledBy === 'patient') {
        // Check if appointment is in the past
        if (timeDifference <= 0) {
            return {
                refundAmount: 0,
                deductionAmount: paidAmount,
                refundPercentage: 0,
                canCancel: false,
                message: 'Cannot cancel past appointments'
            };
        }
        
        // 60% payment rules
        if (appointment.paymentType === 'advance') {
            // Cannot cancel, only reschedule up to 24 hours before
            if (hoursUntilAppointment < 24) {
                return {
                    refundAmount: 0,
                    deductionAmount: 0,
                    refundPercentage: 0,
                    canCancel: false,
                    canReschedule: false,
                    message: 'Cannot cancel or reschedule within 24 hours for advance payment'
                };
            }
            
            return {
                refundAmount: 0,
                deductionAmount: 0,
                refundPercentage: 0,
                canCancel: false,
                canReschedule: true,
                message: 'Advance payment appointments cannot be cancelled, only rescheduled'
            };
        }
        
        // 100% payment rules - Standardized cancellation fee structure
        if (appointment.paymentType === 'full') {
            // Same day (less than 24 hours) - 75% fee
            if (hoursUntilAppointment < 24) {
                return {
                    refundAmount: Math.round(paidAmount * 0.25), // 25% refund
                    deductionAmount: Math.round(paidAmount * 0.75), // 75% deduction
                    refundPercentage: 25,
                    feePercentage: 75,
                    canCancel: true,
                    canReschedule: false,
                    message: 'Same day cancellation - 75% fee'
                };
            }
            
            // 1-2 days before - 50% fee
            if (daysUntilAppointment >= 1 && daysUntilAppointment < 3) {
                return {
                    refundAmount: Math.round(paidAmount * 0.50), // 50% refund
                    deductionAmount: Math.round(paidAmount * 0.50), // 50% deduction
                    refundPercentage: 50,
                    feePercentage: 50,
                    canCancel: true,
                    canReschedule: false,
                    message: '1-2 days before cancellation - 50% fee'
                };
            }
            
            // 3-6 days before - 25% fee
            if (daysUntilAppointment >= 3 && daysUntilAppointment < 7) {
                return {
                    refundAmount: Math.round(paidAmount * 0.75), // 75% refund
                    deductionAmount: Math.round(paidAmount * 0.25), // 25% deduction
                    refundPercentage: 75,
                    feePercentage: 25,
                    canCancel: true,
                    canReschedule: false,
                    message: '3-6 days before cancellation - 25% fee'
                };
            }
            
            // 7+ days before - No fee
            if (daysUntilAppointment >= 7) {
                return {
                    refundAmount: paidAmount, // 100% refund
                    deductionAmount: 0, // 0% deduction
                    refundPercentage: 100,
                    feePercentage: 0,
                    canCancel: true,
                    canReschedule: false,
                    message: '7+ days before cancellation - No fee'
                };
            }
        }
    }
    
    // Default case
    return {
        refundAmount: 0,
        deductionAmount: paidAmount,
        refundPercentage: 0,
        canCancel: false,
        message: 'Cancellation not allowed'
    };
}

/**
 * Process refund through Razorpay
 * @param {string} paymentId - Razorpay payment ID
 * @param {number} refundAmount - Amount to refund in rupees
 * @param {string} reason - Reason for refund
 * @returns {Object} - Razorpay refund response
 */
async function processRazorpayRefund(paymentId, refundAmount, reason = 'Appointment cancellation') {
    try {
        if (!paymentId || refundAmount <= 0) {
            throw new Error('Invalid payment ID or refund amount');
        }
        
        // Convert to paise (Razorpay uses paise)
        const refundAmountPaise = Math.round(refundAmount * 100);
        
        const refundResponse = await razorpay.payments.refund(paymentId, {
            amount: refundAmountPaise,
            notes: {
                reason: reason,
                processed_at: new Date().toISOString()
            }
        });
        
        console.log('Razorpay refund processed:', {
            refund_id: refundResponse.id,
            payment_id: paymentId,
            amount: refundAmount,
            status: refundResponse.status
        });
        
        return {
            success: true,
            refundId: refundResponse.id,
            status: refundResponse.status,
            amount: refundAmount,
            message: 'Refund processed successfully'
        };
        
    } catch (error) {
        console.error('Razorpay refund error:', error);
        return {
            success: false,
            error: error.message,
            message: 'Refund processing failed'
        };
    }
}

/**
 * Cancel appointment with refund processing
 * @param {string} appointmentId - Appointment ID
 * @param {string} cancelledBy - 'patient' or 'doctor'
 * @param {string} cancellationReason - Reason for cancellation
 * @returns {Object} - Cancellation result
 */
async function cancelAppointmentWithRefund(appointmentId, cancelledBy, cancellationReason = '') {
    try {
        const appointment = await Appointment.findById(appointmentId)
            .populate('patientId', 'username email')
            .populate('doctorId', 'username email');
        
        if (!appointment) {
            return {
                success: false,
                message: 'Appointment not found'
            };
        }
        
        // Calculate refund amount
        const refundCalculation = calculateRefundAmount(appointment, cancelledBy);
        
        if (!refundCalculation.canCancel) {
            return {
                success: false,
                message: refundCalculation.message,
                refundCalculation
            };
        }
        
        let refundResult = null;
        
        // Process refund if applicable
        if (refundCalculation.refundAmount > 0 && appointment.transactionId) {
            refundResult = await processRazorpayRefund(
                appointment.transactionId,
                refundCalculation.refundAmount,
                `${cancelledBy} cancellation: ${cancellationReason}`
            );
        }
        
        // Calculate days before appointment for messaging
        const appointmentDate = new Date(appointment.date);
        const now = new Date();
        const timeDifference = appointmentDate - now;
        const daysUntilAppointment = Math.ceil(timeDifference / (1000 * 60 * 60 * 24));
        
        // Create cancellation message for doctor dashboard
        let cancellationMessage = '';
        if (cancelledBy === 'patient') {
            const dayText = daysUntilAppointment === 1 ? 'day' : 'days';
            const feePercentage = refundCalculation.feePercentage;
            cancellationMessage = `Cancelled by patient ${daysUntilAppointment} ${dayText} before appointment. Deducted ₹${refundCalculation.deductionAmount} (${feePercentage}%).`;
        }
        
        // Update appointment status
        appointment.status = 'cancelled';
        appointment.cancelledBy = cancelledBy;
        appointment.cancelledAt = new Date();
        appointment.cancellationReason = cancellationReason;
        appointment.cancellationMessage = cancellationMessage; // Store message for doctor dashboard
        appointment.statusUpdatedAt = new Date();
        appointment.notes = `${appointment.notes || ''}\nCancelled by ${cancelledBy}: ${cancellationReason}`.trim();
        
        // Store refund details in appointment for doctor dashboard display
        appointment.refundDetails = {
            refundAmount: refundCalculation.refundAmount,
            deductionAmount: refundCalculation.deductionAmount,
            refundPercentage: refundCalculation.refundPercentage,
            refundId: null,
            refundStatus: refundCalculation.refundAmount > 0 ? "pending" : "not_applicable"
        };
        
        await appointment.save();
        
        // Send cancellation emails to both doctor and patient
        try {
            const emailData = {
                doctorName: appointment.doctorId.username,
                patientName: appointment.patientId.username,
                appointmentDate: new Date(appointment.date).toLocaleDateString('en-IN', { 
                    weekday: 'long', 
                    year: 'numeric', 
                    month: 'long', 
                    day: 'numeric' 
                }),
                timeSlot: appointment.timeSlot,
                reason: appointment.reason,
                cancelledBy: cancelledBy,
                refundAmount: refundCalculation.refundAmount,
                deductionAmount: refundCalculation.deductionAmount,
                refundPercentage: refundCalculation.refundPercentage,
                feePercentage: refundCalculation.feePercentage,
                recipientName: '',
                otherPartyName: '',
                isPatientCancellation: cancelledBy === 'patient'
            };

            // Send email to patient
            emailData.recipientName = appointment.patientId.username;
            emailData.otherPartyName = appointment.doctorId.username;
            await notificationService.sendEmail(
                appointment.patientId.email,
                'appointment_cancelled',
                emailData
            );

            // Send email to doctor
            emailData.recipientName = appointment.doctorId.username;
            emailData.otherPartyName = appointment.patientId.username;
            await notificationService.sendEmail(
                appointment.doctorId.email,
                'appointment_cancelled',
                emailData
            );

            // Send refund receipt email to both patient and doctor if there's a refund
            if (refundCalculation.refundAmount > 0) {
                const refundData = {
                    patientName: appointment.patientId.username,
                    doctorName: appointment.doctorId.username,
                    refundAmount: refundCalculation.refundAmount,
                    totalPaid: appointment.paidAmount || 0,
                    deductionAmount: refundCalculation.deductionAmount,
                    cancellationDate: new Date(),
                    originalTransactionId: appointment.transactionId,
                    refundTransactionId: refundResult?.refund?.id || 'Processing',
                    receivedBy: appointment.patientId.username,
                    paidBy: appointment.doctorId.username
                };

                // Send refund receipt to patient
                await notificationService.sendEmail(
                    appointment.patientId.email,
                    'refund_receipt',
                    refundData
                );

                // Send refund receipt to doctor
                await notificationService.sendEmail(
                    appointment.doctorId.email,
                    'refund_receipt',
                    refundData
                );
            }

        } catch (emailError) {
            console.error('Error sending cancellation emails:', emailError);
            // Don't fail the cancellation if email fails
        }
        
        // Update billing record if exists
        const billing = await Billing.findOne({ appointmentId: appointment._id });
        if (billing) {
            billing.status = 'cancelled';
            if (refundResult && refundResult.success) {
                billing.paymentHistory.push({
                    amount: -refundCalculation.refundAmount, // Negative for refund
                    paymentType: 'refund',
                    transactionId: refundResult.refundId,
                    paymentMethod: 'UPI',
                    paymentDate: new Date()
                });
            }
            await billing.save();
        }
        
        // Send notifications
        try {
            await notificationService.sendCancellationNotifications(
                appointment._id,
                appointment.patientId._id,
                appointment.doctorId._id,
                cancelledBy,
                refundCalculation,
                refundResult
            );
        } catch (notificationError) {
            console.error('Error sending cancellation notifications:', notificationError);
        }
        
        return {
            success: true,
            message: 'Appointment cancelled successfully',
            appointment,
            refundCalculation,
            refundResult,
            cancellationStatus
        };
        
    } catch (error) {
        console.error('Error cancelling appointment:', error);
        return {
            success: false,
            message: 'Failed to cancel appointment',
            error: error.message
        };
    }
}

/**
 * Check if appointment can be rescheduled
 * @param {Object} appointment - Appointment object
 * @returns {Object} - { canReschedule, message }
 */
function canRescheduleAppointment(appointment) {
    const now = new Date();
    const appointmentDateTime = new Date(appointment.date);
    
    // Add time slot to appointment date
    if (appointment.timeSlot) {
        const [startTime] = appointment.timeSlot.split('-');
        const [hours, minutes] = startTime.split(':');
        appointmentDateTime.setHours(parseInt(hours), parseInt(minutes), 0, 0);
    }
    
    const timeDifference = appointmentDateTime - now;
    const hoursUntilAppointment = timeDifference / (1000 * 60 * 60);
    
    // Check if appointment is in the past
    if (timeDifference <= 0) {
        return {
            canReschedule: false,
            message: 'Cannot reschedule past appointments'
        };
    }
    
    // For advance payment (60%), can reschedule up to 24 hours before
    if (appointment.paymentType === 'advance') {
        if (hoursUntilAppointment < 24) {
            return {
                canReschedule: false,
                message: 'Cannot reschedule within 24 hours for advance payment'
            };
        }
        return {
            canReschedule: true,
            message: 'Can reschedule up to 24 hours before appointment'
        };
    }
    
    // For full payment (100%), cannot reschedule - only cancel with refund rules
    if (appointment.paymentType === 'full') {
        return {
            canReschedule: false,
            message: 'Full payment appointments cannot be rescheduled, only cancelled with refund rules'
        };
    }
    
    return {
        canReschedule: false,
        message: 'Reschedule not available for this appointment type'
    };
}

module.exports = {
    calculateRefundAmount,
    processRazorpayRefund,
    cancelAppointmentWithRefund,
    canRescheduleAppointment
};
