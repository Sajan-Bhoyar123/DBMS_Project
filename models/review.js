const mongoose = require("mongoose");
const Schema = mongoose.Schema;

const reviewSchema = new Schema({
    doctorId: {
        type: Schema.Types.ObjectId,
        ref: "Doctor",
        required: true
    },
    patientId: {
        type: Schema.Types.ObjectId,
        ref: "Patient",
        required: true
    },
    type: {
        type: String,
        enum: ['like', 'comment'],
        required: true
    },
    // For comments
    comment: {
        type: String,
        trim: true
    },
    rating: {
        type: Number,
        min: 1,
        max: 5
    },
    // For likes
    isLiked: {
        type: Boolean,
        default: false
    }
}, {
    timestamps: true
});

// Compound index to ensure one like per patient per doctor
reviewSchema.index({ doctorId: 1, patientId: 1, type: 1 }, { 
    unique: true,
    partialFilterExpression: { type: 'like' }
});

// Index for efficient querying
reviewSchema.index({ doctorId: 1, type: 1 });
reviewSchema.index({ doctorId: 1, createdAt: -1 });

module.exports = mongoose.model("Review", reviewSchema);
