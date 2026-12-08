require('dotenv').config();
const express = require('express');
const cors = require('cors');
const connectDB = require('./config/db');
const requestLogger = require('./middleware/requestLogger');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');
const { registerNotificationListeners } = require('./listeners/notificationListener');

const authRoutes = require('./routes/authRoutes');
const hubRoutes = require('./routes/hubRoutes');
const parcelRoutes = require('./routes/parcelRoutes');

const app = express();

// Connect to MongoDB
connectDB();

// Register EventEmitter listeners once at server startup
registerNotificationListeners();

// Global middleware
app.use(
  cors({
    origin: process.env.CLIENT_ORIGIN || '*',
    exposedHeaders: ['X-Cache']
  })
);
app.use(express.json());
app.use(requestLogger);

// Health endpoint
app.get('/api/health', (_req, res) => {
  res.status(200).json({
    success: true,
    service: 'SwiftParcel API',
    status: 'healthy'
  });
});

// Versioned REST API routes
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/hubs', hubRoutes);
app.use('/api/v1/parcels', parcelRoutes);

// 404 and global error handlers
app.use(notFoundHandler);
app.use(errorHandler);

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`[SERVER] SwiftParcel backend listening on port ${PORT}`);
});

