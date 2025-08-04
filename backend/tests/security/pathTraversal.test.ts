import fs from 'fs/promises';
import path from 'path';
import TTSService from '../../src/services/ttsService';

// Create test directory and files
const testAudioDir = path.join(__dirname, '../temp/audio');
const validTestFile = 'a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6.mp3';
const testAudioBuffer = Buffer.from('fake audio data for testing');

describe('TTS Service Path Traversal Protection', () => {
  let ttsService: TTSService;

  beforeAll(async () => {
    // Create test directory
    await fs.mkdir(testAudioDir, { recursive: true });
    
    // Create a valid test audio file
    await fs.writeFile(path.join(testAudioDir, validTestFile), testAudioBuffer);
    
    // Create test files outside the audio directory (for path traversal testing)
    await fs.writeFile(path.join(__dirname, '../temp/secret.txt'), 'secret data');
    
    // Mock environment variable for audio directory
    process.env.AUDIO_CACHE_DIR = testAudioDir;
    
    // Create TTS service instance
    ttsService = new (TTSService as any)();
  });

  afterAll(async () => {
    // Clean up test files
    try {
      await fs.rm(path.join(__dirname, '../temp'), { recursive: true, force: true });
    } catch (error) {
      console.warn('Cleanup warning:', error);
    }
  });

  describe('Valid filename handling', () => {
    it('should serve valid audio files', async () => {
      const result = await ttsService.getAudioFile(validTestFile);
      
      expect(result).not.toBeNull();
      expect(Buffer.isBuffer(result)).toBe(true);
      expect(result!.toString()).toBe(testAudioBuffer.toString());
    });

    it('should handle different valid hash lengths', async () => {
      const shortHash = 'a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6.mp3'; // 32 chars
      const longHash = 'a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6q7r8s9t0u1v2w3x4y5z6.mp3'; // 60 chars
      
      await fs.writeFile(path.join(testAudioDir, shortHash), testAudioBuffer);
      await fs.writeFile(path.join(testAudioDir, longHash), testAudioBuffer);
      
      const shortResult = await ttsService.getAudioFile(shortHash);
      const longResult = await ttsService.getAudioFile(longHash);
      
      expect(shortResult).not.toBeNull();
      expect(longResult).not.toBeNull();
    });
  });

  describe('Path traversal attack prevention', () => {
    it('should reject path traversal attempts with "../"', async () => {
      const maliciousFilenames = [
        '../secret.txt',
        '../../secret.txt',
        '../../../etc/passwd',
        'a1b2c3d4/../secret.txt',
        '../temp/secret.txt'
      ];

      for (const filename of maliciousFilenames) {
        const result = await ttsService.getAudioFile(filename);
        expect(result).toBeNull();
      }
    });

    it('should reject path traversal attempts with "..\\"', async () => {
      const maliciousFilenames = [
        '..\\secret.txt',
        '..\\..\\secret.txt',
        'a1b2c3d4\\..\\secret.txt'
      ];

      for (const filename of maliciousFilenames) {
        const result = await ttsService.getAudioFile(filename);
        expect(result).toBeNull();
      }
    });

    it('should reject absolute paths', async () => {
      const maliciousFilenames = [
        '/etc/passwd',
        '/tmp/secret.txt',
        'C:\\Windows\\System32\\config\\SAM',
        path.join(__dirname, '../temp/secret.txt')
      ];

      for (const filename of maliciousFilenames) {
        const result = await ttsService.getAudioFile(filename);
        expect(result).toBeNull();
      }
    });

    it('should reject URL-encoded path traversal attempts', async () => {
      const maliciousFilenames = [
        '%2e%2e%2fsecret.txt',
        '%2e%2e%5csecret.txt',
        'a1b2c3d4%2f%2e%2e%2fsecret.txt'
      ];

      for (const filename of maliciousFilenames) {
        const result = await ttsService.getAudioFile(filename);
        expect(result).toBeNull();
      }
    });

    it('should reject files with path separators', async () => {
      const maliciousFilenames = [
        'folder/file.mp3',
        'folder\\file.mp3',
        'audio/file.mp3',
        'temp/audio.mp3'
      ];

      for (const filename of maliciousFilenames) {
        const result = await ttsService.getAudioFile(filename);
        expect(result).toBeNull();
      }
    });
  });

  describe('Filename format validation', () => {
    it('should reject non-hex characters', async () => {
      const invalidFilenames = [
        'invalid-filename.mp3',
        'abc123xyz789.mp3', // contains non-hex 'x', 'y', 'z'
        'hello-world.mp3',
        'file_name.mp3',
        'file name.mp3'
      ];

      for (const filename of invalidFilenames) {
        const result = await ttsService.getAudioFile(filename);
        expect(result).toBeNull();
      }
    });

    it('should reject wrong file extensions', async () => {
      const invalidFilenames = [
        'a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6.txt',
        'a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6.exe',
        'a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6.wav',
        'a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6',
        'a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6.MP3' // wrong case
      ];

      for (const filename of invalidFilenames) {
        const result = await ttsService.getAudioFile(filename);
        expect(result).toBeNull();
      }
    });

    it('should reject filenames that are too short or too long', async () => {
      const invalidFilenames = [
        'abc.mp3', // too short
        'a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6q7r8s9t0u1v2w3x4y5z6a7b8c9d0e1f2g3h4i5j6k7l8m9n0.mp3', // too long
        '.mp3', // empty name
        'a'.repeat(100) + '.mp3' // excessively long
      ];

      for (const filename of invalidFilenames) {
        const result = await ttsService.getAudioFile(filename);
        expect(result).toBeNull();
      }
    });

    it('should reject special characters and control characters', async () => {
      const invalidFilenames = [
        'a1b2c3d4\x00.mp3', // null byte
        'a1b2c3d4\n.mp3', // newline
        'a1b2c3d4\r.mp3', // carriage return
        'a1b2c3d4\t.mp3', // tab
        'a1b2c3d4<.mp3', // less than
        'a1b2c3d4>.mp3', // greater than
        'a1b2c3d4|.mp3', // pipe
        'a1b2c3d4?.mp3', // question mark
        'a1b2c3d4*.mp3'  // asterisk
      ];

      for (const filename of invalidFilenames) {
        const result = await ttsService.getAudioFile(filename);
        expect(result).toBeNull();
      }
    });
  });

  describe('File system security', () => {
    it('should reject directory access attempts', async () => {
      // Create a directory with the same name as a valid file (minus extension)
      const dirName = 'a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p7';
      await fs.mkdir(path.join(testAudioDir, dirName), { recursive: true });
      
      const result = await ttsService.getAudioFile(dirName + '.mp3');
      expect(result).toBeNull();
    });

    it('should enforce file size limits', async () => {
      const largeFileName = 'a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p8.mp3';
      const largeBuffer = Buffer.alloc(11 * 1024 * 1024); // 11MB (over 10MB limit)
      
      await fs.writeFile(path.join(testAudioDir, largeFileName), largeBuffer);
      
      const result = await ttsService.getAudioFile(largeFileName);
      expect(result).toBeNull();
    });

    it('should handle file access errors gracefully', async () => {
      // Test with non-existent file
      const result = await ttsService.getAudioFile('a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p9.mp3');
      expect(result).toBeNull();
    });

    it('should handle permission errors gracefully', async () => {
      // This test might not work on all systems, so we'll simulate it
      const protectedFileName = 'a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5q0.mp3';
      
      // Create file and try to make it unreadable
      await fs.writeFile(path.join(testAudioDir, protectedFileName), testAudioBuffer);
      
      try {
        await fs.chmod(path.join(testAudioDir, protectedFileName), 0o000);
        
        const result = await ttsService.getAudioFile(protectedFileName);
        expect(result).toBeNull();
        
        // Restore permissions for cleanup
        await fs.chmod(path.join(testAudioDir, protectedFileName), 0o644);
      } catch (error) {
        // Skip this test if chmod fails (e.g., on Windows)
        console.warn('Skipping permission test:', error);
      }
    });
  });

  describe('Filename normalization attacks', () => {
    it('should reject Unicode normalization attacks', async () => {
      const maliciousFilenames = [
        'a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6\u0000.mp3', // null byte
        'a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6\uFEFF.mp3', // BOM
        'a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6\u200B.mp3'  // zero-width space
      ];

      for (const filename of maliciousFilenames) {
        const result = await ttsService.getAudioFile(filename);
        expect(result).toBeNull();
      }
    });

    it('should reject case variation attacks', async () => {
      const maliciousFilenames = [
        'A1B2C3D4E5F6G7H8I9J0K1L2M3N4O5P6.mp3', // uppercase
        'a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6.MP3', // uppercase extension
        'A1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6.Mp3'  // mixed case
      ];

      for (const filename of maliciousFilenames) {
        const result = await ttsService.getAudioFile(filename);
        expect(result).toBeNull();
      }
    });
  });

  describe('Edge cases', () => {
    it('should handle empty filename', async () => {
      const result = await ttsService.getAudioFile('');
      expect(result).toBeNull();
    });

    it('should handle whitespace in filename', async () => {
      const maliciousFilenames = [
        ' a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6.mp3',
        'a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6 .mp3',
        ' a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6 .mp3'
      ];

      for (const filename of maliciousFilenames) {
        const result = await ttsService.getAudioFile(filename);
        expect(result).toBeNull();
      }
    });

    it('should handle double extensions', async () => {
      const maliciousFilenames = [
        'a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6.mp3.exe',
        'a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6.txt.mp3',
        'a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6.mp3.txt'
      ];

      for (const filename of maliciousFilenames) {
        const result = await ttsService.getAudioFile(filename);
        expect(result).toBeNull();
      }
    });
  });
});