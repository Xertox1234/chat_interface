import React, { useState, useRef, useEffect } from 'react';
import { addBreadcrumb, captureError } from '../../config/sentry';

interface NarratedTextProps {
  content: string;
  audioHash?: string;
  autoPlay?: boolean;
}

const NarratedText: React.FC<NarratedTextProps> = ({
  content,
  audioHash,
  autoPlay = false
}) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [hasAudio, setHasAudio] = useState(!!audioHash);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playbackRate, setPlaybackRate] = useState(1);
  
  const audioRef = useRef<HTMLAudioElement>(null);

  useEffect(() => {
    if (audioHash && audioRef.current) {
      const audio = audioRef.current;
      
      const handleLoadedMetadata = () => {
        setDuration(audio.duration);
        setHasAudio(true);
        
        if (autoPlay) {
          playAudio();
        }
      };

      const handleTimeUpdate = () => {
        setCurrentTime(audio.currentTime);
      };

      const handleEnded = () => {
        setIsPlaying(false);
        setCurrentTime(0);
        
        addBreadcrumb('Audio narration completed', 'lesson', {
          audioHash,
          duration: audio.duration
        });
      };

      const handleError = () => {
        setHasAudio(false);
        setIsLoading(false);
        
        addBreadcrumb('Audio loading failed', 'lesson', {
          audioHash,
          error: 'Audio file not found or failed to load'
        });
      };

      audio.addEventListener('loadedmetadata', handleLoadedMetadata);
      audio.addEventListener('timeupdate', handleTimeUpdate);
      audio.addEventListener('ended', handleEnded);
      audio.addEventListener('error', handleError);

      return () => {
        audio.removeEventListener('loadedmetadata', handleLoadedMetadata);
        audio.removeEventListener('timeupdate', handleTimeUpdate);
        audio.removeEventListener('ended', handleEnded);
        audio.removeEventListener('error', handleError);
      };
    }
  }, [audioHash, autoPlay]);

  const playAudio = async () => {
    if (!audioRef.current || !hasAudio) return;

    try {
      setIsLoading(true);
      await audioRef.current.play();
      setIsPlaying(true);
      
      addBreadcrumb('Audio narration started', 'lesson', {
        audioHash,
        playbackRate,
        currentTime
      });
    } catch (error) {
      const err = error as Error;
      setIsPlaying(false);
      
      captureError(err, {
        context: 'audio_playback',
        audioHash
      });
      
      console.error('Failed to play audio:', err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const pauseAudio = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      setIsPlaying(false);
      
      addBreadcrumb('Audio narration paused', 'lesson', {
        audioHash,
        currentTime
      });
    }
  };

  const seekTo = (time: number) => {
    if (audioRef.current) {
      audioRef.current.currentTime = time;
      setCurrentTime(time);
    }
  };

  const changePlaybackRate = (rate: number) => {
    if (audioRef.current) {
      audioRef.current.playbackRate = rate;
      setPlaybackRate(rate);
      
      addBreadcrumb('Audio playback rate changed', 'lesson', {
        audioHash,
        newRate: rate,
        currentTime
      });
    }
  };

  const formatTime = (time: number): string => {
    const minutes = Math.floor(time / 60);
    const seconds = Math.floor(time % 60);
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  };

  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg p-6 border border-gray-200 dark:border-gray-700">
      {/* Audio Controls */}
      {hasAudio && (
        <>
          <audio
            ref={audioRef}
            src={`/api/audio/${audioHash}.mp3`}
            preload="metadata"
          />
          
          <div className="mb-4 p-4 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-700 rounded-lg">
            <div className="flex items-center justify-between mb-3">
              <h4 className="text-sm font-medium text-blue-800 dark:text-blue-300">
                🎧 Audio Narration
              </h4>
              <div className="flex items-center space-x-2">
                <select
                  value={playbackRate}
                  onChange={(e) => changePlaybackRate(Number(e.target.value))}
                  className="text-xs bg-white dark:bg-gray-700 border border-blue-300 dark:border-blue-600 rounded px-2 py-1"
                >
                  <option value={0.5}>0.5x</option>
                  <option value={0.75}>0.75x</option>
                  <option value={1}>1x</option>
                  <option value={1.25}>1.25x</option>
                  <option value={1.5}>1.5x</option>
                  <option value={2}>2x</option>
                </select>
              </div>
            </div>
            
            <div className="flex items-center space-x-3">
              <button
                onClick={isPlaying ? pauseAudio : playAudio}
                disabled={isLoading}
                className="w-10 h-10 bg-blue-600 hover:bg-blue-700 text-white rounded-full flex items-center justify-center transition-colors disabled:opacity-50"
              >
                {isLoading ? (
                  <div className="animate-spin w-4 h-4 border-2 border-white border-t-transparent rounded-full"></div>
                ) : isPlaying ? (
                  <span className="text-sm">⏸️</span>
                ) : (
                  <span className="text-sm">▶️</span>
                )}
              </button>
              
              <div className="flex-1">
                <div className="flex items-center justify-between text-xs text-blue-600 dark:text-blue-400 mb-1">
                  <span>{formatTime(currentTime)}</span>
                  <span>{formatTime(duration)}</span>
                </div>
                <div 
                  className="w-full bg-blue-200 dark:bg-blue-800 rounded-full h-2 cursor-pointer"
                  onClick={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    const clickX = e.clientX - rect.left;
                    const percentage = clickX / rect.width;
                    seekTo(percentage * duration);
                  }}
                >
                  <div
                    className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                    style={{ width: `${duration > 0 ? (currentTime / duration) * 100 : 0}%` }}
                  />
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Text Content */}
      <div className="prose dark:prose-invert max-w-none">
        <div className="text-gray-800 dark:text-gray-200 leading-relaxed">
          {content.split('\n').map((paragraph, index) => (
            paragraph.trim() && (
              <p key={index} className="mb-4 last:mb-0">
                {paragraph}
              </p>
            )
          ))}
        </div>
      </div>

      {/* Text Actions */}
      <div className="mt-4 flex items-center justify-between pt-4 border-t border-gray-200 dark:border-gray-700">
        <div className="flex items-center space-x-4 text-xs text-gray-500 dark:text-gray-400">
          <span>{content.split(' ').length} words</span>
          <span>~{Math.ceil(content.split(' ').length / 200)} min read</span>
          {hasAudio && duration > 0 && (
            <span>🎧 {formatTime(duration)} audio</span>
          )}
        </div>
        
        <div className="flex items-center space-x-2">
          <button
            onClick={() => {
              navigator.clipboard.writeText(content);
              addBreadcrumb('Text content copied', 'lesson', {
                contentLength: content.length
              });
            }}
            className="px-2 py-1 text-xs text-gray-600 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200 transition-colors"
          >
            📋 Copy Text
          </button>
          {!hasAudio && audioHash && (
            <button
              onClick={() => {
                // Retry loading audio
                setHasAudio(true);
                if (audioRef.current) {
                  audioRef.current.load();
                }
              }}
              className="px-2 py-1 text-xs text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-200 transition-colors"
            >
              🔄 Retry Audio
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default NarratedText;