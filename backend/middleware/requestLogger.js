/**
 * Global request logger middleware using res.on('finish').
 * Ensures the HTTP log is emitted as soon as the response finishes,
 * before any background async listeners complete.
 */
const requestLogger = (req, res, next) => {
  const startTime = Date.now();

  res.on('finish', () => {
    const durationMs = Date.now() - startTime;
    const timestamp = new Date().toISOString();
    console.log(
      `[REQ] ${timestamp} ${req.method} ${req.originalUrl} ${res.statusCode} - ${durationMs}ms`
    );
  });

  next();
};

module.exports = requestLogger;

