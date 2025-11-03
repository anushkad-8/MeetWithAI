const { NlpManager } = require('node-nlp');
const OpenAI = require('openai');
const logger = require('../utils/logger');

class SpeechProcessingService {
  constructor() {
    this.openai = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY,
    });
    this.nlpManager = new NlpManager({ languages: ['en'] });
    this.initializeNLP();
  }

  async initializeNLP() {
    try {
      // Add training data for code-related intents
      this.nlpManager.addDocument('en', 'look at function %entity%', 'code.reference');
      this.nlpManager.addDocument('en', 'check the %entity% method', 'code.reference');
      this.nlpManager.addDocument('en', 'see %entity% variable', 'code.reference');
      this.nlpManager.addDocument('en', 'what is %entity%', 'code.query');
      this.nlpManager.addDocument('en', 'explain %entity%', 'code.explain');
      this.nlpManager.addDocument('en', 'how does %entity% work', 'code.explain');
      this.nlpManager.addDocument('en', 'this %entity% class', 'code.reference');
      this.nlpManager.addDocument('en', 'that %entity% component', 'code.reference');
      this.nlpManager.addDocument('en', 'the %entity% file', 'code.reference');

      await this.nlpManager.train();
      logger.info('NLP Manager trained successfully');
    } catch (error) {
      logger.error('Failed to initialize NLP:', error);
    }
  }

  /**
   * Process speech transcript and extract code references
   */
  async processTranscript(transcript, codeContext = {}) {
    try {
      logger.info('Processing transcript:', { transcript });

      const result = {
        originalText: transcript,
        codeReferences: [],
        needsAIIntervention: false,
        suggestions: [],
        entities: []
      };

      // Extract code references using NLP
      const nlpResult = await this.nlpManager.process('en', transcript);
      
      // Extract entities and references
      const entities = this.extractCodeEntities(transcript, codeContext);
      result.entities = entities;

      // Check if AI intervention is needed
      result.needsAIIntervention = this.shouldIntervenAI(transcript, entities, nlpResult);

      if (result.needsAIIntervention) {
        // Get contextual suggestions from AI
        result.suggestions = await this.getContextualSuggestions(transcript, entities, codeContext);
        
        // Map entities to code references
        result.codeReferences = await this.mapEntitiesToCode(entities, codeContext);
      }

      logger.info('Transcript processed successfully', { 
        entitiesFound: entities.length,
        needsIntervention: result.needsAIIntervention 
      });

      return result;
    } catch (error) {
      logger.error('Error processing transcript:', error);
      throw error;
    }
  }

  /**
   * Extract code-related entities from transcript
   */
  extractCodeEntities(transcript, codeContext) {
    const entities = [];
    const text = transcript.toLowerCase();

    // Common programming keywords and patterns
    const codePatterns = [
      // Function/method references
      /\b([a-zA-Z_][a-zA-Z0-9_]*)\s*\(/g,
      // Variable references  
      /\bthe\s+([a-zA-Z_][a-zA-Z0-9_]*)\s+(?:variable|var|const|let)\b/g,
      // Class/component references
      /\b([A-Z][a-zA-Z0-9_]*)\s+(?:class|component)\b/g,
      // File references
      /\b([a-zA-Z0-9_-]+\.(?:js|jsx|ts|tsx|py|java|cpp|c))\b/g,
      // General identifiers mentioned in context
      /\b(?:this|that|the)\s+([a-zA-Z_][a-zA-Z0-9_]*)\b/g
    ];

    codePatterns.forEach(pattern => {
      let match;
      while ((match = pattern.exec(text)) !== null) {
        const entity = match[1];
        if (entity && entity.length > 1) {
          entities.push({
            text: entity,
            type: this.classifyEntity(entity, codeContext),
            position: match.index,
            confidence: this.calculateConfidence(entity, codeContext)
          });
        }
      }
    });

    // Remove duplicates and sort by confidence
    const uniqueEntities = entities
      .filter((entity, index, self) => 
        index === self.findIndex(e => e.text === entity.text)
      )
      .sort((a, b) => b.confidence - a.confidence);

    return uniqueEntities;
  }

  /**
   * Classify entity type based on context
   */
  classifyEntity(entity, codeContext) {
    if (!codeContext.files) return 'unknown';

    const allCode = JSON.stringify(codeContext.files).toLowerCase();
    
    if (allCode.includes(`function ${entity.toLowerCase()}`) || 
        allCode.includes(`const ${entity.toLowerCase()} =`) ||
        allCode.includes(`${entity.toLowerCase()}(`)) {
      return 'function';
    }
    
    if (allCode.includes(`class ${entity}`) || 
        entity.charAt(0) === entity.charAt(0).toUpperCase()) {
      return 'class';
    }
    
    if (allCode.includes(`${entity.toLowerCase()}.js`) || 
        allCode.includes(`${entity.toLowerCase()}.jsx`)) {
      return 'file';
    }
    
    if (allCode.includes(`let ${entity.toLowerCase()}`) || 
        allCode.includes(`const ${entity.toLowerCase()}`) ||
        allCode.includes(`var ${entity.toLowerCase()}`)) {
      return 'variable';
    }

    return 'identifier';
  }

  /**
   * Calculate confidence score for entity
   */
  calculateConfidence(entity, codeContext) {
    let confidence = 0.5; // Base confidence

    if (!codeContext.files) return confidence;

    const allCode = JSON.stringify(codeContext.files).toLowerCase();
    const entityLower = entity.toLowerCase();

    // Boost confidence if entity appears in code
    const occurrences = (allCode.match(new RegExp(entityLower, 'g')) || []).length;
    confidence += Math.min(occurrences * 0.1, 0.4);

    // Boost for camelCase (likely identifiers)
    if (/^[a-z]+[A-Z]/.test(entity)) {
      confidence += 0.1;
    }

    // Boost for PascalCase (likely classes)
    if (/^[A-Z][a-z]/.test(entity)) {
      confidence += 0.1;
    }

    return Math.min(confidence, 1.0);
  }

  /**
   * Determine if AI intervention is needed
   */
  shouldIntervenAI(transcript, entities, nlpResult) {
    // AI should intervene if:
    // 1. Code entities are detected
    // 2. Question words are present
    // 3. NLP detects code-related intents
    
    const questionWords = ['what', 'how', 'why', 'where', 'explain', 'show', 'look'];
    const hasQuestions = questionWords.some(word => 
      transcript.toLowerCase().includes(word)
    );

    const hasCodeEntities = entities.length > 0;
    const hasCodeIntent = nlpResult.intent && nlpResult.intent.startsWith('code.');

    return hasCodeEntities && (hasQuestions || hasCodeIntent || nlpResult.score > 0.7);
  }

  /**
   * Get contextual suggestions from OpenAI
   */
  async getContextualSuggestions(transcript, entities, codeContext) {
    try {
      const prompt = this.buildContextualPrompt(transcript, entities, codeContext);
      
      const response = await this.openai.chat.completions.create({
        model: 'gpt-3.5-turbo',
        messages: [
          {
            role: 'system',
            content: 'You are an AI assistant helping developers during pair programming. Provide brief, helpful explanations about code references mentioned in conversation.'
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        max_tokens: 200,
        temperature: 0.3
      });

      const suggestion = response.choices[0]?.message?.content?.trim();
      return suggestion ? [suggestion] : [];
    } catch (error) {
      logger.error('Error getting AI suggestions:', error);
      return [];
    }
  }

  /**
   * Build contextual prompt for AI
   */
  buildContextualPrompt(transcript, entities, codeContext) {
    const entityList = entities.map(e => `${e.text} (${e.type})`).join(', ');
    
    let prompt = `In a pair programming conversation, someone said: "${transcript}"\n`;
    
    if (entities.length > 0) {
      prompt += `\nCode entities detected: ${entityList}\n`;
    }

    if (codeContext.currentFile) {
      prompt += `\nCurrently viewing: ${codeContext.currentFile}\n`;
    }

    if (codeContext.files && Object.keys(codeContext.files).length > 0) {
      const fileList = Object.keys(codeContext.files).slice(0, 5).join(', ');
      prompt += `\nAvailable files: ${fileList}\n`;
    }

    prompt += '\nProvide a brief, helpful explanation or context for what was mentioned. Focus on being concise and relevant to pair programming.';

    return prompt;
  }

  /**
   * Map entities to actual code references
   */
  async mapEntitiesToCode(entities, codeContext) {
    const codeReferences = [];

    if (!codeContext.files) return codeReferences;

    for (const entity of entities) {
      const reference = await this.findCodeReference(entity, codeContext);
      if (reference) {
        codeReferences.push(reference);
      }
    }

    return codeReferences;
  }

  /**
   * Find actual code reference for entity
   */
  async findCodeReference(entity, codeContext) {
    const { text, type } = entity;
    
    // Search through files for the entity
    for (const [filename, content] of Object.entries(codeContext.files)) {
      const lines = content.split('\n');
      
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        const lowerLine = line.toLowerCase();
        const lowerText = text.toLowerCase();

        // Check for various patterns
        if (this.matchesPattern(lowerLine, lowerText, type)) {
          return {
            entity: text,
            file: filename,
            line: i + 1,
            code: line.trim(),
            type: type,
            context: this.getCodeContext(lines, i)
          };
        }
      }
    }

    return null;
  }

  /**
   * Check if line matches entity pattern
   */
  matchesPattern(line, entityText, type) {
    switch (type) {
      case 'function':
        return line.includes(`function ${entityText}`) || 
               line.includes(`const ${entityText} =`) ||
               line.includes(`${entityText}(`);
      
      case 'class':
        return line.includes(`class ${entityText}`) ||
               line.includes(`export class ${entityText}`);
      
      case 'variable':
        return line.includes(`let ${entityText}`) ||
               line.includes(`const ${entityText}`) ||
               line.includes(`var ${entityText}`);
      
      default:
        return line.includes(entityText);
    }
  }

  /**
   * Get surrounding code context
   */
  getCodeContext(lines, lineIndex, contextSize = 2) {
    const start = Math.max(0, lineIndex - contextSize);
    const end = Math.min(lines.length, lineIndex + contextSize + 1);
    
    return {
      before: lines.slice(start, lineIndex),
      current: lines[lineIndex],
      after: lines.slice(lineIndex + 1, end)
    };
  }

  /**
   * Process real-time audio chunk
   */
  async processAudioChunk(audioBuffer, sessionId) {
    try {
      // This would integrate with speech-to-text API
      // For now, return placeholder
      logger.info('Processing audio chunk for session:', sessionId);
      
      return {
        sessionId,
        timestamp: new Date(),
        status: 'processed'
      };
    } catch (error) {
      logger.error('Error processing audio chunk:', error);
      throw error;
    }
  }

  /**
   * Generate conversation summary
   */
  async generateConversationSummary(transcripts) {
    try {
      const conversationText = transcripts
        .map(t => `${t.speaker}: ${t.text}`)
        .join('\n');

      const response = await this.openai.chat.completions.create({
        model: 'gpt-3.5-turbo',
        messages: [
          {
            role: 'system',
            content: 'Summarize this pair programming conversation, highlighting key decisions, code references, and important points discussed.'
          },
          {
            role: 'user',
            content: conversationText
          }
        ],
        max_tokens: 300,
        temperature: 0.3
      });

      return response.choices[0]?.message?.content?.trim() || 'No summary available';
    } catch (error) {
      logger.error('Error generating conversation summary:', error);
      return 'Error generating summary';
    }
  }
}

module.exports = new SpeechProcessingService();