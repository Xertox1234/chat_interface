import express, { Request, Response } from 'express';
import { AuthMiddleware } from '../middleware/auth';
import { ApiResponse } from '../types/database';
import logger from '../config/logger';

const router = express.Router();

/**
 * POST /api/tts/generate
 * Generate TTS audio for given text
 */
router.post('/generate', AuthMiddleware.optionalAuth, async (req: Request, res: Response) => {
  const { text, voice = 'nova', model = 'tts-1', speed = 1.0 } = req.body;

  try {
    if (!text || typeof text !== 'string' || text.trim().length === 0) {
      return res.status(400).json({
        success: false,
        error: 'Text is required'
      });
    }

    if (text.length > 4000) {
      return res.status(400).json({
        success: false,
        error: 'Text too long (max 4000 characters)'
      });
    }

    logger.info('Generating TTS audio', {
      requestId: req.requestId,
      textLength: text.length,
      voice,
      model
    });

    const ttsService = (await import('../services/ttsService')).default;
    const result = await ttsService.generateSpeech(text, {
      voice: voice as any,
      model: model as any,
      speed
    });

    const filename = result.filePath.split('/').pop();

    const response: ApiResponse = {
      success: true,
      data: {
        filename,
        contentHash: result.contentHash,
        fromCache: result.fromCache,
        fileSize: result.fileSize
      }
    };

    logger.info('TTS audio generated successfully', {
      requestId: req.requestId,
      filename,
      fromCache: result.fromCache,
      fileSize: result.fileSize
    });

    res.json(response);

  } catch (error) {
    const err = error as Error;
    logger.error('TTS generation error:', {
      requestId: req.requestId,
      error: err.message,
      textLength: text?.length,
      stack: err.stack
    });

    const response: ApiResponse = {
      success: false,
      error: 'Failed to generate audio'
    };

    res.status(500).json(response);
  }
});

export default router;