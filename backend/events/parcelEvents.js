const EventEmitter = require('events');

/**
 * Custom EventEmitter class for SwiftParcel domain events.
 */
class ParcelEventEmitter extends EventEmitter {}

// Export a single shared instance across the application
const parcelEvents = new ParcelEventEmitter();

module.exports = parcelEvents;

