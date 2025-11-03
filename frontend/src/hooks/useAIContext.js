import React, { createContext, useContext, useReducer, useCallback } from 'react';
import { toast } from 'react-hot-toast';

// AI Context State
const initialState = {
  isActive: false,
  isListening: false,
  isProcessing: false,
  suggestions: [],
  chatHistory: [],
  currentMode: 'assistant', // 'assistant', 'code-review', 'debug', 'explain'
  confidence: 0,
  lastInteraction: null,
  settings: {
    autoSuggest: true,
    voiceEnabled: false,
    contextAwareness: true,
    responseLength: 'medium',
    programmingLanguage: 'javascript'
  },
  error: null
};

// Action Types
const AI_ACTIONS = {
  TOGGLE_ACTIVE: 'TOGGLE_ACTIVE',
  SET_LISTENING: 'SET_LISTENING',
  SET_PROCESSING: 'SET_PROCESSING',
  ADD_SUGGESTION: 'ADD_SUGGESTION',
  CLEAR_SUGGESTIONS: 'CLEAR_SUGGESTIONS',
  ADD_CHAT_MESSAGE: 'ADD_CHAT_MESSAGE',
  SET_MODE: 'SET_MODE',
  UPDATE_SETTINGS: 'UPDATE_SETTINGS',
  SET_ERROR: 'SET_ERROR',
  CLEAR_ERROR: 'CLEAR_ERROR'
};

// Reducer
const aiReducer = (state, action) => {
  switch (action.type) {
    case AI_ACTIONS.TOGGLE_ACTIVE:
      return {
        ...state,
        isActive: !state.isActive,
        isListening: !state.isActive ? false : state.isListening,
        error: null
      };

    case AI_ACTIONS.SET_LISTENING:
      return {
        ...state,
        isListening: action.payload,
        error: null
      };

    case AI_ACTIONS.SET_PROCESSING:
      return {
        ...state,
        isProcessing: action.payload
      };

    case AI_ACTIONS.ADD_SUGGESTION:
      return {
        ...state,
        suggestions: [...state.suggestions, action.payload],
        confidence: action.payload.confidence || 0
      };

    case AI_ACTIONS.CLEAR_SUGGESTIONS:
      return {
        ...state,
        suggestions: []
      };

    case AI_ACTIONS.ADD_CHAT_MESSAGE:
      return {
        ...state,
        chatHistory: [...state.chatHistory, {
          ...action.payload,
          timestamp: new Date().toISOString()
        }],
        lastInteraction: new Date().toISOString()
      };

    case AI_ACTIONS.SET_MODE:
      return {
        ...state,
        currentMode: action.payload,
        suggestions: [] // Clear suggestions when mode changes
      };

    case AI_ACTIONS.UPDATE_SETTINGS:
      return {
        ...state,
        settings: {
          ...state.settings,
          ...action.payload
        }
      };

    case AI_ACTIONS.SET_ERROR:
      return {
        ...state,
        error: action.payload,
        isProcessing: false
      };

    case AI_ACTIONS.CLEAR_ERROR:
      return {
        ...state,
        error: null
      };

    default:
      return state;
  }
};

// Create Context
const AIContext = createContext();

// Provider Component
export const AIProvider = ({ children }) => {
  const [state, dispatch] = useReducer(aiReducer, initialState);

  // Toggle AI active state
  const toggleAI = useCallback(() => {
    dispatch({ type: AI_ACTIONS.TOGGLE_ACTIVE });
    if (!state.isActive) {
      toast.success('AI Assistant activated');
    } else {
      toast.success('AI Assistant deactivated');
    }
  }, [state.isActive]);

  // Start listening for voice input
  const startListening = useCallback(() => {
    if (!state.isActive) {
      toast.error('Please activate AI Assistant first');
      return;
    }
    
    dispatch({ type: AI_ACTIONS.SET_LISTENING, payload: true });
    toast.success('AI is listening...');
  }, [state.isActive]);

  // Stop listening
  const stopListening = useCallback(() => {
    dispatch({ type: AI_ACTIONS.SET_LISTENING, payload: false });
  }, []);

  // Process AI request
  const processRequest = useCallback(async (input, context = {}) => {
    if (!state.isActive) {
      toast.error('AI Assistant is not active');
      return;
    }

    dispatch({ type: AI_ACTIONS.SET_PROCESSING, payload: true });
    dispatch({ type: AI_ACTIONS.CLEAR_ERROR });

    try {
      // Add user message to chat
      dispatch({
        type: AI_ACTIONS.ADD_CHAT_MESSAGE,
        payload: {
          type: 'user',
          content: input,
          context
        }
      });

      // Simulate AI processing (replace with actual API call)
      const response = await simulateAIResponse(input, state.currentMode, context);
      
      // Add AI response to chat
      dispatch({
        type: AI_ACTIONS.ADD_CHAT_MESSAGE,
        payload: {
          type: 'ai',
          content: response.content,
          suggestions: response.suggestions || [],
          confidence: response.confidence || 0.8
        }
      });

      // Add suggestions if any
      if (response.suggestions && response.suggestions.length > 0) {
        response.suggestions.forEach(suggestion => {
          dispatch({
            type: AI_ACTIONS.ADD_SUGGESTION,
            payload: suggestion
          });
        });
      }

      return response;
    } catch (error) {
      dispatch({
        type: AI_ACTIONS.SET_ERROR,
        payload: error.message || 'Failed to process AI request'
      });
      toast.error('AI processing failed');
      throw error;
    } finally {
      dispatch({ type: AI_ACTIONS.SET_PROCESSING, payload: false });
    }
  }, [state.isActive, state.currentMode]);

  // Get code suggestions
  const getCodeSuggestions = useCallback(async (code, language, cursor) => {
    if (!state.settings.autoSuggest || !state.isActive) return [];

    try {
      const suggestions = await simulateCodeSuggestions(code, language, cursor);
      
      suggestions.forEach(suggestion => {
        dispatch({
          type: AI_ACTIONS.ADD_SUGGESTION,
          payload: suggestion
        });
      });

      return suggestions;
    } catch (error) {
      console.error('Code suggestions failed:', error);
      return [];
    }
  }, [state.settings.autoSuggest, state.isActive]);

  // Set AI mode
  const setMode = useCallback((mode) => {
    dispatch({ type: AI_ACTIONS.SET_MODE, payload: mode });
    toast.success(`AI mode changed to ${mode}`);
  }, []);

  // Update settings
  const updateSettings = useCallback((newSettings) => {
    dispatch({ type: AI_ACTIONS.UPDATE_SETTINGS, payload: newSettings });
    toast.success('AI settings updated');
  }, []);

  // Clear chat history
  const clearChatHistory = useCallback(() => {
    dispatch({
      type: AI_ACTIONS.ADD_CHAT_MESSAGE,
      payload: { type: 'system', content: 'Chat history cleared' }
    });
  }, []);

  // Clear suggestions
  const clearSuggestions = useCallback(() => {
    dispatch({ type: AI_ACTIONS.CLEAR_SUGGESTIONS });
  }, []);

  const value = {
    // State
    ...state,
    
    // Actions
    toggleAI,
    startListening,
    stopListening,
    processRequest,
    getCodeSuggestions,
    setMode,
    updateSettings,
    clearChatHistory,
    clearSuggestions
  };

  return (
    <AIContext.Provider value={value}>
      {children}
    </AIContext.Provider>
  );
};

// Hook to use AI context
export const useAIContext = () => {
  const context = useContext(AIContext);
  if (!context) {
    throw new Error('useAIContext must be used within an AIProvider');
  }
  return context;
};

// Simulate AI response (replace with actual API calls)
const simulateAIResponse = async (input, mode, context) => {
  // Simulate API delay
  await new Promise(resolve => setTimeout(resolve, 1000 + Math.random() * 2000));

  const responses = {
    assistant: {
      content: `I can help you with that. Based on your input "${input}", here are some suggestions...`,
      suggestions: [
        {
          id: Date.now() + 1,
          type: 'code',
          content: 'Consider using async/await for better readability',
          confidence: 0.9
        }
      ]
    },
    'code-review': {
      content: `Code review completed. I found ${Math.floor(Math.random() * 3) + 1} potential improvements...`,
      suggestions: [
        {
          id: Date.now() + 2,
          type: 'improvement',
          content: 'Consider extracting this logic into a separate function',
          confidence: 0.85
        }
      ]
    },
    debug: {
      content: `Debugging analysis: The issue might be related to ${context.language || 'JavaScript'} execution...`,
      suggestions: [
        {
          id: Date.now() + 3,
          type: 'fix',
          content: 'Check for null/undefined values before accessing properties',
          confidence: 0.8
        }
      ]
    },
    explain: {
      content: `Let me explain this concept: ${input} refers to...`,
      suggestions: []
    }
  };

  return responses[mode] || responses.assistant;
};

// Simulate code suggestions
const simulateCodeSuggestions = async (code, language, cursor) => {
  await new Promise(resolve => setTimeout(resolve, 500));

  return [
    {
      id: Date.now() + Math.random(),
      type: 'completion',
      content: 'console.log(',
      confidence: 0.9,
      range: { start: cursor, end: cursor }
    },
    {
      id: Date.now() + Math.random(),
      type: 'completion', 
      content: 'const ',
      confidence: 0.8,
      range: { start: cursor, end: cursor }
    }
  ];
};

export default useAIContext;