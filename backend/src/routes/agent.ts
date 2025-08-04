import express from 'express';
import { pool } from '../config/database';
import logger from '../config/logger';
import { captureError } from '../config/sentry';
import aiAgentService from '../services/aiAgentService';
import ttsService from '../services/ttsService';

const router = express.Router();

/**
 * Generate AI instruction for a lesson step
 */
router.post('/instruction', async (req, res) => {
  const startTime = Date.now();
  
  try {
    const {
      lessonId,
      stepNumber,
      stepType,
      templateContent,
      userProgress,
      userCode,
      lastError
    } = req.body;

    logger.info('Generating AI instruction', {
      requestId: req.requestId,
      lessonId,
      stepNumber,
      stepType,
      userProgress
    });

    // Get lesson info
    const lessonResult = await pool.query(
      'SELECT title FROM lessons WHERE id = $1',
      [lessonId]
    );

    if (lessonResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: 'Lesson not found'
      });
    }

    const lessonTitle = lessonResult.rows[0].title;

    // Generate AI instruction
    const agentResponse = await aiAgentService.generateStepInstruction({
      lessonTitle,
      stepNumber,
      stepType,
      userProgress,
      templateContent,
      userCode,
      lastError
    });

    // Generate TTS audio for the instruction
    let audioHash = null;
    try {
      const audioResult = await ttsService.generateSpeech(agentResponse.instruction);
      audioHash = audioResult.contentHash;
    } catch (audioError) {
      logger.warn('TTS generation failed, continuing without audio', {
        requestId: req.requestId,
        error: (audioError as Error).message
      });
    }

    const generationTime = Date.now() - startTime;

    logger.info('AI instruction generated successfully', {
      requestId: req.requestId,
      lessonId,
      stepNumber,
      generationTime,
      hasAudio: !!audioHash
    });

    res.json({
      success: true,
      agentResponse: {
        ...agentResponse,
        audioHash
      }
    });

  } catch (error) {
    const err = error as Error;
    const generationTime = Date.now() - startTime;

    logger.error('AI instruction generation failed', {
      requestId: req.requestId,
      error: err.message,
      stack: err.stack,
      generationTime
    });

    captureError(err, {
      context: 'ai_instruction_generation',
      requestId: req.requestId
    });

    res.status(500).json({
      success: false,
      error: 'Failed to generate AI instruction'
    });
  }
});

/**
 * Generate hint for struggling user
 */
router.post('/hint', async (req, res) => {
  try {
    const {
      lessonId,
      stepNumber,
      stepType,
      userCode,
      userStruggle,
      userProgress
    } = req.body;

    logger.info('Generating AI hint', {
      requestId: req.requestId,
      lessonId,
      stepNumber,
      userStruggle
    });

    // Get lesson and step info
    const lessonResult = await pool.query(
      'SELECT title FROM lessons WHERE id = $1',
      [lessonId]
    );

    if (lessonResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: 'Lesson not found'
      });
    }

    const lessonTitle = lessonResult.rows[0].title;

    // Generate hint
    const hint = await aiAgentService.generateHint({
      lessonTitle,
      stepNumber,
      stepType,
      userProgress,
      templateContent: {},
      userCode
    }, userStruggle || 'User requested help');

    logger.info('AI hint generated successfully', {
      requestId: req.requestId,
      lessonId,
      stepNumber,
      hintLength: hint.length
    });

    res.json({
      success: true,
      hint
    });

  } catch (error) {
    const err = error as Error;

    logger.error('AI hint generation failed', {
      requestId: req.requestId,
      error: err.message,
      stack: err.stack
    });

    captureError(err, {
      context: 'ai_hint_generation',
      requestId: req.requestId
    });

    res.status(500).json({
      success: false,
      error: 'Failed to generate hint'
    });
  }
});

/**
 * Generate encouragement based on progress
 */
router.post('/encouragement', async (req, res) => {
  try {
    const {
      lessonId,
      stepNumber,
      stepType,
      userProgress
    } = req.body;

    logger.info('Generating encouragement', {
      requestId: req.requestId,
      lessonId,
      stepNumber,
      userProgress
    });

    // Get lesson info
    const lessonResult = await pool.query(
      'SELECT title FROM lessons WHERE id = $1',
      [lessonId]
    );

    if (lessonResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: 'Lesson not found'
      });
    }

    const lessonTitle = lessonResult.rows[0].title;

    // Generate encouragement
    const encouragement = await aiAgentService.generateEncouragement({
      lessonTitle,
      stepNumber,
      stepType,
      userProgress,
      templateContent: {}
    });

    logger.info('Encouragement generated successfully', {
      requestId: req.requestId,
      lessonId,
      stepNumber
    });

    res.json({
      success: true,
      encouragement
    });

  } catch (error) {
    const err = error as Error;

    logger.error('Encouragement generation failed', {
      requestId: req.requestId,
      error: err.message,
      stack: err.stack
    });

    captureError(err, {
      context: 'ai_encouragement_generation',
      requestId: req.requestId
    });

    res.status(500).json({
      success: false,
      error: 'Failed to generate encouragement'
    });
  }
});

export default router;