import React, { useState, useRef } from 'react';

interface AudioPlayerProps {
  text: string;
  autoPlay?: boolean;
  className?: string;
}

const AudioPlayer: React.FC<AudioPlayerProps> = ({ text, autoPlay = false, className = '' }) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement>(null);

  const generateAndPlayAudio = async () => {
    if (isLoading) return;

    try {
      setIsLoading(true);

      // Call the TTS API
      const response = await fetch('/api/tts/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          text,
          voice: 'nova', // A pleasant female voice
          model: 'tts-1'
        })
      });

      if (!response.ok) {
        throw new Error('Failed to generate audio');
      }

      const data = await response.json();
      
      if (!data.success || !data.data?.filename) {
        throw new Error('No audio file generated');
      }
      
      const audioFileUrl = `/api/audio/${data.data.filename}`;
      
      setAudioUrl(audioFileUrl);
      
      // Play the audio
      if (audioRef.current) {
        audioRef.current.src = audioFileUrl;
        audioRef.current.play();
        setIsPlaying(true);
      }

    } catch (error) {
      console.error('Error generating audio:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handlePlayPause = () => {
    if (!audioRef.current) return;

    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else if (audioUrl) {
      audioRef.current.play();
      setIsPlaying(true);
    } else {
      generateAndPlayAudio();
    }
  };

  const handleAudioEnded = () => {
    setIsPlaying(false);
  };

  // Auto-play on mount if requested
  React.useEffect(() => {
    if (autoPlay && !audioUrl) {
      generateAndPlayAudio();
    }
  }, [autoPlay, text]);

  return (
    <div className={`flex items-center space-x-2 ${className}`}>
      <button
        onClick={handlePlayPause}
        disabled={isLoading}
        className="flex items-center justify-center w-10 h-10 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white rounded-full transition-colors"
        title={isPlaying ? 'Pause narration' : 'Play narration'}
      >
        {isLoading ? (
          <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
        ) : isPlaying ? (
          <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M6 4a1 1 0 011 1v10a1 1 0 11-2 0V5a1 1 0 011-1zM14 4a1 1 0 011 1v10a1 1 0 11-2 0V5a1 1 0 011-1z" clipRule="evenodd" />
          </svg>
        ) : (
          <svg className="w-5 h-5 ml-0.5" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z" clipRule="evenodd" />
          </svg>
        )}
      </button>
      
      <span className="text-sm text-gray-600 dark:text-gray-400">
        {isLoading ? 'Generating audio...' : 'Click to hear narration'}
      </span>

      <audio
        ref={audioRef}
        onEnded={handleAudioEnded}
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        style={{ display: 'none' }}
      />
    </div>
  );
};

export default AudioPlayer;