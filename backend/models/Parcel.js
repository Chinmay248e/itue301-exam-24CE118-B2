const mongoose = require('mongoose');

const parcelSchema = new mongoose.Schema(
  {
    trackingId: {
      type: String,
      required: [true, 'Tracking ID is required'],
      unique: true,
      trim: true
    },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      required: [true, 'Customer ID is required']
    },
    originHubId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Hub',
      required: [true, 'Origin hub is required']
    },
    destinationCity: {
      type: String,
      required: [true, 'Destination city is required'],
      trim: true,
      minlength: [2, 'Destination city must be at least 2 characters']
    },
    weightKg: {
      type: Number,
      required: [true, 'Weight in kg is required'],
      min: [0.1, 'Weight must be at least 0.1 kg'],
      max: [100, 'Weight cannot exceed 100 kg']
    },
    serviceType: {
      type: String,
      enum: {
        values: ['standard', 'express'],
        message: 'Service type must be either standard or express'
      },
      default: 'standard',
      required: true
    },
    charge: {
      type: Number,
      required: [true, 'Charge is required'],
      min: [0, 'Charge cannot be negative']
    },
    status: {
      type: String,
      enum: {
        values: ['booked', 'in-transit', 'out-for-delivery', 'delivered', 'cancelled'],
        message: 'Invalid parcel status'
      },
      default: 'booked'
    }
  },
  {
    timestamps: true
  }
);

// Compound index for fast newest-first lookup of a customer's parcels
parcelSchema.index({ customerId: 1, createdAt: -1 });

module.exports = mongoose.model('Parcel', parcelSchema);

