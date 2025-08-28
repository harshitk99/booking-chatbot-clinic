import React, { useEffect, useState } from 'react';

const VoiceDots: React.FC = () => {
  const [isListening, setIsListening] = useState(false);
  const [dotSizes, setDotSizes] = useState([8, 8, 8, 8]);
  const [transcript, setTranscript] = useState('');
  const [backendResponse, setBackendResponse] = useState('');
  const [recognition, setRecognition] = useState<SpeechRecognition | null>(null);
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  // Toggle dark mode class on body
  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDarkMode]);

  // Initialize Speech Recognition
  useEffect(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognition) {
      const recognitionInstance = new SpeechRecognition();
      recognitionInstance.continuous = true;
      recognitionInstance.interimResults = false;

      recognitionInstance.onresult = (event: SpeechRecognitionEvent) => {
        const currentTranscript = event.results[event.results.length - 1][0].transcript.trim();
        setTranscript(currentTranscript);
        sendMessageToBackend(currentTranscript);
      };

      recognitionInstance.onerror = (event: SpeechRecognitionEvent) => {
        console.error('Speech recognition error: ', event);
        setError('Speech recognition error. Please try again.');
        setIsListening(false);
      };

      recognitionInstance.onend = () => {
        setIsListening(false);
      };

      setRecognition(recognitionInstance);
    } else {
      setError('Speech recognition is not supported in this browser.');
    }
  }, []);

  // Backend Response Text-to-Speech
  useEffect(() => {
    if (backendResponse) {
      speakText(backendResponse);
    }
  }, [backendResponse]);

  const speakText = (text: string) => {
    if ('speechSynthesis' in window) {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'en-US';
      utterance.rate = 1;
      utterance.pitch = 1;
      window.speechSynthesis.speak(utterance);
    } else {
      console.error('SpeechSynthesis API is not supported in this browser.');
    }
  };

  const startListening = () => {
    if (recognition) {
      setError('');
      recognition.start();
      setIsListening(true);
      animateDots();
    }
  };

  const stopListening = () => {
    if (recognition) {
      recognition.stop();
      setIsListening(false);
      setDotSizes([8, 8, 8, 8]);
    }
  };

  const animateDots = () => {
    if (isListening) {
      const interval = setInterval(() => {
        setDotSizes((sizes) => sizes.map(() => 8 + Math.floor(Math.random() * 12)));
      }, 200);
      return () => clearInterval(interval);
    }
  };

  const sendMessageToBackend = async (message: string) => {
    setIsLoading(true);
    setError('');
    try {
      const response = await fetch('http://localhost:3001/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userPrompt: message }),
      });
      
      if (!response.ok) {
        throw new Error('Failed to get response from server');
      }
      
      const data = await response.json();
      setBackendResponse(data.obj.reply);
    } catch (error) {
      console.error('Error connecting to backend:', error);
      setError('Failed to connect to AI service. Please check your connection and try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const clearTranscript = () => {
    setTranscript('');
    setBackendResponse('');
    setError('');
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4">
      {/* Header */}
      <div className="w-full max-w-2xl mb-8">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl md:text-3xl font-bold text-slate-800 dark:text-slate-200">
            AI Voice Assistant
          </h1>
          <button
            onClick={() => setIsDarkMode(!isDarkMode)}
            className="p-3 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
            aria-label="Toggle dark mode"
          >
            <span className="text-lg">{isDarkMode ? '☀️' : '🌙'}</span>
          </button>
        </div>
      </div>

      {/* Main Card */}
      <div className="w-full max-w-2xl">
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-lg p-8">
          
          {/* Voice Visualization */}
          <div className="flex justify-center mb-8">
            <div className="flex items-center space-x-3">
              {dotSizes.map((size, index) => (
                <div
                  key={index}
                  className={`rounded-full transition-all duration-300 ${
                    isListening 
                      ? 'bg-blue-500' 
                      : 'bg-slate-300 dark:bg-slate-600'
                  }`}
                  style={{
                    width: `${size}px`,
                    height: `${size}px`,
                  }}
                />
              ))}
            </div>
          </div>

          {/* Status */}
          <div className="text-center mb-6">
            <p className={`text-sm font-medium ${
              isListening 
                ? 'text-blue-600 dark:text-blue-400' 
                : 'text-slate-500 dark:text-slate-400'
            }`}>
              {isLoading ? 'Processing...' : isListening ? 'Listening...' : 'Ready to listen'}
            </p>
          </div>

          {/* Error Message */}
          {error && (
            <div className="mb-4 p-3 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-400 text-sm">
              {error}
            </div>
          )}

          {/* Transcript Display */}
          <div className="mb-6">
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm font-medium text-slate-600 dark:text-slate-400">
                Your Message:
              </label>
              {transcript && (
                <button
                  onClick={clearTranscript}
                  className="text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-colors px-2 py-1 rounded hover:bg-slate-100 dark:hover:bg-slate-700"
                >
                  Clear
                </button>
              )}
            </div>
            <textarea
              placeholder="Your speech will appear here..."
              value={transcript}
              onChange={(e) => setTranscript(e.target.value)}
              className="w-full p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none min-h-[100px]"
            />
          </div>

          {/* Control Buttons */}
          <div className="flex gap-4 mb-6">
            <button
              disabled={isListening || isLoading}
              onClick={startListening}
              className={`flex-1 py-3 px-6 rounded-xl font-medium transition-colors ${
                isListening || isLoading
                  ? 'bg-slate-100 dark:bg-slate-700 text-slate-400 cursor-not-allowed'
                  : 'bg-blue-500 text-white hover:bg-blue-600'
              }`}
            >
              Start Listening
            </button>
            <button
              disabled={!isListening}
              onClick={stopListening}
              className={`flex-1 py-3 px-6 rounded-xl font-medium transition-colors ${
                !isListening
                  ? 'bg-slate-100 dark:bg-slate-700 text-slate-400 cursor-not-allowed'
                  : 'bg-red-500 text-white hover:bg-red-600'
              }`}
            >
              Stop Listening
            </button>
          </div>

          {/* AI Response */}
          {backendResponse && (
            <div className="mt-6 p-4 rounded-xl bg-slate-50 dark:bg-slate-700 border border-slate-200 dark:border-slate-600">
              <h3 className="text-sm font-semibold text-slate-600 dark:text-slate-400 mb-2">
                AI Response:
              </h3>
              <p className="text-slate-800 dark:text-slate-200 leading-relaxed">
                {backendResponse}
              </p>
            </div>
          )}

          {/* Loading Indicator */}
          {isLoading && (
            <div className="mt-6 p-4 rounded-xl bg-slate-50 dark:bg-slate-700 border border-slate-200 dark:border-slate-600">
              <div className="flex items-center justify-center space-x-3">
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-500"></div>
                <span className="text-sm text-slate-600 dark:text-slate-400">
                  AI is thinking...
                </span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Footer */}
      <div className="mt-8 text-center">
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Speak naturally and the AI will respond
        </p>
      </div>
    </div>
  );
};

export default VoiceDots;
