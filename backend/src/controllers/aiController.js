const aiService = require('../services/aiService');
const codeAnalysisService = require('../services/codeAnalysisService');
const speechProcessingService = require('../services/speechProcessingService');
const ChatLog = require('../models/ChatLog');
const logger = require('../utils/logger');

class AIController {
  // Process audio input and extract context
  async processAudioInput(req, res) {
    try {
      const { sessionId, audioData, participantId } = req.body;

      if (!sessionId || !audioData) {
        return res.status(400).json({ error: 'Session ID and audio data are required' });
      }

      // Convert audio to text
      const transcription = await speechProcessingService.transcribeAudio(audioData);
      
      // Analyze the transcription for code references
      const codeReferences = await codeAnalysisService.extractCodeReferences(transcription, sessionId);
      
      // Generate AI insights based on the context
      const aiInsights = await aiService.generateContextualInsights(transcription, codeReferences, sessionId);

      // Log the interaction
      await ChatLog.create({
        sessionId,
        participantId,
        type: 'audio',
        content: transcription,
        aiInsights: aiInsights,
        codeReferences: codeReferences,
        timestamp: new Date()
      });

      res.json({
        transcription,
        codeReferences,
        aiInsights,
        success: true
      });

    } catch (error) {
      logger.error('Error processing audio input:', error);
      res.status(500).json({ error: 'Failed to process audio input' });
    }
  }

  // Get contextual help for a specific code reference
  async getContextualHelp(req, res) {
    try {
      const { sessionId, codeReference, context } = req.body;

      if (!sessionId || !codeReference) {
        return res.status(400).json({ error: 'Session ID and code reference are required' });
      }

      // Analyze the specific code reference
      const codeContext = await codeAnalysisService.analyzeCodeReference(codeReference, sessionId);
      
      // Generate contextual explanation
      const explanation = await aiService.generateCodeExplanation(codeReference, codeContext, context);

      // Find related code sections
      const relatedSections = await codeAnalysisService.findRelatedCodeSections(codeReference, sessionId);

      res.json({
        explanation,
        codeContext,
        relatedSections,
        success: true
      });

    } catch (error) {
      logger.error('Error getting contextual help:', error);
      res.status(500).json({ error: 'Failed to get contextual help' });
    }
  }

  // Generate live summary of the conversation
  async generateLiveSummary(req, res) {
    try {
      const { sessionId } = req.params;

      if (!sessionId) {
        return res.status(400).json({ error: 'Session ID is required' });
      }

      // Get recent chat logs
      const recentLogs = await ChatLog.find({ sessionId })
        .sort({ timestamp: -1 })
        .limit(50);

      // Generate summary using AI
      const summary = await aiService.generateConversationSummary(recentLogs);

      // Extract key decisions and important points
      const keyDecisions = await aiService.extractKeyDecisions(recentLogs);

      res.json({
        summary,
        keyDecisions,
        totalMessages: recentLogs.length,
        success: true
      });

    } catch (error) {
      logger.error('Error generating live summary:', error);
      res.status(500).json({ error: 'Failed to generate live summary' });
    }
  }

  // Analyze conversation for learning opportunities
  async analyzeLearningOpportunities(req, res) {
    try {
      const { sessionId, participantId } = req.params;

      // Get participant's interaction history
      const participantLogs = await ChatLog.find({ 
        sessionId, 
        participantId 
      }).sort({ timestamp: -1 });

      // Analyze for knowledge gaps and learning opportunities
      const learningInsights = await aiService.analyzeLearningOpportunities(participantLogs, sessionId);

      // Generate personalized recommendations
      const recommendations = await aiService.generatePersonalizedRecommendations(learningInsights, participantId);

      res.json({
        learningInsights,
        recommendations,
        success: true
      });

    } catch (error) {
      logger.error('Error analyzing learning opportunities:', error);
      res.status(500).json({ error: 'Failed to analyze learning opportunities' });
    }
  }

  // Get AI insights for current conversation context
  async getCurrentInsights(req, res) {
    try {
      const { sessionId } = req.params;
      const { currentTopic, recentMessages } = req.body;

      // Analyze current conversation context
      const contextAnalysis = await aiService.analyzeCurrentContext(currentTopic, recentMessages, sessionId);

      // Generate proactive suggestions
      const suggestions = await aiService.generateProactiveSuggestions(contextAnalysis, sessionId);

      // Check for potential knowledge gaps
      const knowledgeGaps = await aiService.identifyKnowledgeGaps(recentMessages, sessionId);

      res.json({
        contextAnalysis,
        suggestions,
        knowledgeGaps,
        success: true
      });

    } catch (error) {
      logger.error('Error getting current insights:', error);
      res.status(500).json({ error: 'Failed to get current insights' });
    }
  }

  // Handle real-time code explanation requests
  async explainCodeSnippet(req, res) {
    try {
      const { sessionId, codeSnippet, language, context } = req.body;

      if (!codeSnippet) {
        return res.status(400).json({ error: 'Code snippet is required' });
      }

      // Analyze the code snippet
      const codeAnalysis = await codeAnalysisService.analyzeCodeSnippet(codeSnippet, language);

      // Generate explanation based on current session context
      const explanation = await aiService.generateCodeExplanation(codeSnippet, codeAnalysis, context);

      // Find similar patterns in the repository
      const similarPatterns = await codeAnalysisService.findSimilarPatterns(codeSnippet, sessionId);

      res.json({
        explanation,
        codeAnalysis,
        similarPatterns,
        success: true
      });

    } catch (error) {
      logger.error('Error explaining code snippet:', error);
      res.status(500).json({ error: 'Failed to explain code snippet' });
    }
  }

  // Get conversation transcript with AI annotations
  async getAnnotatedTranscript(req, res) {
    try {
      const { sessionId } = req.params;
      const { startTime, endTime } = req.query;

      let query = { sessionId };
      
      if (startTime || endTime) {
        query.timestamp = {};
        if (startTime) query.timestamp.$gte = new Date(startTime);
        if (endTime) query.timestamp.$lte = new Date(endTime);
      }

      const chatLogs = await ChatLog.find(query).sort({ timestamp: 1 });

      // Add AI annotations to the transcript
      const annotatedTranscript = await aiService.annotateTranscript(chatLogs);

      // Generate timeline of key events
      const timeline = await aiService.generateTimeline(chatLogs);

      res.json({
        transcript: annotatedTranscript,
        timeline,
        totalMessages: chatLogs.length,
        success: true
      });

    } catch (error) {
      logger.error('Error getting annotated transcript:', error);
      res.status(500).json({ error: 'Failed to get annotated transcript' });
    }
  }
}

module.exports = new AIController();