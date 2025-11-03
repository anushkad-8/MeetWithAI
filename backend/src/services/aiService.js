const OpenAI = require('openai');
const codeAnalysisService = require('./codeAnalysisService');
const logger = require('../utils/logger');

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

class AIService {
  async analyzeConversation(transcript, codeContext) {
    try {
      const prompt = `
        Analyze this pair programming conversation and identify:
        1. Code references (functions, variables, files mentioned)
        2. Concepts that need explanation
        3. Knowledge gaps between participants
        4. Action items or decisions made
        
        Conversation: ${transcript}
        Code Context: ${JSON.stringify(codeContext, null, 2)}
        
        Respond in JSON format with:
        {
          "references": [{"type": "function|variable|file", "name": "", "context": ""}],
          "explanations": [{"concept": "", "explanation": "", "relevantCode": ""}],
          "knowledgeGaps": [{"participant": "", "topic": "", "suggestion": ""}],
          "actionItems": [""],
          "summary": ""
        }
      `;

      const response = await openai.chat.completions.create({
        model: "gpt-4",
        messages: [{ role: "user", content: prompt }],
        max_tokens: 1500,
        temperature: 0.3,
      });

      return JSON.parse(response.choices[0].message.content);
    } catch (error) {
      logger.error('AI analysis failed:', error);
      throw error;
    }
  }

  async generateContextualHelp(reference, codebase) {
    try {
      const relatedCode = await codeAnalysisService.findRelatedCode(reference, codebase);
      
      const prompt = `
        Provide contextual help for "${reference}" in this codebase.
        
        Related code:
        ${relatedCode}
        
        Provide:
        1. Brief explanation of what this is
        2. How it's used in the codebase
        3. Related functions/files
        4. Usage examples if applicable
        
        Keep it concise but informative.
      `;

      const response = await openai.chat.completions.create({
        model: "gpt-3.5-turbo",
        messages: [{ role: "user", content: prompt }],
        max_tokens: 500,
        temperature: 0.2,
      });

      return response.choices[0].message.content;
    } catch (error) {
      logger.error('Contextual help generation failed:', error);
      throw error;
    }
  }

  async identifyReferences(text, codeContext) {
    const references = [];
    
    // Extract potential code references using regex patterns
    const patterns = {
      functions: /\b[a-zA-Z_][a-zA-Z0-9_]*\(\)/g,
      variables: /\b[a-zA-Z_][a-zA-Z0-9_]*\b/g,
      files: /\b[a-zA-Z0-9_-]+\.(js|jsx|ts|tsx|py|java|cpp|c|h)\b/g,
    };

    for (const [type, pattern] of Object.entries(patterns)) {
      const matches = text.match(pattern) || [];
      for (const match of matches) {
        if (this.existsInCodebase(match, codeContext)) {
          references.push({
            type,
            name: match,
            context: this.getContext(match, codeContext)
          });
        }
      }
    }

    return references;
  }

  existsInCodebase(reference, codeContext) {
    // Check if reference exists in the provided code context
    return codeContext.symbols && codeContext.symbols.includes(reference);
  }

  getContext(reference, codeContext) {
    // Return context for the reference from codebase
    return codeContext.definitions && codeContext.definitions[reference] || '';
  }
}

module.exports = new AIService();