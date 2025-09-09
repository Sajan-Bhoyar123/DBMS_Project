const mongoose = require("mongoose");
const Schema = mongoose.Schema;

const appointmentSchema = new Schema({
    patientId: {
        type: Schema.Types.ObjectId,
        ref: "Patient",
        required: true
    },
    doctorId: {
        type: Schema.Types.ObjectId,
        ref: "Doctor",
        required: true
    },
    date: {
        type: Date,
        required: true
    },
    timeSlot: {
        type: String,
        required: true
    },
    status: {
        type: String,
        enum: ["pending", "confirmed", "rejected", "completed", "cancelled", "cancelled_by_patient", "cancelled_by_doctor", "rescheduled", "not_done"],
        default: "pending"
    },
    action: {
        type: String,
        default: ""
    },
    reason: {
        type: String,
        required: true
    },
    notes: {
        type: String
    },
    disease: {
        type: String
    },
    summary: {
        type: String
    },
    attachments: {
        type: [String],
        default: []
    },
    statusUpdatedAt: {
        type: Date,
        default: null
    },
    // Payment tracking for refunds
    paidAmount: {
        type: Number,
        default: 0
    },
    paymentStatus: {
        type: String,
        enum: ["pending", "partial", "paid"],
        default: "pending"
    },
    transactionId: {
        type: String,
        default: null
    },
    paymentType: {
        type: String,
        enum: ["advance", "full", "remaining"],
        default: undefined
    },
    // Reschedule tracking
    originalDate: {
        type: Date,
        default: null
    },
    originalTimeSlot: {
        type: String,
        default: null
    },
    rescheduleCount: {
        type: Number,
        default: 0
    },
    rescheduleHistory: [{
        fromDate: Date,
        fromTimeSlot: String,
        toDate: Date,
        toTimeSlot: String,
        rescheduledAt: { type: Date, default: Date.now },
        reason: String
    }],
    // Cancellation tracking
    cancellationReason: {
        type: String,
        default: null
    },
    cancelledBy: {
        type: String,
        enum: ["patient", "doctor", "system"],
        default: undefined
    },
    cancelledAt: {
        type: Date,
        default: null
    },
    refundDetails: {
        refundAmount: { type: Number, default: 0 },
        deductionAmount: { type: Number, default: 0 },
        refundPercentage: { type: Number, default: 0 },
        refundId: { type: String, default: null },
        refundStatus: { 
            type: String, 
            enum: ["pending", "processed", "failed", "not_applicable"],
            default: "not_applicable"
        }
    },
    cancellationMessage: {
        type: String,
        default: null
    },
    // Track if appointment has been rescheduled
    isRescheduled: {
        type: Boolean,
        default: false
    }
}, { timestamps: true }); 

module.exports = mongoose.model("Appointment", appointmentSchema);
