const NodeCache = require('node-cache');
const Hub = require('../models/Hub');

const HUB_CACHE_KEY = 'hubs:all';
const hubCache = new NodeCache({ stdTTL: 60 });

/**
 * GET /api/v1/hubs
 * Returns all courier hubs, served from node-cache (TTL 60s) when available.
 */
const getHubs = async (_req, res, next) => {
  try {
    const cachedHubs = hubCache.get(HUB_CACHE_KEY);

    if (cachedHubs) {
      res.set('X-Cache', 'HIT');
      return res.status(200).json({
        success: true,
        count: cachedHubs.length,
        hubs: cachedHubs
      });
    }

    const hubs = await Hub.find().sort({ name: 1 }).lean();
    hubCache.set(HUB_CACHE_KEY, hubs, 60);

    res.set('X-Cache', 'MISS');
    return res.status(200).json({
      success: true,
      count: hubs.length,
      hubs
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * PATCH /api/v1/hubs/:id
 * Updates hub properties (e.g., isOperational) — agent only.
 * Invalidates the hubs:all cache entry.
 */
const updateHub = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { name, city, pincode, isOperational } = req.body;

    const updates = {};
    if (name !== undefined) updates.name = name;
    if (city !== undefined) updates.city = city;
    if (pincode !== undefined) updates.pincode = pincode;
    if (isOperational !== undefined) {
      if (typeof isOperational !== 'boolean') {
        return res.status(400).json({
          success: false,
          message: 'isOperational must be a boolean.'
        });
      }
      updates.isOperational = isOperational;
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        success: false,
        message: 'At least one hub field must be provided for update.'
      });
    }

    const updatedHub = await Hub.findByIdAndUpdate(
      id,
      { $set: updates },
      { new: true, runValidators: true }
    );

    if (!updatedHub) {
      return res.status(404).json({
        success: false,
        message: 'Hub not found.'
      });
    }

    // Invalidate cached hub list so the next GET fetches fresh data from MongoDB
    hubCache.del(HUB_CACHE_KEY);

    return res.status(200).json({
      success: true,
      message: 'Hub updated successfully.',
      hub: updatedHub
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  getHubs,
  updateHub,
  hubCache
};

