const crypto = require('crypto');
const mongoose = require('mongoose');
const Parcel = require('../models/Parcel');
const Hub = require('../models/Hub');
const Customer = require('../models/Customer');
const parcelEvents = require('../events/parcelEvents');

const ALLOWED_TRANSITIONS = {
  booked: ['in-transit'],
  'in-transit': ['out-for-delivery'],
  'out-for-delivery': ['delivered'],
  delivered: [],
  cancelled: []
};

/**
 * Generates a unique SwiftParcel tracking ID, e.g. SP-20261208-A1B2C3.
 */
const generateTrackingId = () => {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randomPart = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `SP-${datePart}-${randomPart}`;
};

/**
 * Server-side charge calculation rounded to nearest rupee.
 * Standard: 50 + (20 * weightKg)
 * Express: (50 + 20 * weightKg) * 1.5
 */
const calculateParcelCharge = (weightKg, serviceType) => {
  const base = 50 + 20 * weightKg;
  const total = serviceType === 'express' ? base * 1.5 : base;
  return Math.round(total);
};

/**
 * Helper to look up a parcel by MongoDB ObjectId or trackingId.
 */
const findParcelByIdOrTracking = async (idOrTracking) => {
  if (mongoose.Types.ObjectId.isValid(idOrTracking)) {
    const byId = await Parcel.findById(idOrTracking);
    if (byId) return byId;
  }
  return Parcel.findOne({ trackingId: idOrTracking });
};

/**
 * POST /api/v1/parcels
 * Books a new parcel for the authenticated customer.
 */
const bookParcel = async (req, res, next) => {
  try {
    const { originHubId, destinationCity, weightKg, serviceType = 'standard' } = req.body;

    const hub = await Hub.findById(originHubId);
    if (!hub) {
      return res.status(404).json({
        success: false,
        message: 'Selected origin hub was not found.'
      });
    }

    if (!hub.isOperational) {
      return res.status(400).json({
        success: false,
        message: `Origin hub "${hub.name}" is currently non-operational.`
      });
    }

    const numericWeight = Number(weightKg);
    const charge = calculateParcelCharge(numericWeight, serviceType);
    const trackingId = generateTrackingId();

    const parcel = await Parcel.create({
      trackingId,
      customerId: req.user.id,
      originHubId: hub._id,
      destinationCity: destinationCity.trim(),
      weightKg: numericWeight,
      serviceType,
      charge,
      status: 'booked'
    });

    await parcel.populate('originHubId', 'name city');

    const customer = await Customer.findById(req.user.id).select('email').lean();

    // Emit domain event asynchronously so HTTP 201 returns immediately
    parcelEvents.emit('parcel-booked', {
      trackingId: parcel.trackingId,
      destinationCity: parcel.destinationCity,
      email: customer ? customer.email : ''
    });

    return res.status(201).json({
      success: true,
      message: 'Parcel booked successfully.',
      parcel
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * GET /api/v1/parcels
 * Lists all parcels newest-first for authorized operations agents.
 */
const getAllParcels = async (_req, res, next) => {
  try {
    const parcels = await Parcel.find()
      .populate('originHubId', 'name city')
      .populate('customerId', 'name email')
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: parcels.length,
      parcels
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * GET /api/v1/parcels/my
 * Lists authenticated customer's parcels newest-first with originHubId populated.
 */
const getMyParcels = async (req, res, next) => {
  try {
    const parcels = await Parcel.find({ customerId: req.user.id })
      .populate('originHubId', 'name city')
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: parcels.length,
      parcels
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * PATCH /api/v1/parcels/:id/cancel
 * Cancels a parcel if owned by the requesting user and currently 'booked'.
 */
const cancelParcel = async (req, res, next) => {
  try {
    const parcel = await findParcelByIdOrTracking(req.params.id);

    if (!parcel) {
      return res.status(404).json({
        success: false,
        message: 'Parcel not found.'
      });
    }

    if (parcel.customerId.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'You are not authorized to cancel this parcel.'
      });
    }

    if (parcel.status !== 'booked') {
      return res.status(409).json({
        success: false,
        message: `Cannot cancel parcel with status "${parcel.status}". Only booked parcels can be cancelled.`
      });
    }

    parcel.status = 'cancelled';
    await parcel.save();
    await parcel.populate('originHubId', 'name city');

    return res.status(200).json({
      success: true,
      message: 'Parcel cancelled successfully.',
      parcel
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * PATCH /api/v1/parcels/:id/status
 * Advances parcel status along forward-only transitions — agent only.
 */
const updateParcelStatus = async (req, res, next) => {
  try {
    const { status } = req.body;

    if (!status) {
      return res.status(400).json({
        success: false,
        message: 'New status is required.'
      });
    }

    const parcel = await findParcelByIdOrTracking(req.params.id);

    if (!parcel) {
      return res.status(404).json({
        success: false,
        message: 'Parcel not found.'
      });
    }

    const allowedNext = ALLOWED_TRANSITIONS[parcel.status] || [];
    if (!allowedNext.includes(status)) {
      return res.status(409).json({
        success: false,
        message: `Invalid status transition from "${parcel.status}" to "${status}". Allowed next status: ${
          allowedNext.length > 0 ? allowedNext.join(', ') : 'none'
        }.`
      });
    }

    parcel.status = status;
    await parcel.save();
    await parcel.populate('originHubId', 'name city');

    return res.status(200).json({
      success: true,
      message: `Parcel status updated to "${status}".`,
      parcel
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  bookParcel,
  getAllParcels,
  getMyParcels,
  cancelParcel,
  updateParcelStatus
};

