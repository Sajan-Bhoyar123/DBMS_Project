// Enhanced notification templates for better user experience
class NotificationTemplates {
    
    // SMS Templates with null safety
    static getSMSTemplate(type, data) {
        // Ensure data object exists and has safe fallbacks
        const safeData = {
            patientName: data?.patientName || 'Patient',
            doctorName: data?.doctorName || 'Doctor',
            formattedDate: data?.formattedDate || 'Date TBD',
            timeSlot: data?.timeSlot || 'Time TBD',
            reason: data?.reason || 'General consultation',
            amount: data?.amount || '0',
            transactionId: data?.transactionId || 'N/A',
            documentType: data?.documentType || 'document',
            username: data?.username || 'User',
            message: data?.message || 'Notification'
        };

        const templates = {
            appointment_booked_patient: `Hi ${safeData.patientName}! Your appointment with Dr. ${safeData.doctorName} is booked for ${safeData.formattedDate} at ${safeData.timeSlot}. ${safeData.paidAmount ? `Payment: ₹${safeData.paidAmount} (${safeData.paymentType === 'advance' ? '60% Advance' : safeData.paymentType === 'full' ? '100% Full' : 'Paid'}). ` : ''}Status: Auto-confirmed. - Aarogyam`,
            
            appointment_booked_doctor: `New appointment request from ${safeData.patientName} for ${safeData.formattedDate} at ${safeData.timeSlot}. Reason: ${safeData.reason}. Please review in your dashboard. - Aarogyam`,
            
            appointment_confirmed: `Great news! Dr. ${safeData.doctorName} confirmed your appointment for ${safeData.formattedDate} at ${safeData.timeSlot}. Please arrive 10 minutes early. - Aarogyam`,
            
            appointment_rejected: `Your appointment with Dr. ${safeData.doctorName} for ${safeData.formattedDate} at ${safeData.timeSlot} has been declined. Please book another slot. - Aarogyam`,
            
            appointment_cancelled: `${safeData.cancelledBy === 'patient' ? 'You cancelled your' : 'Dr. ' + safeData.otherPartyName + ' cancelled your'} appointment for ${safeData.appointmentDate} at ${safeData.timeSlot}. ${safeData.refundAmount > 0 ? `Refund: ₹${safeData.refundAmount}` : safeData.deductionAmount > 0 ? `Cancellation fee: ₹${safeData.deductionAmount}` : ''} - Aarogyam`,
            
            appointment_rescheduled: `Appointment with ${safeData.otherPartyName} rescheduled from ${safeData.originalDate} ${safeData.originalTimeSlot} to ${safeData.newDate} ${safeData.newTimeSlot}. - Aarogyam`,
            
            payment_confirmed_patient: `Payment successful! ₹${safeData.amount} ${safeData.paymentType === 'advance' ? '(Advance)' : safeData.paymentType === 'remaining' ? '(Final)' : ''} paid to Dr. ${safeData.doctorName} for ${safeData.appointmentDate ? new Date(safeData.appointmentDate).toLocaleDateString() : 'consultation'} ${safeData.timeSlot ? 'at ' + safeData.timeSlot : ''}. ${safeData.remainingAmount > 0 ? `Remaining: ₹${safeData.remainingAmount}. ` : ''}Transaction ID: ${safeData.transactionId}. - Aarogyam`,
            
            payment_confirmed_doctor: `Payment received: ₹${safeData.amount} ${safeData.paymentType === 'advance' ? '(Advance)' : safeData.paymentType === 'remaining' ? '(Final)' : ''} from ${safeData.patientName} for ${safeData.appointmentDate ? new Date(safeData.appointmentDate).toLocaleDateString() : 'consultation'} ${safeData.timeSlot ? 'at ' + safeData.timeSlot : ''}. ${safeData.remainingAmount > 0 ? `Pending: ₹${safeData.remainingAmount}. ` : ''}Transaction ID: ${safeData.transactionId}. - Aarogyam`,
            
            payment_reminder: `Reminder: ₹${safeData.remainingAmount} payment pending for your consultation with Dr. ${safeData.doctorName} on ${safeData.formattedDate}. Please complete payment to avoid any inconvenience. - Aarogyam`,
            
            prescription_uploaded: `Dr. ${safeData.doctorName} uploaded your ${safeData.documentType.toLowerCase()}. Check your email or login to view it. - Aarogyam`,
            
            appointment_reminder: `Reminder: Appointment with Dr. ${safeData.doctorName} tomorrow at ${safeData.timeSlot}. Please arrive 10 minutes early. - Aarogyam`,
            
            welcome_patient: `Welcome ${safeData.username} to Aarogyam! You're registered as a Patient. Book appointments with qualified doctors. - Aarogyam`,
            
            welcome_doctor: `Welcome Dr. ${safeData.username} to Aarogyam! You're registered as a Doctor. Manage appointments and help patients. - Aarogyam`
        };
        
        return templates[type] || `Notification from Aarogyam - ${safeData.message}`;
    }
    
    // Email Subject Templates
    static getEmailSubject(type, data) {
        const subjects = {
            appointment_booked: 'Appointment Booking Confirmation - Aarogyam',
            appointment_confirmed: 'Appointment Confirmed - Aarogyam',
            appointment_rejected: 'Appointment Update - Aarogyam',
            appointment_cancelled: 'Appointment Cancelled - Aarogyam',
            appointment_rescheduled: 'Appointment Rescheduled Successfully - Aarogyam',
            refund_receipt: 'Refund Receipt - Aarogyam',
            payment_confirmation: data.paymentType === 'advance' ? 'Advance Payment Confirmation - Aarogyam' : 
                                 data.paymentType === 'remaining' ? 'Final Payment Confirmation - Aarogyam' : 
                                 'Payment Confirmation - Aarogyam',
            payment_reminder: 'Payment Reminder - Pending Balance - Aarogyam',
            prescription_uploaded: `${data.documentType} Uploaded - Aarogyam`,
            welcome: `Welcome to Aarogyam - ${data.userType}`,
            daily_reminder: 'Daily Appointment Reminder - Aarogyam',
            appointment_reminder: 'Appointment Reminder - Aarogyam'
        };
        
        return subjects[type] || 'Notification from Aarogyam';
    }
    
    // Enhanced email templates with better styling
    static getEmailTemplate(type, data) {
        const baseStyle = `
            <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 10px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.1);">
        `;
        
        const headerStyle = (color, title) => `
            <div style="background: linear-gradient(135deg, ${color}, ${color}dd); color: white; padding: 30px 20px; text-align: center;">
                <h1 style="margin: 0; font-size: 28px; font-weight: 600;">${title}</h1>
            </div>
        `;
        
        const contentStyle = `
            <div style="padding: 30px 20px; background-color: #f8f9fa;">
        `;
        
        const footerStyle = `
            </div>
            <div style="background-color: #2c3e50; color: white; padding: 20px; text-align: center;">
                <p style="margin: 0; font-size: 14px;">&copy; 2024 Aarogyam Healthcare Platform. All rights reserved.</p>
                <p style="margin: 5px 0 0 0; font-size: 12px; opacity: 0.8;">Your trusted healthcare management solution</p>
            </div>
            </div>
        `;
        
        const templates = {
            appointment_booked_patient: baseStyle + headerStyle('#4CAF50', 'Appointment Booked Successfully!') + contentStyle + `
                <h2 style="color: #2c3e50; margin-bottom: 20px;">Hello ${data.patientName},</h2>
                <p style="font-size: 16px; line-height: 1.6; color: #555;">Your appointment has been successfully booked with <strong>Dr. ${data.doctorName}</strong>.</p>
                
                <div style="background: #e8f5e8; border-left: 4px solid #4CAF50; padding: 15px; margin: 20px 0; border-radius: 5px;">
                    <h3 style="color: #2c3e50; margin: 0 0 10px 0;">💰 Payment Details</h3>
                    <p style="margin: 5px 0; color: #555;"><strong>Amount Paid:</strong> ₹${data.paidAmount || 0}</p>
                    <p style="margin: 5px 0; color: #555;"><strong>Remaining Amount:</strong> ₹${(data.totalFees || data.consultationFee) - (data.paidAmount || 0)}</p>
                    <p style="margin: 5px 0; color: #555;"><strong>Total Doctor Fees:</strong> ₹${data.totalFees || data.consultationFee}</p>
                    <p style="margin: 5px 0; color: #555;"><strong>Payment Status:</strong> 
                        <span style="color: ${(data.paidAmount || 0) >= (data.totalFees || data.consultationFee) ? '#4CAF50' : '#FF9800'}; font-weight: bold;">
                            ${(data.paidAmount || 0) >= (data.totalFees || data.consultationFee) ? 'Paid' : 'Pending'}
                        </span>
                    </p>
                </div>
                
                <div style="background: white; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #4CAF50;">
                    <h3 style="color: #2c3e50; margin-top: 0;">📅 Appointment Details:</h3>
                    <p><strong>Patient:</strong> ${data.patientName}</p>
                    <p><strong>Doctor:</strong> Dr. ${data.doctorName}</p>
                    <p><strong>Date:</strong> ${data.formattedDate}</p>
                    <p><strong>Time:</strong> ${data.timeSlot}</p>
                    <p><strong>Reason:</strong> ${data.reason}</p>
                    <p><strong>Status:</strong> <span style="color: #4CAF50; font-weight: bold;">✅ Auto-Confirmed</span></p>
                </div>
                
                ${data.paidAmount ? `
                <div style="background: #e8f5e8; padding: 15px; border-radius: 8px; margin: 20px 0;">
                    <h3 style="color: #2c3e50; margin-top: 0;">💳 Payment Information:</h3>
                    <p><strong>Amount Paid:</strong> ₹${data.paidAmount}</p>
                    <p><strong>Payment Type:</strong> ${data.paymentType === 'advance' ? '60% Advance Payment' : data.paymentType === 'full' ? '100% Full Payment' : 'Payment'}</p>
                    <p><strong>Transaction ID:</strong> ${data.transactionId || 'N/A'}</p>
                    ${data.paymentType === 'advance' ? `<p style="color: #FF9800;"><strong>Note:</strong> You can reschedule this appointment up to 24 hours before the scheduled time.</p>` : 
                      data.paymentType === 'full' ? `<p style="color: #2196F3;"><strong>Note:</strong> You can cancel this appointment with partial refund based on timing.</p>` : ''}
                </div>
                ` : ''}
                
                <p style="font-size: 16px; line-height: 1.6; color: #555;">You will receive a notification once Dr. ${data.doctorName} confirms your appointment.</p>
                
                <div style="text-align: center; margin: 30px 0;">
                    <a href="${process.env.FRONTEND_URL || 'http://localhost:3000'}/patient/upcomingappointments" 
                       style="background: #4CAF50; color: white; padding: 15px 30px; text-decoration: none; border-radius: 25px; font-weight: 600; display: inline-block; transition: all 0.3s;">
                        📋 View My Appointments
                    </a>
                </div>
            ` + footerStyle,
            
            appointment_booked_doctor: baseStyle + headerStyle('#2196F3', 'New Appointment Request') + contentStyle + `
                <h2 style="color: #2c3e50; margin-bottom: 20px;">Hello Dr. ${data.doctorName},</h2>
                <p style="font-size: 16px; line-height: 1.6; color: #555;">You have received a new appointment request from <strong>${data.patientName}</strong>.</p>
                
                <div style="background: #e8f5e8; border-left: 4px solid #4CAF50; padding: 15px; margin: 20px 0; border-radius: 5px;">
                    <h3 style="color: #2c3e50; margin: 0 0 10px 0;">💰 Payment Details</h3>
                    <p style="margin: 5px 0; color: #555;"><strong>Amount Paid:</strong> ₹${data.paidAmount || 0}</p>
                    <p style="margin: 5px 0; color: #555;"><strong>Remaining Amount:</strong> ₹${(data.totalFees || data.consultationFee) - (data.paidAmount || 0)}</p>
                    <p style="margin: 5px 0; color: #555;"><strong>Total Doctor Fees:</strong> ₹${data.totalFees || data.consultationFee}</p>
                    <p style="margin: 5px 0; color: #555;"><strong>Payment Status:</strong> 
                        <span style="color: ${(data.paidAmount || 0) >= (data.totalFees || data.consultationFee) ? '#4CAF50' : '#FF9800'}; font-weight: bold;">
                            ${(data.paidAmount || 0) >= (data.totalFees || data.consultationFee) ? 'Paid' : 'Pending'}
                        </span>
                    </p>
                </div>
                
                <div style="background: white; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #2196F3;">
                    <h3 style="color: #2c3e50; margin-top: 0;">📅 Appointment Request Details:</h3>
                    <p><strong>Patient:</strong> ${data.patientName}</p>
                    <p><strong>Doctor:</strong> Dr. ${data.doctorName}</p>
                    <p><strong>Date:</strong> ${data.formattedDate}</p>
                    <p><strong>Time:</strong> ${data.timeSlot}</p>
                    <p><strong>Reason:</strong> ${data.reason}</p>
                    <p><strong>Status:</strong> <span style="color: #4CAF50; font-weight: bold;">✅ Auto-Confirmed (Paid)</span></p>
                </div>
                
                ${data.paidAmount ? `
                <div style="background: #e8f5e8; padding: 15px; border-radius: 8px; margin: 20px 0;">
                    <h3 style="color: #2c3e50; margin-top: 0;">💳 Payment Information:</h3>
                    <p><strong>Amount Received:</strong> ₹${data.paidAmount}</p>
                    <p><strong>Payment Type:</strong> ${data.paymentType === 'advance' ? '60% Advance Payment' : data.paymentType === 'full' ? '100% Full Payment' : 'Payment'}</p>
                    <p><strong>Transaction ID:</strong> ${data.transactionId || 'N/A'}</p>
                    <p style="color: #4CAF50;"><strong>Note:</strong> This appointment is automatically confirmed due to advance payment.</p>
                </div>
                ` : ''}
                
                <div style="background: #e3f2fd; padding: 15px; border-radius: 8px; margin: 20px 0;">
                    <p style="margin: 0; color: #1565c0;"><strong>📝 Action Required:</strong> Please review and confirm or reject this appointment request in your dashboard.</p>
                </div>
                
                <div style="text-align: center; margin: 30px 0;">
                    <a href="${process.env.FRONTEND_URL || 'http://localhost:3000'}/doctor/appointments" 
                       style="background: #2196F3; color: white; padding: 15px 30px; text-decoration: none; border-radius: 25px; font-weight: 600; display: inline-block; transition: all 0.3s; margin-right: 10px;">
                        📋 Review Appointments
                    </a>
                    <a href="${process.env.FRONTEND_URL || 'http://localhost:3000'}/doctor/dashboard" 
                       style="background: #4CAF50; color: white; padding: 15px 30px; text-decoration: none; border-radius: 25px; font-weight: 600; display: inline-block; transition: all 0.3s;">
                        🏠 Go to Dashboard
                    </a>
                </div>
            ` + footerStyle,
            
            appointment_confirmed: baseStyle + headerStyle('#4CAF50', 'Appointment Confirmed! 🎉') + contentStyle + `
                <h2 style="color: #2c3e50; margin-bottom: 20px;">Great news, ${data.patientName}!</h2>
                <p style="font-size: 16px; line-height: 1.6; color: #555;">Dr. <strong>${data.doctorName}</strong> has confirmed your appointment.</p>
                
                <div style="background: white; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #4CAF50;">
                    <h3 style="color: #2c3e50; margin-top: 0;">📅 Confirmed Appointment:</h3>
                    <p><strong>Date:</strong> ${data.formattedDate}</p>
                    <p><strong>Time:</strong> ${data.timeSlot}</p>
                    <p><strong>Reason:</strong> ${data.reason}</p>
                    <p><strong>Status:</strong> <span style="color: #4CAF50; font-weight: bold;">✅ Confirmed</span></p>
                </div>
                
                <div style="background: #e8f5e8; padding: 15px; border-radius: 8px; margin: 20px 0;">
                    <p style="margin: 0; color: #2e7d32;"><strong>📝 Important:</strong> Please arrive 10 minutes before your scheduled time.</p>
                </div>
            ` + footerStyle,
            
            appointment_rejected: baseStyle + headerStyle('#f44336', 'Appointment Update') + contentStyle + `
                <h2 style="color: #2c3e50; margin-bottom: 20px;">Hello ${data.patientName},</h2>
                <p style="font-size: 16px; line-height: 1.6; color: #555;">We regret to inform you that your appointment with <strong>Dr. ${data.doctorName}</strong> has been declined.</p>
                
                <div style="background: white; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #f44336;">
                    <h3 style="color: #2c3e50; margin-top: 0;">📅 Declined Appointment:</h3>
                    <p><strong>Date:</strong> ${data.formattedDate}</p>
                    <p><strong>Time:</strong> ${data.timeSlot}</p>
                    <p><strong>Reason:</strong> ${data.reason}</p>
                    <p><strong>Status:</strong> <span style="color: #f44336; font-weight: bold;">❌ Rejected</span></p>
                </div>
                
                <div style="background: #fff3e0; padding: 15px; border-radius: 8px; margin: 20px 0;">
                    <p style="margin: 0; color: #e65100;"><strong>📝 Next Steps:</strong> Please book another available time slot that works for you.</p>
                </div>
                
                <div style="text-align: center; margin: 30px 0;">
                    <a href="${process.env.FRONTEND_URL || 'http://localhost:3000'}/patient/bookappointment/${data.doctorId}" 
                       style="background: #2196F3; color: white; padding: 15px 30px; text-decoration: none; border-radius: 25px; font-weight: 600; display: inline-block; transition: all 0.3s;">
                        📅 Book New Appointment
                    </a>
                </div>
            ` + footerStyle,
            
            payment_confirmation: baseStyle + headerStyle('#4CAF50', data.paymentType === 'advance' ? 'Advance Payment Confirmed! 💰' : data.paymentType === 'remaining' ? 'Payment Complete! ✅' : 'Payment Confirmed! 💰') + contentStyle + `
                <h2 style="color: #2c3e50; margin-bottom: 20px;">Hello ${data.patientName},</h2>
                <p style="font-size: 16px; line-height: 1.6; color: #555;">Your ${data.paymentType === 'advance' ? 'advance ' : data.paymentType === 'remaining' ? 'final ' : ''}payment has been successfully processed.</p>
                
                <div style="background: white; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #4CAF50;">
                    <h3 style="color: #2c3e50; margin-top: 0;">💳 Payment Details:</h3>
                    <p><strong>Patient:</strong> ${data.patientName}</p>
                    <p><strong>Doctor:</strong> Dr. ${data.doctorName}</p>
                    <p><strong>Invoice No:</strong> ${data.invoiceNo || 'N/A'}</p>
                    <p><strong>Transaction ID:</strong> ${data.transactionId}</p>
                    <p><strong>Amount:</strong> ₹${data.amount}</p>
                    <p><strong>Payment Date:</strong> ${new Date(data.date || new Date()).toLocaleDateString('en-IN', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</p>
                </div>
                
                ${data.paymentType === 'advance' ? `
                <div style="background: #fff3e0; padding: 15px; border-radius: 8px; margin: 20px 0;">
                    <p style="margin: 0; color: #e65100;"><strong>📝 Next Step:</strong> Complete the remaining payment of ₹${data.remainingAmount} after your consultation.</p>
                </div>
                ` : ''}
                
                <div style="text-align: center; margin: 30px 0;">
                    <a href="${process.env.FRONTEND_URL || 'http://localhost:3000'}/patient/billings" 
                       style="background: #4CAF50; color: white; padding: 15px 30px; text-decoration: none; border-radius: 25px; font-weight: 600; display: inline-block; transition: all 0.3s;">
                        💳 View Billing History
                    </a>
                </div>
            ` + footerStyle,
            
            payment_reminder: baseStyle + headerStyle('#FF9800', 'Payment Reminder 💰') + contentStyle + `
                <h2 style="color: #2c3e50; margin-bottom: 20px;">Hello ${data.patientName},</h2>
                <p style="font-size: 16px; line-height: 1.6; color: #555;">This is a friendly reminder about your pending payment balance.</p>
                
                <div style="background: white; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #FF9800;">
                    <h3 style="color: #2c3e50; margin-top: 0;">💰 Payment Details:</h3>
                    <p><strong>Doctor:</strong> Dr. ${data.doctorName}</p>
                    <p><strong>Appointment Date:</strong> ${data.formattedDate}</p>
                    <p><strong>Remaining Balance:</strong> ₹${data.remainingAmount}</p>
                    <p><strong>Invoice No:</strong> ${data.invoiceNo}</p>
                </div>
                
                <div style="background: #fff3e0; padding: 15px; border-radius: 8px; margin: 20px 0;">
                    <p style="margin: 0; color: #e65100;"><strong>📝 Action Required:</strong> Please complete your payment to avoid any service interruption.</p>
                </div>
                
                <div style="text-align: center; margin: 30px 0;">
                    <a href="${process.env.FRONTEND_URL || 'http://localhost:3000'}/patient/billings" 
                       style="background: #FF9800; color: white; padding: 15px 30px; text-decoration: none; border-radius: 25px; font-weight: 600; display: inline-block; transition: all 0.3s;">
                        💳 Complete Payment
                    </a>
                </div>
            ` + footerStyle,
            
            appointment_cancelled: baseStyle + headerStyle('#f44336', 'Appointment Cancelled') + contentStyle + `
                <h2 style="color: #2c3e50; margin-bottom: 20px;">Hello ${data.recipientName},</h2>
                <p style="font-size: 16px; line-height: 1.6; color: #555;">
                    ${data.isPatientCancellation ? 
                        `You have cancelled your appointment with Dr. ${data.otherPartyName}.` : 
                        `Dr. ${data.otherPartyName} has cancelled your appointment.`
                    }
                </p>
                
                <div style="background: white; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #f44336;">
                    <h3 style="color: #2c3e50; margin-top: 0;">📅 Cancelled Appointment Details:</h3>
                    <p><strong>Doctor Name:</strong> Dr. ${data.doctorName}</p>
                    <p><strong>Patient Name:</strong> ${data.patientName}</p>
                    <p><strong>Appointment Date:</strong> ${data.appointmentDate}</p>
                    <p><strong>Appointment Time:</strong> ${data.timeSlot}</p>
                    <p><strong>Appointment Reason:</strong> ${data.reason || 'General consultation'}</p>
                    <p><strong>Cancelled By:</strong> ${data.cancelledBy === 'patient' ? 'Patient' : 'Doctor'}</p>
                </div>
                
                ${data.refundAmount > 0 ? `
                <div style="background: #e8f5e8; padding: 15px; border-radius: 8px; margin: 20px 0;">
                    <p style="margin: 0; color: #2e7d32;"><strong>💰 Refund Information:</strong> ₹${data.refundAmount} has been processed to your original payment method. It may take 3-5 business days to reflect.</p>
                </div>
                ` : data.deductionAmount > 0 ? `
                <div style="background: #fff3e0; padding: 15px; border-radius: 8px; margin: 20px 0;">
                    <p style="margin: 0; color: #ef6c00;"><strong>💳 Cancellation Fee:</strong> ₹${data.deductionAmount} has been deducted as per our cancellation policy.</p>
                </div>
                ` : ''}
                
                <div style="text-align: center; margin: 30px 0;">
                    <a href="${process.env.FRONTEND_URL || 'http://localhost:3000'}/patient/bookappointment/${data.doctorId}" 
                       style="background: #4CAF50; color: white; padding: 15px 30px; text-decoration: none; border-radius: 25px; font-weight: 600; display: inline-block; transition: all 0.3s;">
                        📅 Book New Appointment
                    </a>
                </div>
            ` + footerStyle,
            
            refund_receipt: baseStyle + headerStyle('#4CAF50', 'Refund Receipt') + contentStyle + `
                <h2 style="color: #2c3e50; margin-bottom: 20px;">Refund Receipt</h2>
                <p style="font-size: 16px; line-height: 1.6; color: #555;">Your refund has been processed successfully.</p>
                
                <div style="background: white; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #4CAF50;">
                    <h3 style="color: #2c3e50; margin-top: 0;">💰 Refund Details:</h3>
                    <p><strong>Received By:</strong> ${data.patientName}</p>
                    <p><strong>Paid By:</strong> Dr. ${data.doctorName}</p>
                    <p><strong>Amount:</strong> ₹${data.refundAmount} (Total Fees Paid: ₹${data.totalPaid} - Deducted Amount: ₹${data.deductionAmount})</p>
                    <p><strong>Transaction Date & Time:</strong> ${new Date(data.cancellationDate).toLocaleString('en-IN', { 
                        weekday: 'long', 
                        year: 'numeric', 
                        month: 'long', 
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit'
                    })}</p>
                    <p><strong>Original Transaction ID:</strong> ${data.originalTransactionId || 'N/A'}</p>
                    <p><strong>Refund Reference:</strong> ${data.refundTransactionId || 'Processing'}</p>
                </div>
                
                <div style="background: #e8f5e8; padding: 15px; border-radius: 8px; margin: 20px 0;">
                    <p style="margin: 0; color: #2e7d32;"><strong>📝 Note:</strong> The refund will be credited to your original payment method within 5-7 business days.</p>
                </div>
                
                <div style="text-align: center; margin: 30px 0;">
                    <a href="${process.env.FRONTEND_URL || 'http://localhost:3000'}/patient/billings" 
                       style="background: #4CAF50; color: white; padding: 15px 30px; text-decoration: none; border-radius: 25px; font-weight: 600; display: inline-block; transition: all 0.3s;">
                        💳 View Billing History
                    </a>
                </div>
            ` + footerStyle,
            
            appointment_rescheduled: baseStyle + headerStyle('#4CAF50', 'Appointment Rescheduled Successfully!') + contentStyle + `
                <h2 style="color: #2c3e50; margin-bottom: 20px;">Hello ${data.recipientName},</h2>
                <p style="font-size: 16px; line-height: 1.6; color: #555;">Your appointment has been successfully rescheduled!</p>
                
                <div style="background: white; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #4CAF50;">
                    <h3 style="color: #2c3e50; margin-top: 0;">👥 Appointment Details:</h3>
                    <p><strong>Patient Name:</strong> ${data.patientName}</p>
                    <p><strong>Doctor Name:</strong> Dr. ${data.doctorName}</p>
                </div>
                
                <div style="background: #fff3e0; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #FF9800;">
                    <h3 style="color: #2c3e50; margin-top: 0;">📅 Schedule Changes:</h3>
                    <div style="margin: 15px 0;">
                        <div style="background: #ffebee; padding: 15px; border-radius: 5px; margin-bottom: 15px;">
                            <h4 style="color: #d32f2f; margin: 0 0 10px 0;">❌ Earlier Appointment:</h4>
                            <p style="margin: 5px 0;"><strong>Date:</strong> ${data.originalDate}</p>
                            <p style="margin: 5px 0;"><strong>Time:</strong> ${data.originalTimeSlot}</p>
                        </div>
                        <div style="background: #e8f5e8; padding: 15px; border-radius: 5px;">
                            <h4 style="color: #2e7d32; margin: 0 0 10px 0;">✅ New Appointment:</h4>
                            <p style="margin: 5px 0;"><strong>Date:</strong> ${data.newDate}</p>
                            <p style="margin: 5px 0;"><strong>Time:</strong> ${data.newTimeSlot}</p>
                        </div>
                    </div>
                </div>
                
                <div style="background: #e3f2fd; padding: 15px; border-radius: 8px; margin: 20px 0;">
                    <h4 style="color: #1565c0; margin: 0 0 10px 0;">🕒 Reschedule Information:</h4>
                    <p style="margin: 5px 0; color: #1565c0;"><strong>Rescheduled On:</strong> ${data.rescheduledDate}</p>
                    <p style="margin: 5px 0; color: #1565c0;"><strong>Rescheduled At:</strong> ${data.rescheduledTime}</p>
                </div>
                
                <div style="background: #f3e5f5; padding: 15px; border-radius: 8px; margin: 20px 0;">
                    <p style="margin: 0; color: #7b1fa2;"><strong>📝 Important Note:</strong> Please arrive 10 minutes before your new appointment time. This appointment cannot be rescheduled again.</p>
                </div>
                
                <div style="text-align: center; margin: 30px 0;">
                    <a href="${process.env.FRONTEND_URL || 'http://localhost:3000'}/patient/upcomingappointments" 
                       style="background: #4CAF50; color: white; padding: 15px 30px; text-decoration: none; border-radius: 25px; font-weight: 600; display: inline-block; transition: all 0.3s;">
                        📋 View My Appointments
                    </a>
                </div>
            ` + footerStyle
        };
        
        return templates[type] || 'Email template not found';
    }
}

module.exports = NotificationTemplates;
