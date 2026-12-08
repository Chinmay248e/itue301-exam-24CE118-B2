const mongoose = require('mongoose');

/**
 * Validates parcel creation payload before reaching parcelController.
 */
const validateParcel = (req, res, next) => {
  const { originHubId, destinationCity, weightKg, serviceType } = req.body;
  const errors = [];

  if (!originHubId || !mongoose.Types.ObjectId.isValid(originHubId)) {
    errors.push('A valid originHubId is required.');
  }

  if (typeof destinationCity !== 'string' || destinationCity.trim().length < 2) {
    errors.push('destinationCity must be at least 2 characters.');
  }

  const weight = Number(weightKg);
  if (weightKg === undefined || weightKg === null || Number.isNaN(weight) || weight < 0.1 || weight > 100) {
    errors.push('weightKg must be a number between 0.1 and 100.');
  }

  if (serviceType !== undefined && !['standard', 'express'].includes(serviceType)) {
    errors.push('serviceType must be either "standard" or "express".');
  }

  if (errors.length > 0) {
    return res.status(400).json({
      success: false,
      message: errors[0],
      errors
    });
  }

  return next();
};

module.exports = validateParcel;

