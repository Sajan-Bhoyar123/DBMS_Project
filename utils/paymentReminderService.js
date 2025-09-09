const cron = require('node-cron');
const Billing = require('../models/billing');
const Patient = require('../models/patient');
const Doctor = require('../models/doctor');
const notificationService = require('./notificationService');

class PaymentReminderService {
    
    static startPaymentReminders() {
        // Run daily at 10:00 AM to check for pending payments
        cron.schedule('0 10 * * *', async () => {
            console.log('Running daily payment reminder check...');
            await this.sendPaymentReminders();
        });
        
        console.log('Payment reminder scheduler started - runs daily at 10:00 AM');
    }
    
    static async sendPaymentReminders() {
        try {
            // Find all bills with advance paid but remaining balance
            const pendingBills = await Billing.find({
                status: 'advance_paid',
                remainingAmount: { $gt: 0 }
            }).populate('patientId doctorId');
            
            console.log(`Found ${pendingBills.length} bills with pending balance`);
            
            for (const bill of pendingBills) {
                // Check if appointment date has passed (reminder only after consultation)
                const appointmentDate = new Date(bill.appointmentDate);
                const today = new Date();
                
                // Send reminder if appointment was 1+ days ago
                if (appointmentDate < today) {
                    const daysSinceAppointment = Math.floor((today - appointmentDate) / (1000 * 60 * 60 * 24));
                    
                    // Send reminders on day 1, 3, 7, and then weekly
                    if (daysSinceAppointment === 1 || daysSinceAppointment === 3 || 
                        daysSinceAppointment === 7 || daysSinceAppointment % 7 === 0) {
                        
                        await this.sendIndividualPaymentReminder(bill);
                    }
                }
            }
        } catch (error) {
            console.error('Error in payment reminder service:', error);
        }
    }
    
    static async sendIndividualPaymentReminder(billing) {
        try {
            const patient = billing.patientId;
            const doctor = billing.doctorId;
            
            if (!patient || !doctor) {
                console.error('Missing patient or doctor data for billing:', billing._id);
                return;
            }
            
            const reminderData = {
                patientName: patient.username,
                doctorName: doctor.username,
                remainingAmount: billing.remainingAmount,
                formattedDate: new Date(billing.appointmentDate).toLocaleDateString(),
                timeSlot: billing.timeSlot,
                invoiceNo: billing.invoiceNo,
                reason: billing.reason
            };
            
            // Send SMS reminder
            if (patient.phone) {
                await notificationService.sendSMS(
                    patient.phone,
                    'payment_reminder',
                    reminderData
                );
            }
            
            // Send email reminder
            if (patient.email) {
                await notificationService.sendEmail(
                    patient.email,
                    'payment_reminder',
                    reminderData
                );
            }
            
            console.log(`Payment reminder sent for billing ${billing.invoiceNo} to ${patient.username}`);
            
        } catch (error) {
            console.error('Error sending individual payment reminder:', error);
        }
    }
    
    // Manual trigger for testing
    static async sendImmediateReminder(billingId) {
        try {
            const billing = await Billing.findById(billingId).populate('patientId doctorId');
            if (!billing) {
                throw new Error('Billing record not found');
            }
            
            await this.sendIndividualPaymentReminder(billing);
            return { success: true, message: 'Reminder sent successfully' };
        } catch (error) {
            console.error('Error sending immediate reminder:', error);
            return { success: false, error: error.message };
        }
    }
}

module.exports = PaymentReminderService;
