const parcelEvents = require('../events/parcelEvents');

let isRegistered = false;

/**
 * Simulates an asynchronous 2-second SMS notification when a parcel is booked.
 * Registered once at server startup.
 */
const registerNotificationListeners = () => {
  if (isRegistered) {
    return;
  }

  parcelEvents.on('parcel-booked', async (payload) => {
    const startTime = new Date().toISOString();
    try {
      const { trackingId, destinationCity, email } = payload || {};
      console.log(
        `[NOTIFY] start ${startTime} | SMS queued for ${email || 'customer'} | trackingId=${trackingId} | destination=${destinationCity}`
      );

      // Simulate 2-second external SMS gateway latency without blocking the HTTP response
      await new Promise((resolve) => setTimeout(resolve, 2000));

      const doneTime = new Date().toISOString();
      console.log(
        `[NOTIFY] done ${doneTime} | SMS delivered for trackingId=${trackingId}`
      );
    } catch (error) {
      console.error(`[NOTIFY] error ${new Date().toISOString()}:`, error.message);
    }
  });

  isRegistered = true;
};

module.exports = { registerNotificationListeners };

