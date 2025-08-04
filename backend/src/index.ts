import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import dotenv from 'dotenv';
import { testConnection } from './config/database';
import { initSentry, Sentry } from './config/sentry';
import { env } from './config/environment';
import logger from './config/logger';
import requestIdMiddleware from './middleware/requestId';
import requestLoggingMiddleware from './middleware/requestLogging';
import { apiRateLimit } from './middleware/rateLimiting';
import { csrfProtection, csrfTokenEndpoint } from './middleware/csrf';
import { errorHandler, notFoundHandler } from './utils/errorHandling';
import authRoutes from './routes/auth';
import courseRoutes from './routes/courses';
import lessonRoutes from './routes/lessons';
import agentRoutes from './routes/agent';
import ttsRoutes from './routes/tts';
import aiGenerationRoutes from './routes/aiGeneration';
import adminRoutes from './routes/admin';

// Load environment variables
dotenv.config();

// Initialize Sentry early
initSentry();

const app = express();
const PORT = env.PORT;

// Middleware
app.use(requestIdMiddleware);

// Enhanced security headers
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "https:"],
      connectSrc: ["'self'"],
      fontSrc: ["'self'"],
      objectSrc: ["'none'"],
      mediaSrc: ["'self'"],
      frameSrc: ["'none'"],
      baseUri: ["'self'"],
      formAction: ["'self'"]
    },
  },
  crossOriginEmbedderPolicy: false,
  hsts: {
    maxAge: 31536000,
    includeSubDomains: true,
    preload: true
  }
}));

app.use(cors({
  origin: env.ALLOWED_ORIGINS,
  credentials: env.CORS_CREDENTIALS,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'X-CSRF-Token'],
  exposedHeaders: ['X-Request-ID']
}));
app.use(morgan('combined'));
app.use(requestLoggingMiddleware);

// Rate limiting
app.use('/api', apiRateLimit);

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    message: 'Learning Platform API is running',
    timestamp: new Date().toISOString()
  });
});

// CSRF token endpoint - must be before CSRF protection middleware
app.get('/api/csrf-token', csrfTokenEndpoint);

// Auth routes - must be before CSRF protection middleware
app.use('/api/auth', authRoutes);

// Apply CSRF protection to all other API routes
app.use('/api', csrfProtection);

// Audio serving endpoint with enhanced security
app.get('/api/audio/:filename', async (req, res) => {
  try {
    const { filename } = req.params;
    const clientIP = req.ip || req.connection.remoteAddress;
    
    // Enhanced filename validation (stricter regex)
    if (!/^[a-fA-F0-9]{32,64}\.mp3$/.test(filename)) {
      logger.warn('Audio endpoint: Invalid filename format', {
        requestId: req.requestId,
        filename,
        clientIP,
        userAgent: req.get('User-Agent')
      });
      return res.status(400).json({ error: 'Invalid filename format' });
    }
    
    // Additional length check
    if (filename.length > 70) { // hash (up to 64) + '.mp3' (4) + buffer
      logger.warn('Audio endpoint: Filename too long', {
        requestId: req.requestId,
        filename,
        length: filename.length,
        clientIP
      });
      return res.status(400).json({ error: 'Invalid filename' });
    }

    const ttsService = (await import('./services/ttsService')).default;
    const audioBuffer = await ttsService.getAudioFile(filename);
    
    if (!audioBuffer) {
      logger.warn('Audio endpoint: File not found', {
        requestId: req.requestId,
        filename,
        clientIP
      });
      return res.status(404).json({ error: 'Audio file not found' });
    }

    // Security headers for audio content
    res.set({
      'Content-Type': 'audio/mpeg',
      'Content-Length': audioBuffer.length.toString(),
      'Cache-Control': 'public, max-age=86400', // Cache for 24 hours
      'Accept-Ranges': 'bytes',
      'X-Content-Type-Options': 'nosniff',
      'Content-Disposition': `inline; filename="${filename}"`,
      'Referrer-Policy': 'strict-origin-when-cross-origin'
    });

    res.send(audioBuffer);

    logger.info('Audio file served', {
      requestId: req.requestId,
      filename,
      size: audioBuffer.length,
      clientIP
    });

  } catch (error) {
    const err = error as Error;
    logger.error('Audio serving error:', {
      requestId: req.requestId,
      error: err.message,
      filename: req.params.filename
    });
    
    res.status(500).json({ error: 'Failed to serve audio file' });
  }
});

// API routes (auth routes already mounted above before CSRF protection)
app.use('/api/courses', courseRoutes);
app.use('/api/lessons', lessonRoutes);
app.use('/api/agent', agentRoutes);
app.use('/api/tts', ttsRoutes);
app.use('/api/ai-generation', aiGenerationRoutes);
app.use('/api/admin', adminRoutes);

app.get('/api', (req, res) => {
  res.json({ 
    message: 'Welcome to the Learning Platform API',
    version: '1.0.0',
    endpoints: {
      health: '/health',
      auth: '/api/auth',
      courses: '/api/courses',
      lessons: '/api/lessons',
      agent: '/api/agent',
      tts: '/api/tts',
      aiGeneration: '/api/ai-generation',
      admin: '/api/admin',
      api: '/api'
    }
  });
});

// 404 handler
app.use('*', notFoundHandler);

// Global error handler
app.use(errorHandler);

app.listen(PORT, '0.0.0.0', async () => {
  logger.info('Server starting', {
    port: PORT,
    environment: env.NODE_ENV,
    version: '1.0.0'
  });
  
  // Test database connection
  const dbConnected = await testConnection();
  if (!dbConnected) {
    logger.error('Database connection failed', {
      message: 'Server started but database connection failed'
    });
  } else {
    logger.info('Database connection successful');
  }
  
  logger.info('Learning Platform API ready', {
    url: `http://localhost:${PORT}`,
    endpoints: ['/health', '/api/auth', '/api/courses', '/api/lessons']
  });
});