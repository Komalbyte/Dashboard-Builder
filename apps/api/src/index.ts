// Load .env BEFORE any other imports
import dotenv from 'dotenv';
import path from 'path';
dotenv.config({ path: path.resolve(__dirname, '../.env') });

import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { createServer } from 'http';
import { setupSocket } from './socket';
import { errorHandler } from './middleware/errorHandler';

// Routes
import authRoutes from './routes/auth';
import workspaceRoutes from './routes/workspaces';
import dashboardRoutes from './routes/dashboards';
import widgetRoutes from './routes/widgets';
import datasourceRoutes from './routes/datasources';

const app = express();
const httpServer = createServer(app);

// Setup Socket.io
const io = setupSocket(httpServer);

// Middleware
app.use(helmet());
app.use(cors({ origin: process.env.FRONTEND_URL || 'http://localhost:3000', credentials: true }));
app.use(morgan('dev'));
app.use(express.json());

// Health check
app.get('/health', (_, res) => res.status(200).json({ status: 'ok' }));

// API Routes
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/workspaces', workspaceRoutes);
app.use('/api/v1/dashboards', dashboardRoutes);
app.use('/api/v1/widgets', widgetRoutes);
app.use('/api/v1/datasources', datasourceRoutes);

// Error handler
app.use(errorHandler);

const PORT = process.env.PORT || 4000;
httpServer.listen(PORT, () => {
  console.log(`API running on http://localhost:${PORT}`);
});

export { app, httpServer, io };
