import OpenAI from 'openai';
import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import { pool } from '../config/database';
import logger from '../config/logger';
import { captureError } from '../config/sentry';

interface TTSOptions {
  voice?: 'alloy' | 'echo' | 'fable' | 'onyx' | 'nova' | 'shimmer';
  model?: 'tts-1' | 'tts-1-hd';
  speed?: number;
}

interface CachedAudio {
  id: number;
  contentHash: string;
  filePath: string;
  fileSize: number;
  durationSeconds?: number;
  voiceModel: string;
}

class TTSService {
  private openai: OpenAI;
  private audioDir: string;

  constructor() {
    if (!process.env.OPENAI_API_KEY) {
      console.warn('OPENAI_API_KEY not configured - TTS will be disabled');
      this.openai = null as any;
    } else {
      this.openai = new OpenAI({
        apiKey: process.env.OPENAI_API_KEY,
        timeout: 120000, // 2 minutes timeout
      });
    }

    this.audioDir = process.env.AUDIO_CACHE_DIR || 'uploads/audio';
    this.ensureAudioDirectoryExists();
  }

  /**
   * Generate or retrieve cached TTS audio for given text
   */
  async generateSpeech(text: string, options: TTSOptions = {}): Promise<{
    filePath: string;
    contentHash: string;
    fromCache: boolean;
    fileSize: number;
  }> {
    const startTime = Date.now();
    
    try {
      // Generate content hash for caching
      const contentHash = this.generateContentHash(text, options);
      
      // Check if audio is already cached
      const cachedAudio = await this.getCachedAudio(contentHash);
      if (cachedAudio) {
        await this.updateAccessCount(contentHash);
        
        logger.info('TTS audio served from cache', {
          contentHash,
          filePath: cachedAudio.filePath,
          fileSize: cachedAudio.fileSize,
          textLength: text.length
        });

        return {
          filePath: cachedAudio.filePath,
          contentHash,
          fromCache: true,
          fileSize: cachedAudio.fileSize
        };
      }

      // Generate new audio
      const voice = options.voice || (process.env.OPENAI_TTS_VOICE as any) || 'alloy';
      const model = options.model || (process.env.OPENAI_TTS_MODEL as any) || 'tts-1';

      const response = await this.openai.audio.speech.create({
        model,
        voice,
        input: text,
        speed: options.speed || 1.0,
      });

      // Save audio file
      const fileName = `${contentHash}.mp3`;
      const filePath = path.join(this.audioDir, fileName);
      const buffer = Buffer.from(await response.arrayBuffer());
      
      await fs.writeFile(filePath, buffer);
      const fileSize = buffer.length;

      // Cache in database
      await this.cacheAudioFile({
        contentHash,
        filePath: fileName, // Store relative path
        fileSize,
        voiceModel: `${model}:${voice}`,
        contentPreview: text.substring(0, 100)
      });

      const generationTime = Date.now() - startTime;

      logger.info('TTS audio generated and cached', {
        contentHash,
        filePath: fileName,
        fileSize,
        textLength: text.length,
        voice,
        model,
        generationTime
      });

      return {
        filePath: fileName,
        contentHash,
        fromCache: false,
        fileSize
      };

    } catch (error) {
      const err = error as Error;
      const generationTime = Date.now() - startTime;

      logger.error('TTS generation failed', {
        error: err.message,
        stack: err.stack,
        textLength: text.length,
        options,
        generationTime
      });

      captureError(err, {
        context: 'tts_generation',
        textLength: text.length,
        options
      });

      throw new Error(`TTS generation failed: ${err.message}`);
    }
  }

  /**
   * Get TTS audio for lesson step instruction
   */
  async getStepAudio(stepId: number, instruction: string, options: TTSOptions = {}): Promise<string> {
    try {
      const result = await this.generateSpeech(instruction, options);
      
      // Update step with audio hash for quick reference
      await pool.query(
        'UPDATE lesson_steps SET audio_content_hash = $1 WHERE id = $2',
        [result.contentHash, stepId]
      );

      return result.filePath;

    } catch (error) {
      const err = error as Error;
      logger.error('Failed to get step audio', {
        error: err.message,
        stepId,
        instructionLength: instruction.length
      });
      throw err;
    }
  }

  /**
   * Validate filename to prevent path traversal attacks
   */
  private validateFileName(fileName: string): boolean {
    // Allow only alphanumeric characters, hyphens, underscores, and a single period for extension
    const safeFileNameRegex = /^[a-fA-F0-9]+\.mp3$/;
    
    // Check filename format (should be hash.mp3)
    if (!safeFileNameRegex.test(fileName)) {
      logger.warn('Invalid filename format detected', { 
        fileName,
        expectedFormat: 'hash.mp3'
      });
      return false;
    }
    
    // Check for path traversal attempts
    const normalizedFileName = path.normalize(fileName);
    if (normalizedFileName !== fileName) {
      logger.warn('Path traversal attempt detected', { 
        fileName,
        normalizedFileName
      });
      return false;
    }
    
    // Ensure filename doesn't contain path separators
    if (fileName.includes('/') || fileName.includes('\\') || fileName.includes('..')) {
      logger.warn('Path separator detected in filename', { fileName });
      return false;
    }
    
    // Check filename length (reasonable limit)
    if (fileName.length > 100) {
      logger.warn('Filename too long', { 
        fileName,
        length: fileName.length
      });
      return false;
    }
    
    return true;
  }

  /**
   * Serve audio file from cache directory with security validation
   */
  async getAudioFile(fileName: string): Promise<Buffer | null> {
    try {
      // Validate filename to prevent path traversal
      if (!this.validateFileName(fileName)) {
        logger.error('Security violation: Invalid filename rejected', { 
          fileName,
          timestamp: new Date().toISOString()
        });
        return null;
      }
      
      // Construct safe file path
      const safePath = path.resolve(this.audioDir, fileName);
      const audioDir = path.resolve(this.audioDir);
      
      // Ensure the resolved path is within the audio directory
      if (!safePath.startsWith(audioDir + path.sep) && safePath !== audioDir) {
        logger.error('Security violation: Path traversal attempt blocked', { 
          fileName,
          attemptedPath: safePath,
          allowedDirectory: audioDir,
          timestamp: new Date().toISOString()
        });
        return null;
      }
      
      // Check if file exists and is a regular file
      const stats = await fs.stat(safePath);
      if (!stats.isFile()) {
        logger.warn('Attempted to access non-file resource', { 
          fileName,
          resourceType: stats.isDirectory() ? 'directory' : 'other'
        });
        return null;
      }
      
      // Additional security: verify file extension
      const extension = path.extname(safePath).toLowerCase();
      if (extension !== '.mp3') {
        logger.warn('Invalid file extension', { 
          fileName,
          extension,
          expectedExtension: '.mp3'
        });
        return null;
      }
      
      // Read file with size limit (10MB max for audio files)
      const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
      if (stats.size > MAX_FILE_SIZE) {
        logger.warn('File too large', { 
          fileName,
          fileSize: stats.size,
          maxSize: MAX_FILE_SIZE
        });
        return null;
      }
      
      const buffer = await fs.readFile(safePath);
      
      // Update access tracking with the content hash (filename without extension)
      const contentHash = path.basename(fileName, '.mp3');
      await this.updateAccessCount(contentHash);
      
      logger.info('Audio file served successfully', {
        fileName,
        fileSize: buffer.length,
        contentHash
      });
      
      return buffer;
      
    } catch (error) {
      const err = error as Error & { code?: string };
      
      // Log different error types appropriately
      if (err.code === 'ENOENT') {
        logger.warn('Audio file not found', { fileName });
      } else if (err.code === 'EACCES') {
        logger.error('File access denied', { 
          fileName,
          error: err.message
        });
      } else {
        logger.error('Error serving audio file', { 
          fileName,
          error: err.message,
          stack: err.stack
        });
      }
      
      return null;
    }
  }

  /**
   * Clean up old cached audio files
   */
  async cleanupOldAudio(): Promise<number> {
    try {
      const result = await pool.query('SELECT cleanup_old_audio_cache() as deleted_count');
      const deletedFromDb = result.rows[0]?.deleted_count || 0;

      // Also cleanup orphaned files from filesystem
      const dbFiles = await pool.query('SELECT file_path FROM cached_audio');
      const dbFilePaths = new Set(dbFiles.rows.map(row => row.file_path));
      
      const fsFiles = await fs.readdir(this.audioDir);
      let deletedFromFs = 0;

      for (const file of fsFiles) {
        if (file.endsWith('.mp3') && !dbFilePaths.has(file)) {
          try {
            await fs.unlink(path.join(this.audioDir, file));
            deletedFromFs++;
          } catch (error) {
            logger.warn('Failed to delete orphaned audio file', { file });
          }
        }
      }

      logger.info('Audio cache cleanup completed', {
        deletedFromDb,
        deletedFromFs,
        totalDeleted: deletedFromDb + deletedFromFs
      });

      return deletedFromDb + deletedFromFs;

    } catch (error) {
      const err = error as Error;
      logger.error('Audio cleanup failed', {
        error: err.message,
        stack: err.stack
      });
      return 0;
    }
  }

  /**
   * Generate content hash for caching
   */
  private generateContentHash(text: string, options: TTSOptions): string {
    const content = JSON.stringify({ text, ...options });
    return crypto.createHash('sha256').update(content).digest('hex');
  }

  /**
   * Check if audio is cached in database
   */
  private async getCachedAudio(contentHash: string): Promise<CachedAudio | null> {
    try {
      const result = await pool.query(
        'SELECT id, content_hash, file_path, file_size, duration_seconds, voice_model FROM cached_audio WHERE content_hash = $1',
        [contentHash]
      );

      if (result.rows.length === 0) {
        return null;
      }

      const row = result.rows[0];
      const filePath = path.join(this.audioDir, row.file_path);

      // Verify file exists
      try {
        await fs.access(filePath);
        return {
          id: row.id,
          contentHash: row.content_hash,
          filePath: row.file_path,
          fileSize: row.file_size,
          durationSeconds: row.duration_seconds,
          voiceModel: row.voice_model
        };
      } catch {
        // File doesn't exist, remove from cache
        await pool.query('DELETE FROM cached_audio WHERE content_hash = $1', [contentHash]);
        return null;
      }
    } catch (error) {
      logger.warn('Error checking cached audio', { contentHash, error });
      return null;
    }
  }

  /**
   * Cache audio file information in database
   */
  private async cacheAudioFile(data: {
    contentHash: string;
    filePath: string;
    fileSize: number;
    voiceModel: string;
    contentPreview: string;
  }): Promise<void> {
    try {
      await pool.query(`
        INSERT INTO cached_audio (content_hash, file_path, file_size, voice_model, content_preview)
        VALUES ($1, $2, $3, $4, $5)
        ON CONFLICT (content_hash) DO UPDATE SET
          access_count = cached_audio.access_count + 1,
          last_accessed = NOW()
      `, [
        data.contentHash,
        data.filePath,
        data.fileSize,
        data.voiceModel,
        data.contentPreview
      ]);
    } catch (error) {
      logger.warn('Failed to cache audio metadata', { 
        contentHash: data.contentHash, 
        error 
      });
    }
  }

  /**
   * Update access count for cached audio
   */
  private async updateAccessCount(contentHash: string): Promise<void> {
    try {
      await pool.query(`
        UPDATE cached_audio 
        SET access_count = access_count + 1, last_accessed = NOW()
        WHERE content_hash = $1
      `, [contentHash]);
    } catch (error) {
      logger.warn('Failed to update audio access count', { contentHash, error });
    }
  }

  /**
   * Ensure audio directory exists
   */
  private async ensureAudioDirectoryExists(): Promise<void> {
    try {
      await fs.mkdir(this.audioDir, { recursive: true });
    } catch (error) {
      logger.error('Failed to create audio directory', {
        audioDir: this.audioDir,
        error
      });
      throw new Error(`Cannot create audio directory: ${this.audioDir}`);
    }
  }
}

export default new TTSService();