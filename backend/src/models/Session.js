const mongoose = require('mongoose');

const participantSchema = new mongoose.Schema({
  participantId: {
    type: String,
    required: true
  },
  name: {
    type: String,
    default: 'Anonymous'
  },
  role: {
    type: String,
    enum: ['host', 'participant', 'observer'],
    default: 'participant'
  },
  joinedAt: {
    type: Date,
    default: Date.now
  },
  leftAt: Date,
  isActive: {
    type: Boolean,
    default: true
  },
  // Audio/Video status
  audioEnabled: {
    type: Boolean,
    default: true
  },
  videoEnabled: {
    type: Boolean,
    default: false
  },
  // Participant capabilities
  permissions: [{
    type: String,
    enum: ['speak', 'mute_others', 'share_screen', 'control_ai', 'manage_repository']
  }],
  // Experience and skill level
  experienceLevel: {
    type: String,
    enum: ['beginner', 'intermediate', 'advanced', 'expert'],
    default: 'intermediate'
  },
  skills: [String], // Programming languages, frameworks, etc.
  // Connection information
  connectionInfo: {
    ip: String,
    userAgent: String,
    lastSeen: {
      type: Date,
      default: Date.now
    },
    connectionQuality: {
      type: String,
      enum: ['excellent', 'good', 'fair', 'poor'],
      default: 'good'
    }
  },
  // Session-specific data
  sessionData: {
    messageCount: {
      type: Number,
      default: 0
    },
    speakingTime: {
      type: Number, // in seconds
      default: 0
    },
    aiInteractionsCount: {
      type: Number,
      default: 0
    },
    helpfulnessRating: Number, // 1-5 scale
    learningGoals: [String]
  }
});

const aiConfigSchema = new mongoose.Schema({
  enabled: {
    type: Boolean,
    default: true
  },
  interventionLevel: {
    type: String,
    enum: ['minimal', 'moderate', 'active', 'proactive'],
    default: 'moderate'
  },
  features: {
    contextualHelp: {
      type: Boolean,
      default: true
    },
    codeExplanation: {
      type: Boolean,
      default: true
    },
    proactiveSuggestions: {
      type: Boolean,
      default: false
    },
    conversationSummary: {
      type: Boolean,
      default: true
    },
    knowledgeGapDetection: {
      type: Boolean,
      default: true
    }
  },
  thresholds: {
    confidenceThreshold: {
      type: Number,
      min: 0,
      max: 1,
      default: 0.7
    },
    interventionDelay: {
      type: Number, // seconds to wait before intervening
      default: 3
    },
    maxInterventionsPerMinute: {
      type: Number,
      default: 2
    }
  },
  customPrompts: {
    systemPrompt: String,
    contextPrompt: String,
    explanationStyle: {
      type: String,
      enum: ['concise', 'detailed', 'beginner-friendly', 'technical'],
      default: 'detailed'
    }
  }
});

const sessionSchema = new mongoose.Schema({
  sessionId: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  name: {
    type: String,
    default: 'Untitled Session'
  },
  description: String,
  // Session status and lifecycle
  status: {
    type: String,
    enum: ['waiting', 'active', 'paused', 'ended', 'archived'],
    default: 'waiting'
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  startedAt: Date,
  endedAt: Date,
  lastActivity: {
    type: Date,
    default: Date.now
  },
  // Participants management
  participants: [participantSchema],
  maxParticipants: {
    type: Number,
    default: 10
  },
  hostId: String, // participantId of the session host
  // Repository and code information
  repository: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Repository'
  },
  currentFile: String, // Currently viewed file
  currentContext: {
    file: String,
    function: String,
    lineNumber: Number,
    topic: String
  },
  // AI configuration
  aiConfig: aiConfigSchema,
  // Session settings
  settings: {
    audioQuality: {
      type: String,
      enum: ['low', 'medium', 'high'],
      default: 'high'
    },
    recordSession: {
      type: Boolean,
      default: false
    },
    allowScreenShare: {
      type: Boolean,
      default: true
    },
    requireApprovalToJoin: {
      type: Boolean,
      default: false
    },
    language: {
      type: String,
      default: 'en'
    }
  },
  // Session analytics
  analytics: {
    totalDuration: Number, // in seconds
    totalMessages: {
      type: Number,
      default: 0
    },
    totalAudioTime: {
      type: Number, // in seconds
      default: 0
    },
    aiInterventions: {
      type: Number,
      default: 0
    },
    codeReferencesDiscussed: {
      type: Number,
      default: 0
    },
    participantEngagement: {
      type: Number, // average engagement score
      default: 0
    },
    knowledgeTransferMetrics: {
      questionsAsked: Number,
      conceptsExplained: Number,
      codeSnippetsShared: Number
    }
  },
  // Session outcomes and summary
  outcomes: {
    keyDecisions: [String],
    actionItems: [String],
    issuesResolved: [String],
    learningPoints: [String],
    nextSteps: [String]
  },
  summary: {
    aiGenerated: String,
    manualNotes: String,
    tags: [String],
    difficulty: {
      type: String,
      enum: ['easy', 'medium', 'hard', 'expert']
    }
  },
  // Privacy and access control
  privacy: {
    isPublic: {
      type: Boolean,
      default: false
    },
    allowRecording: {
      type: Boolean,
      default: false
    },
    shareTranscript: {
      type: Boolean,
      default: true
    }
  },
  // Integration data
  integrations: {
    github: {
      connected: Boolean,
      repoUrl: String,
      accessToken: String // encrypted
    },
    slack: {
      connected: Boolean,
      channelId: String,
      webhookUrl: String
    },
    zoom: {
      connected: Boolean,
      meetingId: String
    }
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Indexes for efficient querying
sessionSchema.index({ sessionId: 1 });
sessionSchema.index({ status: 1, lastActivity: -1 });
sessionSchema.index({ 'participants.participantId': 1 });
sessionSchema.index({ hostId: 1 });
sessionSchema.index({ createdAt: -1 });

// Virtual for session duration
sessionSchema.virtual('duration').get(function() {
  if (!this.startedAt) return 0;
  const endTime = this.endedAt || new Date();
  return Math.floor((endTime - this.startedAt) / 1000); // in seconds
});

// Virtual for active participants count
sessionSchema.virtual('activeParticipantsCount').get(function() {
  return this.participants.filter(p => p.isActive && !p.leftAt).length;
});

// Virtual for formatted duration
sessionSchema.virtual('formattedDuration').get(function() {
  const duration = this.duration;
  const hours = Math.floor(duration / 3600);
  const minutes = Math.floor((duration % 3600) / 60);
  const seconds = duration % 60;
  
  if (hours > 0) {
    return `${hours}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
  }
})
