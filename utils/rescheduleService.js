const Appointment = require('../models/appointment');
const Doctor = require('../models/doctor');
const { isSlotAvailable, validateAppointmentDate, validateAppointmentTimeWithBuffer } = require('./availabilityUtils');
const notificationService = require('./notificationService');

/**
 * Reschedule an appointment to a new date and time
 * @param {string} appointmentId - Appointment ID
 * @param {Date} newDate - New appointment date
 * @param {string} newTimeSlot - New time slot
 * @param {string} rescheduleReason - Reason for rescheduling
 * @returns {Object} - Reschedule result
 */
async function rescheduleAppointment(appointmentId, newDate, newTimeSlot, rescheduleReason = '') {
    try {
        const appointment = await Appointment.findById(appointmentId).populate('doctorId patientId');
        
        if (!appointment) {
            return {
                success: false,
                message: 'Appointment not found'
            };
        }
        
        // Check if appointment can be rescheduled
        const rescheduleCheck = canRescheduleAppointment(appointment);
        if (!rescheduleCheck.canReschedule) {
            return {
                success: false,
                message: rescheduleCheck.message
            };
        }
        
        // Validate new date
        const dateValidation = validateAppointmentDate(newDate);
        if (!dateValidation.isValid) {
            return {
                success: false,
                message: dateValidation.message
            };
        }
        
        // Validate new time slot for same-day bookings
        const timeValidation = validateAppointmentTimeWithBuffer(newDate, newTimeSlot);
        if (!timeValidation.isValid) {
            return {
                success: false,
                message: timeValidation.message
            };
        }
        
        // Check if new slot is available
        const doctor = await Doctor.findById(appointment.doctorId._id);
        if (!isSlotAvailable(doctor, newDate, newTimeSlot)) {
            return {
                success: false,
                message: 'The selected time slot is not available'
            };
        }
        
        // Check for existing appointments in the new slot
        const existingAppointment = await Appointment.findOne({
            doctorId: appointment.doctorId._id,
            date: newDate,
            timeSlot: newTimeSlot,
            status: { $in: ["pending", "confirmed"] }
        });
        
        if (existingAppointment) {
            return {
                success: false,
                message: 'The selected time slot is already booked'
            };
        }
        
        // Store original appointment details if this is the first reschedule
        if (appointment.rescheduleCount === 0) {
            appointment.originalDate = appointment.date;
            appointment.originalTimeSlot = appointment.timeSlot;
        }
        
        // Add to reschedule history
        appointment.rescheduleHistory.push({
            fromDate: appointment.date,
            fromTimeSlot: appointment.timeSlot,
            toDate: newDate,
            toTimeSlot: newTimeSlot,
            rescheduledAt: new Date(),
            reason: rescheduleReason
        });
        
        // Update appointment details
        appointment.date = newDate;
        appointment.timeSlot = newTimeSlot;
        appointment.status = 'rescheduled';
        appointment.rescheduleCount += 1;
        appointment.statusUpdatedAt = new Date();
        appointment.notes = `${appointment.notes || ''}\nRescheduled: ${rescheduleReason}`.trim();
        
        await appointment.save();
        
        // Send notifications
        try {
            await notificationService.sendRescheduleNotifications(
                appointment._id,
                appointment.patientId._id,
                appointment.doctorId._id,
                {
                    originalDate: appointment.rescheduleHistory[appointment.rescheduleHistory.length - 1].fromDate,
                    originalTimeSlot: appointment.rescheduleHistory[appointment.rescheduleHistory.length - 1].fromTimeSlot,
                    newDate: newDate,
                    newTimeSlot: newTimeSlot,
                    reason: rescheduleReason
                }
            );
        } catch (notificationError) {
            console.error('Error sending reschedule notifications:', notificationError);
        }
        
        return {
            success: true,
            message: 'Appointment rescheduled successfully',
            appointment,
            rescheduleDetails: {
                originalDate: appointment.rescheduleHistory[appointment.rescheduleHistory.length - 1].fromDate,
                originalTimeSlot: appointment.rescheduleHistory[appointment.rescheduleHistory.length - 1].fromTimeSlot,
                newDate: newDate,
                newTimeSlot: newTimeSlot,
                rescheduleCount: appointment.rescheduleCount
            }
        };
        
    } catch (error) {
        console.error('Error rescheduling appointment:', error);
        return {
            success: false,
            message: 'Failed to reschedule appointment',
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
    
    // Check appointment status
    if (!['pending', 'confirmed'].includes(appointment.status)) {
        return {
            canReschedule: false,
            message: 'Cannot reschedule cancelled, completed, or rejected appointments'
        };
    }
    
    // For advance payment (60%), can reschedule up to 24 hours before
    if (appointment.paymentType === 'advance') {
        if (hoursUntilAppointment < 24) {
            return {
                canReschedule: false,
                message: 'Cannot reschedule within 24 hours for advance payment appointments'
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
    
    // For non-paid appointments, allow rescheduling with standard rules
    if (hoursUntilAppointment < 24) {
        return {
            canReschedule: false,
            message: 'Cannot reschedule within 24 hours of appointment'
        };
    }
    
    return {
        canReschedule: true,
        message: 'Appointment can be rescheduled'
    };
}

module.exports = {
    rescheduleAppointment,
    canRescheduleAppointment
};
