# Appointment Cancellation and Reschedule System

## Overview
This document outlines the comprehensive appointment cancellation and rescheduling system implemented for the Aarogyam healthcare platform with Razorpay refund integration.

## System Features

### 1. Payment Structure
- **60% Advance Payment**: Auto-confirmed appointments, reschedule allowed up to 24 hours before
- **100% Full Payment**: Auto-confirmed appointments, cancellation with partial refunds allowed

### 2. Cancellation Rules

#### Patient Cancellation Rules:
- **60% Payment**: No cancellation allowed, only reschedule (up to 24 hours before appointment)
- **100% Payment**: Cancellation allowed with time-based refunds:
  - 3+ days before: 80% refund (20% deduction)
  - 2 days before: 60% refund (40% deduction)  
  - 1 day before: 40% refund (60% deduction)
  - Same day: No refund (100% deduction)

#### Doctor Cancellation Rules:
- **Full refund (100%)** regardless of timing
- Automatic Razorpay refund processing

### 3. Reschedule Rules
- Only available for 60% advance payment appointments
- Must reschedule at least 24 hours before original appointment
- Can reschedule up to 3 times maximum
- New slot must be available and in the future

## Technical Implementation

### Backend Components

#### 1. Enhanced Models
- **Appointment Model** (`models/appointment.js`):
  - Added payment tracking fields: `paidAmount`, `paymentStatus`, `transactionId`, `paymentType`
  - Added cancellation tracking: `cancelledBy`, `cancellationReason`, `cancelledAt`
  - Added reschedule tracking: `rescheduleCount`, `rescheduleHistory`
  - Added refund tracking: `refundDetails`

#### 2. Utility Services
- **Refund Service** (`utils/refundService.js`):
  - Calculates refund amounts based on timing and payment rules
  - Processes Razorpay refunds automatically
  - Handles cancellation with proper status updates
  - Validates eligibility for cancellation

- **Reschedule Service** (`utils/rescheduleService.js`):
  - Validates reschedule eligibility (24-hour rule, max 3 times)
  - Checks slot availability for new date/time
  - Updates appointment with new schedule
  - Maintains reschedule history

#### 3. Enhanced Controllers
- **Patient Controller** (`controllers/patient.js`):
  - `cancelAppointmentWithRefund()`: Handles patient cancellation with refund rules
  - `rescheduleAppointment()`: Handles appointment rescheduling
  - `getAppointmentOptions()`: Returns available actions for each appointment

- **Doctor Controller** (`controllers/doctor.js`):
  - `cancelAppointmentWithRefund()`: Handles doctor cancellation with full refund

#### 4. Notification System
- **Enhanced Notification Service** (`utils/notificationService.js`):
  - `sendCancellationNotifications()`: Sends cancellation emails/SMS with refund info
  - `sendRescheduleNotifications()`: Sends reschedule confirmation emails/SMS

- **Email Templates** (`utils/notificationTemplates.js`):
  - Professional cancellation email templates with refund details
  - Reschedule email templates showing old vs new schedule

- **SMS Templates**:
  - Concise cancellation SMS with refund amounts
  - Reschedule SMS with new appointment details

### Frontend Components

#### 1. Dynamic UI (`views/patient/appointments/upcomingappointments.ejs`)
- **Smart Button Display**: 
  - Fetches appointment options from backend API
  - Shows/hides Cancel and Reschedule buttons based on eligibility
  - Displays reason when actions are not available

- **Enhanced Modals**:
  - **Cancel Modal**: Shows refund information before confirmation
  - **Reschedule Modal**: Date picker with available time slots

- **Real-time Validation**:
  - Prevents past date selection for reschedule
  - Loads available slots dynamically based on selected date
  - Shows refund calculations before cancellation

#### 2. API Endpoints
- `GET /patient/appointment-options/:id`: Returns cancellation/reschedule eligibility
- `POST /patient/cancel-appointment/:id`: Processes patient cancellation
- `POST /patient/reschedule-appointment/:id`: Processes appointment reschedule
- `POST /doctor/cancel-appointment/:id`: Processes doctor cancellation

## Business Logic Flow

### Cancellation Flow
1. Patient clicks "Cancel" button
2. System fetches appointment options via API
3. If eligible, shows modal with refund calculation
4. On confirmation, processes cancellation:
   - Calculates refund amount based on timing
   - Processes Razorpay refund if applicable
   - Updates appointment status
   - Sends notifications to both parties

### Reschedule Flow
1. Patient clicks "Reschedule" button (only for 60% payments)
2. System validates eligibility (24-hour rule, max reschedules)
3. Shows modal with date picker and time slots
4. On date selection, loads available slots from doctor
5. On confirmation, processes reschedule:
   - Validates new slot availability
   - Updates appointment with new schedule
   - Adds entry to reschedule history
   - Sends notifications to both parties

## Security & Validation

### Time-based Validation
- All time calculations use server-side validation
- Prevents manipulation of client-side time
- Proper timezone handling for appointment dates

### Payment Validation
- Verifies payment amounts and transaction IDs
- Ensures refund amounts don't exceed paid amounts
- Validates Razorpay transaction status before processing refunds

### Authorization
- Patients can only cancel/reschedule their own appointments
- Doctors can only cancel appointments assigned to them
- Proper middleware authentication on all endpoints

## Error Handling

### Graceful Degradation
- UI shows appropriate messages when API calls fail
- Fallback to basic functionality if advanced features unavailable
- Proper error logging for debugging

### User Feedback
- Clear success/error messages for all operations
- Detailed refund information in cancellation confirmations
- Real-time validation feedback in forms

## Testing Scenarios

### Test Cases to Verify:
1. **60% Payment Appointments**:
   - ✅ Can reschedule up to 24 hours before
   - ✅ Cannot cancel (only reschedule option shown)
   - ✅ Cannot reschedule within 24 hours
   - ✅ Cannot reschedule more than 3 times

2. **100% Payment Appointments**:
   - ✅ Can cancel with appropriate refund based on timing
   - ✅ Cannot reschedule (only cancel option shown)
   - ✅ Refund calculations match business rules

3. **Doctor Cancellations**:
   - ✅ Always get full refund regardless of timing
   - ✅ Proper notifications sent to patients

4. **Edge Cases**:
   - ✅ Past appointments show no actions
   - ✅ Already cancelled appointments show no actions
   - ✅ Proper handling of failed Razorpay refunds

## Environment Variables Required
```
RZP_KEY_ID=your_razorpay_key_id
RZP_KEY_SECRET=your_razorpay_key_secret
EMAIL_SERVICE=gmail
EMAIL_USER=your_email@gmail.com
EMAIL_PASSWORD=your_app_password
TWILIO_ACCOUNT_SID=your_twilio_sid
TWILIO_AUTH_TOKEN=your_twilio_token
TWILIO_PHONE_NUMBER=your_twilio_number
```

## Deployment Notes
- Ensure all environment variables are set
- Test Razorpay refund functionality in sandbox mode first
- Verify email/SMS notifications are working
- Monitor refund processing logs for any failures

## Future Enhancements
- Add refund status tracking dashboard
- Implement automatic refund retry mechanism
- Add analytics for cancellation patterns
- Consider implementing cancellation fees for frequent cancellers
