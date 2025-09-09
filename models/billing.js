const mongoose = require("mongoose");
const Schema = mongoose.Schema;

const billingSchema = new Schema({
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
    appointmentId: {
        type: Schema.Types.ObjectId,
        ref: "Appointment",
        required: false // Optional for backward compatibility
    },
    invoiceNo: {
        type: String,
        required: true,
        unique: true
    },
    date: {
        type: Date,
        required: true,
        default: Date.now
    },
    appointmentDate: {
        type: Date,
        required: false // Store the actual appointment date
    },
    timeSlot: {
        type: String,
        required: false // Store the appointment time slot
    },
    amount: {
        type: Number,
        required: true
    },
    advanceAmount: {
        type: Number,
        default: 0 // Amount paid as advance
    },
    remainingAmount: {
        type: Number,
        default: 0 // Amount remaining to be paid
    },
    advancePercentage: {
        type: Number,
        default: 60, // Default 60% advance
        min: 0,
        max: 100
    },
    reason: {
        type: String, // e.g., "Consultation", "Surgery", "Lab Test"
        required: true
    },
    attachments: {
        type: [String], // Array of file paths for uploaded bills (PDFs, images)
        default: []
    },
    status: {
        type: String,
        enum: ["pending", "advance_paid", "fully_paid", "due"], // Enhanced billing status
        default: "pending"
    },
    paymentHistory: [{
        amount: { type: Number, required: true },
        paymentType: { 
            type: String, 
            enum: ["advance", "remaining", "full"], 
            required: true 
        },
        transactionId: { type: String },
        paymentDate: { type: Date, default: Date.now },
        paymentMethod: { 
            type: String, 
            enum: ["cash", "card", "UPI", "insurance"],
            required: true 
        }
    }],
    paymentMethod: {
        type: String,
        enum: ["cash", "card", "UPI", "insurance"], // Payment method options
        required: true
    },
    createdAt: {
        type: Date,
        default: Date.now
    }
});

// Helper methods for partial payment calculations
billingSchema.methods.calculateAdvanceAmount = function() {
    return Math.round((this.amount * this.advancePercentage) / 100);
};

billingSchema.methods.calculateRemainingAmount = function() {
    return this.amount - this.advanceAmount;
};

billingSchema.methods.updatePaymentStatus = function() {
    if (this.advanceAmount >= this.amount) {
        this.status = "fully_paid";
        this.remainingAmount = 0;
    } else if (this.advanceAmount > 0) {
        this.status = "advance_paid";
        this.remainingAmount = this.amount - this.advanceAmount;
    } else {
        this.status = "pending";
        this.remainingAmount = this.amount;
    }
};

billingSchema.methods.addPayment = function(paymentData) {
    const { amount, paymentType, transactionId, paymentMethod } = paymentData;
    
    // Add to payment history
    this.paymentHistory.push({
        amount,
        paymentType,
        transactionId,
        paymentMethod,
        paymentDate: new Date()
    });
    
    // Update advance amount based on payment type
    if (paymentType === "advance" || paymentType === "full") {
        this.advanceAmount += amount;
    }
    
    // Update payment status
    this.updatePaymentStatus();
};

module.exports = mongoose.model("Billing", billingSchema);
