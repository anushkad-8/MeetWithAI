const mongoose = require('mongoose');

const codeReferenceSchema = new mongoose.Schema({
  type: {
    type: String,
    enum: ['function', 'variable', 'class', 'module', 'file', 'line', 'concept'],
    required: true
  },
  name: {
    type: String,
    required: true
  },
  filePath: String,
  lineNumber: Number,
  context: String,
  confidence: {
    type: Number,
    min: 0,
    max: 1,
    default: 0.5
  }
});

const aiInsightSchema = new mongoose.Schema({
  type: {
    type: String,
    enum: ['explanation', 'warning', 'suggestion', 'context', 'definition'],
    required: true
  },
  content: {
    type: String,
    required: true
  },
  confidence: {
    type: Number,
    min: 0,
    max: 1,
    default: 0.5
  },
  relatedReferences: [String], // References to code elements
  priority: {
    type: String,
    enum: ['low', 'medium', 'high', 'critical'],
    default: 'medium'
  }
});

const participantReactionSchema = new mongoose.Schema({
  participantId: {
    type: String,
    required: true
  },
  reactionType: {
    type: String,
    enum: ['helpful', 'not_helpful', 'confusing', 'clear', 'too_detailed', 'too_brief'],
    required: true
  },
  timestamp: {
    type: Date,
    default: Date.now
  }
});

const chatLogSchema = new mongoose.Schema({
  sessionId: {
    type: String,
    required: true,
    index: true
  },
  participantId: {
    type: String,
    required: true,
    index: true
  },
  participantName: {
    type: String,
    default: 'Anonymous'
  },
  type: {
    type: String,
    enum: ['audio', 'text', 'system', 'ai_intervention', 'code_reference'],
    required: true
  },
  content: {
    type: String,
    required: true
  },
  // Original audio data metadata
  audioMetadata: {
    duration: Number, // in seconds
    sampleRate: Number,
    channels: Number,
    format: String,
    size: Number // in bytes
  },
  // Transcription confidence and alternatives
  transcription: {
    primary: String,
    alternatives: [String],
    confidence: {
      type: Number,
      min: 0,
      max: 1
    },
    language: String
  },
  // AI-detected code references
  codeReferences: [codeReferenceSchema],
  // AI-generated insights and explanations
  aiInsights: [aiInsightSchema],
  // Context information
  contextData: {
    currentFile: String,
    currentFunction: String,
    recentTopics: [String],
    conversationFlow: String
  },
  // Interaction metadata
  interactionData: {
    duration: Number, // how long the participant spoke
    pausesBefore: Number, // silence before speaking
    pausesAfter: Number, // silence after speaking
    interruptedSpeaker: String, // if this interrupted someone
    responseToMessage: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ChatLog'
    }
  },
  // AI intervention details
  aiIntervention: {
    triggered: {
      type: Boolean,
      default: false
    },
    reason: {
      type: String,
      enum: ['knowledge_gap', 'code_reference', 'confusion_detected', 'proactive_help']
    },
    interventionType: {
      type: String,
      enum: ['inline_explanation', 'code_popup', 'suggestion', 'clarification']
    },
    wasHelpful: Boolean, // user feedback
    dismissedBy: String // participantId who dismissed it
  },
  // Participant reactions and feedback
  reactions: [participantReactionSchema],
  // Tagging and categorization
  tags: [{
    type: String,
    category: {
      type: String,
      enum: ['topic', 'difficulty', 'concept', 'technology', 'decision']
    },
    confidence: Number
  }],
  // Learning and educational value
  educationalValue: {
    knowledgeLevel: {
      type: String,
      enum: ['beginner', 'intermediate', 'advanced']
    },
    concepts: [String],
    learningOpportunity: Boolean,
    skillsDiscussed: [String]
  },
  // Message importance and priority
  importance: {
    type: String,
    enum: ['low', 'medium', 'high', 'critical'],
    default: 'medium'
  },
  isKeyDecision: {
    type: Boolean,
    default: false
  },
  isActionItem: {
    type: Boolean,
    default: false
  },
  // Timestamp and ordering
  timestamp: {
    type: Date,
    default: Date.now,
    index: true
  },
  sequenceNumber: {
    type: Number,
    required: true
  },
  // Processing status
  processingStatus: {
    transcribed: {
      type: Boolean,
      default: false
    },
    analyzed: {
      type: Boolean,
      default: false
    },
    aiProcessed: {
      type: Boolean,
      default: false
    },
    errors: [String]
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Indexes for efficient querying
chatLogSchema.index({ sessionId: 1, timestamp: 1 });
chatLogSchema.index({ sessionId: 1, sequenceNumber: 1 });
chatLogSchema.index({ sessionId: 1, participantId: 1 });
chatLogSchema.index({ sessionId: 1, type: 1 });
chatLogSchema.index({ 'aiIntervention.triggered': 1, timestamp: 1 });
chatLogSchema.index({ isKeyDecision: 1, sessionId: 1 });
chatLogSchema.index({ isActionItem: 1, sessionId: 1 });

// Virtual for formatted timestamp
chatLogSchema.virtual('formattedTime').get(function() {
  return this.timestamp.toLocaleTimeString();
});

// Virtual for message duration in human-readable format
chatLogSchema.virtual('durationFormatted').get(function() {
  if (!this.audioMetadata?.duration) return null;
  const duration = this.audioMetadata.duration;
  const minutes = Math.floor(duration / 60);
  const seconds = Math.floor(duration % 60);
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
});

// Static methods for common queries
chatLogSchema.statics.findBySession = function(sessionId, options = {}) {
  const query = this.find({ sessionId });
  
  if (options.startTime) {
    query.where('timestamp').gte(options.startTime);
  }
  if (options.endTime) {
    query.where('timestamp').lte(options.endTime);
  }
  if (options.participantId) {
    query.where('participantId').equals(options.participantId);
  }
  if (options.type) {
    query.where('type').equals(options.type);
  }
  
  return query.sort({ sequenceNumber: 1 });
};

chatLogSchema.statics.findRecentMessages = function(sessionId, limit = 10) {
  return this.find({ sessionId })
    .sort({ timestamp: -1 })
    .limit(limit);
};

chatLogSchema.statics.findKeyDecisions = function(sessionId) {
  return this.find({ sessionId, isKeyDecision: true })
    .sort({ timestamp: 1 });
};

chatLogSchema.statics.findActionItems = function(sessionId) {
  return this.find({ sessionId, isActionItem: true })
    .sort({ timestamp: 1 });
};

chatLogSchema.statics.findAIInterventions = function(sessionId) {
  return this.find({ 
    sessionId, 
    'aiIntervention.triggered': true 
  }).sort({ timestamp: 1 });
};

chatLogSchema.statics.getSessionStats = function(sessionId) {
  return this.aggregate([
    { $match: { sessionId } },
    {
      $group: {
        _id: '$participantId',
        messageCount: { $sum: 1 },
        audioTime: { $sum: '$audioMetadata.duration' },
        aiInterventions: {
          $sum: { $cond: ['$aiIntervention.triggered', 1, 0] }
        },
        keyDecisions: {
          $sum: { $cond: ['$isKeyDecision', 1, 0] }
        }
      }
    }
  ]);
};

// Instance methods
chatLogSchema.methods.addReaction = function(participantId, reactionType) {
  // Remove existing reaction from this participant
  this.reactions = this.reactions.filter(r => r.participantId !== participantId);
  
  // Add new reaction
  this.reactions.push({
    participantId,
    reactionType,
    timestamp: new Date()
  });
  
  return this.save();
};

chatLogSchema.methods.markAsKeyDecision = function(reason) {
  this.isKeyDecision = true;
  if (reason) {
    this.tags.push({
      type: reason,
      category: 'decision',
      confidence: 1.0
    });
  }
  return this.save();
};

chatLogSchema.methods.markAsActionItem = function() {
  this.isActionItem = true;
  return this.save();
};

chatLogSchema.methods.addAIInsight = function(insight) {
  this.aiInsights.push(insight);
  this.aiIntervention.triggered = true;
  this.aiIntervention.reason = insight.type;
  return this.save();
};

// Pre-save middleware
chatLogSchema.pre('save', function(next) {
  if (this.isNew) {
    // Auto-generate sequence number
    this.constructor.countDocuments({ sessionId: this.sessionId })
      .then(count => {
        this.sequenceNumber = count + 1;
        next();
      })
      .catch(next);
  } else {
    next();
  }
});

// Post-save middleware for real-time updates
chatLogSchema.post('save', function(doc) {
  // Emit to WebSocket for real-time updates
  const io = require('../server').io;
  if (io) {
    io.to(doc.sessionId).emit('chatLogUpdate', doc);
  }
});

module.exports = mongoose.model('ChatLog', chatLogSchema);