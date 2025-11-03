import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  MessageSquare, 
  Mic, 
  MicOff, 
  Download, 
  Search, 
  Filter,
  Clock,
  User,
  Bot,
  FileText,
  Copy,
  Check,
  Volume2,
  VolumeX
} from 'lucide-react';

const ChatTranscript = ({ sessionId, isRecording, audioTranscripts }) => {
  const [transcripts, setTranscripts] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState('all');
  const [isAutoScroll, setIsAutoScroll] = useState(true);
  const [copiedId, setCopiedId] = useState(null);
  const [isPlaying, setIsPlaying] = useState(null);
  const scrollRef = useRef(null);

  useEffect(() => {
    // Simulate real-time transcript updates
    const mockTranscripts = [
      {
        id: 1,
        type: 'speech',
        speaker: 'Developer A',
        content: 'Let\'s look at the authentication function in the user service file.',
        timestamp: new Date(Date.now() - 300000),
        confidence: 0.95,
        aiGenerated: false
      },
      {
        id: 2,
        type: 'ai_context',
        speaker: 'AI Assistant',
        content: 'The authenticateUser function is located in src/services/userService.js at line 45. It handles JWT validation and user session management.',
        timestamp: new Date(Date.now() - 280000),
        confidence: 1.0,
        aiGenerated: true,
        context: {
          file: 'src/services/userService.js',
          line: 45,
          function: 'authenticateUser'
        }
      },
      {
        id: 3,
        type: 'speech',
        speaker: 'Developer B',
        content: 'I see there\'s also a validateToken function. How does that relate to the main auth flow?',
        timestamp: new Date(Date.now() - 260000),
        confidence: 0.92,
        aiGenerated: false
      },
      {
        id: 4,
        type: 'ai_context',
        speaker: 'AI Assistant',
        content: 'The validateToken function works in conjunction with authenticateUser. It\'s called first to verify the JWT token structure and expiration, then authenticateUser handles the business logic.',
        timestamp: new Date(Date.now() - 240000),
        confidence: 1.0,
        aiGenerated: true,
        context: {
          file: 'src/services/userService.js',
          line: 23,
          function: 'validateToken'
        }
      },
      {
        id: 5,
        type: 'speech',
        speaker: 'Developer A',
        content: 'Perfect. Now let\'s refactor this to use async/await instead of promises.',
        timestamp: new Date(Date.now() - 220000),
        confidence: 0.98,
        aiGenerated: false
      },
      {
        id: 6,
        type: 'ai_suggestion',
        speaker: 'AI Assistant',
        content: 'I can help with that refactoring. The current promise chain in authenticateUser can be simplified using async/await. This will improve readability and error handling.',
        timestamp: new Date(Date.now() - 200000),
        confidence: 1.0,
        aiGenerated: true,
        suggestion: {
          type: 'refactor',
          complexity: 'medium',
          estimatedTime: '10 minutes'
        }
      }
    ];

    setTranscripts(mockTranscripts);
  }, [audioTranscripts]);

  useEffect(() => {
    if (isAutoScroll && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [transcripts, isAutoScroll]);

  const filteredTranscripts = transcripts.filter(transcript => {
    const matchesSearch = transcript.content.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         transcript.speaker.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesFilter = filterType === 'all' || 
                         (filterType === 'speech' && transcript.type === 'speech') ||
                         (filterType === 'ai' && transcript.aiGenerated) ||
                         (filterType === 'context' && transcript.type === 'ai_context') ||
                         (filterType === 'suggestions' && transcript.type === 'ai_suggestion');
    
    return matchesSearch && matchesFilter;
  });

  const handleCopyTranscript = (transcript) => {
    const textToCopy = `[${transcript.timestamp.toLocaleTimeString()}] ${transcript.speaker}: ${transcript.content}`;
    navigator.clipboard.writeText(textToCopy);
    setCopiedId(transcript.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handlePlayback = (transcriptId) => {
    // Simulate audio playback
    setIsPlaying(transcriptId);
    setTimeout(() => setIsPlaying(null), 3000);
  };

  const exportTranscript = () => {
    const exportData = transcripts.map(t => ({
      timestamp: t.timestamp.toISOString(),
      speaker: t.speaker,
      content: t.content,
      type: t.type,
      confidence: t.confidence
    }));
    
    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `session-${sessionId}-transcript.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const getTranscriptIcon = (transcript) => {
    if (transcript.aiGenerated) {
      switch (transcript.type) {
        case 'ai_context': return <FileText className="w-4 h-4" />;
        case 'ai_suggestion': return <Bot className="w-4 h-4" />;
        default: return <Bot className="w-4 h-4" />;
      }
    }
    return <User className="w-4 h-4" />;
  };

  const getTranscriptColor = (transcript) => {
    if (transcript.aiGenerated) {
      switch (transcript.type) {
        case 'ai_context': return 'bg-blue-50 border-blue-200';
        case 'ai_suggestion': return 'bg-purple-50 border-purple-200';
        default: return 'bg-gray-50 border-gray-200';
      }
    }
    return 'bg-white border-gray-200';
  };

  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200 flex flex-col h-full">
      {/* Header */}
      <div className="p-4 border-b border-gray-200">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center space-x-2">
            <MessageSquare className="w-5 h-5 text-blue-600" />
            <h3 className="text-lg font-medium text-gray-900">Live Transcript</h3>
            <div className="flex items-center space-x-1">
              {isRecording ? (
                <>
                  <Mic className="w-4 h-4 text-red-500" />
                  <span className="text-sm text-red-500">Recording</span>
                  <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse"></div>
                </>
              ) : (
                <>
                  <MicOff className="w-4 h-4 text-gray-400" />
                  <span className="text-sm text-gray-500">Paused</span>
                </>
              )}
            </div>
          </div>
          <div className="flex items-center space-x-2">
            <button
              onClick={exportTranscript}
              className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-md"
              title="Export transcript"
            >
              <Download className="w-4 h-4" />
            </button>
            <button
              onClick={() => setIsAutoScroll(!isAutoScroll)}
              className={`p-2 rounded-md ${isAutoScroll ? 'text-blue-600 bg-blue-100' : 'text-gray-500 hover:text-gray-700 hover:bg-gray-100'}`}
              title="Toggle auto-scroll"
            >
              <Clock className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Search and Filter */}
        <div className="flex space-x-4">
          <div className="flex-1 relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              placeholder="Search transcript..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="all">All</option>
            <option value="speech">Speech</option>
            <option value="ai">AI Generated</option>
            <option value="context">Context</option>
            <option value="suggestions">Suggestions</option>
          </select>
        </div>
      </div>

      {/* Transcript List */}
      <div 
        ref={scrollRef}
        className="flex-1 overflow-y-auto p-4 space-y-4"
        style={{ maxHeight: '400px' }}
      >
        <AnimatePresence>
          {filteredTranscripts.map((transcript) => (
            <motion.div
              key={transcript.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className={`p-4 rounded-lg border ${getTranscriptColor(transcript)}`}
            >
              <div className="flex items-start space-x-3">
                <div className={`p-2 rounded-full ${transcript.aiGenerated ? 'bg-blue-100' : 'bg-gray-100'}`}>
                  {getTranscriptIcon(transcript)}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center space-x-2">
                      <span className="text-sm font-medium text-gray-900">
                        {transcript.speaker}
                      </span>
                      {transcript.aiGenerated && (
                        <span className="px-2 py-1 text-xs bg-blue-100 text-blue-800 rounded-full">
                          AI
                        </span>
                      )}
                      <span className="text-xs text-gray-500">
                        {transcript.timestamp.toLocaleTimeString()}
                      </span>
                    </div>
                    <div className="flex items-center space-x-1">
                      {!transcript.aiGenerated && (
                        <button
                          onClick={() => handlePlayback(transcript.id)}
                          className="p-1 text-gray-400 hover:text-gray-600"
                          title="Play audio"
                        >
                          {isPlaying === transcript.id ? <VolumeX className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
                        </button>
                      )}
                      <button
                        onClick={() => handleCopyTranscript(transcript)}
                        className="p-1 text-gray-400 hover:text-gray-600"
                        title="Copy transcript"
                      >
                        {copiedId === transcript.id ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      </button>
                      <div className="flex items-center space-x-1">
                        <span className="text-xs text-gray-500">
                          {Math.round(transcript.confidence * 100)}%
                        </span>
                      </div>
                    </div>
                  </div>
                  
                  <p className="text-sm text-gray-700 mb-2">
                    {transcript.content}
                  </p>

                  {/* Context Information */}
                  {transcript.context && (
                    <div className="mt-3 p-3 bg-blue-50 rounded-md">
                      <div className="flex items-center space-x-2 text-xs text-blue-700">
                        <FileText className="w-3 h-3" />
                        <span>{transcript.context.file}</span>
                        {transcript.context.line && (
                          <>
                            <span>:</span>
                            <span>Line {transcript.context.line}</span>
                          </>
                        )}
                        {transcript.context.function && (
                          <>
                            <span>•</span>
                            <span>{transcript.context.function}()</span>
                          </>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Suggestion Information */}
                  {transcript.suggestion && (
                    <div className="mt-3 p-3 bg-purple-50 rounded-md">
                      <div className="flex items-center justify-between text-xs">
                        <div className="flex items-center space-x-2 text-purple-700">
                          <Bot className="w-3 h-3" />
                          <span>{transcript.suggestion.type} suggestion</span>
                        </div>
                        <div className="flex items-center space-x-4 text-purple-600">
                          <span>Complexity: {transcript.suggestion.complexity}</span>
                          <span>Est. time: {transcript.suggestion.estimatedTime}</span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>

        {filteredTranscripts.length === 0 && (
          <div className="text-center py-8">
            <MessageSquare className="w-12 h-12 text-gray-400 mx-auto mb-4" />
            <h4 className="text-sm font-medium text-gray-900 mb-2">
              {searchTerm || filterType !== 'all' ? 'No matching transcripts' : 'No transcripts yet'}
            </h4>
            <p className="text-sm text-gray-500">
              {searchTerm || filterType !== 'all' 
                ? 'Try adjusting your search or filter criteria'
                : 'Start talking to see live transcription appear here'
              }
            </p>
          </div>
        )}
      </div>

      {/* Footer Stats */}
      <div className="px-4 py-3 bg-gray-50 border-t border-gray-200 rounded-b-lg">
        <div className="flex items-center justify-between text-xs text-gray-500">
          <div className="flex items-center space-x-4">
            <span>{transcripts.length} total entries</span>
            <span>{transcripts.filter(t => !t.aiGenerated).length} speech</span>
            <span>{transcripts.filter(t => t.aiGenerated).length} AI generated</span>
          </div>
          <div className="flex items-center space-x-1">
            <Clock className="w-3 h-3" />
            <span>
              Session: {Math.floor((new Date() - new Date(Date.now() - 300000)) / 60000)} min
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ChatTranscript;