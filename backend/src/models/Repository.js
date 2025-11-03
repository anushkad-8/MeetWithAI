const mongoose = require('mongoose');

const fileNodeSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true
  },
  path: {
    type: String,
    required: true
  },
  type: {
    type: String,
    enum: ['file', 'directory'],
    required: true
  },
  extension: String,
  size: Number, // in bytes
  lastModified: Date,
  children: [this], // For directory structure
  language: String, // Programming language detected
  isExecutable: Boolean,
  isBinary: Boolean
});

const analysisResultSchema = new mongoose.Schema({
  filePath: {
    type: String,
    required: true
  },
  language: String,
  functions: [{
    name: String,
    lineStart: Number,
    lineEnd: Number,
    parameters: [String],
    returnType: String,
    complexity: Number,
    documentation: String
  }],
  classes: [{
    name: String,
    lineStart: Number,
    lineEnd: Number,
    methods: [String],
    properties: [String],
    inheritance: [String]
  }],
  variables: [{
    name: String,
    type: String,
    scope: String,
    lineNumber: Number
  }],
  imports: [{
    module: String,
    items: [String],
    lineNumber: Number,
    isLocal: Boolean
  }],
  exports: [{
    name: String,
    type: String,
    lineNumber: Number
  }],
  dependencies: [String],
  codeMetrics: {
    linesOfCode: Number,
    complexity: Number,
    maintainabilityIndex: Number,
    technicalDebt: Number
  },
  lastAnalyzed: {
    type: Date,
    default: Date.now
  }
});

const repositorySchema = new mongoose.Schema({
  // Basic repository information
  repoUrl: {
    type: String,
    required: true
  },
  sessionId: {
    type: String,
    required: true,
    index: true
  },
  localPath: {
    type: String,
    required: true
  },
  // Repository metadata
  name: String,
  description: String,
  owner: String,
  mainBranch: {
    type: String,
    default: 'main'
  },
  currentBranch: String,
  // Repository structure
  structure: fileNodeSchema,
  // Language and technology information
  languages: [{
    name: String,
    percentage: Number,
    fileCount: Number,
    linesOfCode: Number
  }],
  frameworks: [String],
  dependencies: [{
    name: String,
    version: String,
    type: {
      type: String,
      enum: ['runtime', 'dev', 'peer', 'optional']
    },
    manager: String // npm, pip, composer, etc.
  }],
  // Code analysis results
  analysisResults: [analysisResultSchema],
  // Cached analysis data
  analysisCache: {
    symbols: Map, // Function/class/variable lookup
    references: Map, // Where symbols are used
    callGraph: Map, // Function call relationships
    dependencyGraph: Map, // File dependency relationships
    codeIndex: Map // Full-text search index
  },
  // Repository statistics
  statistics: {
    totalFiles: Number,
    totalLines: Number,
    totalSize: Number, // in bytes
    filesByLanguage: Map,
    complexityDistribution: {
      low: Number,
      medium: Number,
      high: Number,
      critical: Number
    },
    testCoverage: Number
  },
  // Git information
  gitInfo: {
    remoteUrl: String,
    lastCommit: {
      hash: String,
      message: String,
      author: String,
      date: Date
    },
    totalCommits: Number,
    contributors: [String]
  },
  // Analysis metadata
  lastAnalyzed: {
    type: Date,
    default: Date.now
  },
  analysisVersion: {
    type: String,
    default: '1.0'
  },
  isAnalyzing: {
    type: Boolean,
    default: false
  },
  analysisProgress: {
    type: Number, // 0-100
    default: 0
  },
  analysisErrors: [String],
  // Access and permissions
  accessLevel: {
    type: String,
    enum: ['public', 'private'],
    default: 'private'
  },
  allowedParticipants: [String], // participantIds
  // Status
  status: {
    type: String,
    enum: ['initializing', 'ready', 'updating', 'error'],
    default: 'initializing'
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Indexes for efficient querying
repositorySchema.index({ sessionId: 1 });
repositorySchema.index({ repoUrl: 1, sessionId: 1 }, { unique: true });
repositorySchema.index({ 'analysisResults.filePath': 1 });
repositorySchema.index({ 'languages.name': 1 });
repositorySchema.index({ status: 1 });

// Virtual for repository size in human-readable format
repositorySchema.virtual('formattedSize').get(function() {
  if (!this.statistics?.totalSize) return 'Unknown';
  
  const sizes = ['B', 'KB', 'MB', 'GB'];
  let size = this.statistics.totalSize;
  let unit = 0;
  
  while (size >= 1024 && unit < sizes.length - 1) {
    size /= 1024;
    unit++;
  }
  
  return `${size.toFixed(1)} ${sizes[unit]}`;
});

// Virtual for analysis freshness
repositorySchema.virtual('analysisFreshness').get(function() {
  if (!this.lastAnalyzed) return 'never';
  
  const now = new Date();
  const diff = now - this.lastAnalyzed;
  const hours = Math.floor(diff / (1000 * 60 * 60));
  
  if (hours < 1) return 'fresh';
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
});

// Static methods
repositorySchema.statics.findBySession = function(sessionId) {
  return this.findOne({ sessionId, status: { $ne: 'error' } });
};

repositorySchema.statics.findReadyRepository = function(sessionId) {
  return this.findOne({ sessionId, status: 'ready' });
};

repositorySchema.statics.getAnalysisProgress = function(sessionId) {
  return this.findOne({ sessionId }, 'analysisProgress isAnalyzing status');
};

// Instance methods
repositorySchema.methods.updateAnalysisProgress = function(progress, status) {
  this.analysisProgress = progress;
  if (status) this.status = status;
  return this.save();
};

repositorySchema.methods.addAnalysisResult = function(filePath, analysisData) {
  // Remove existing analysis for this file
  this.analysisResults = this.analysisResults.filter(
    result => result.filePath !== filePath
  );
  
  // Add new analysis
  this.analysisResults.push({
    filePath,
    ...analysisData,
    lastAnalyzed: new Date()
  });
  
  // Update cache
  this.updateAnalysisCache(filePath, analysisData);
  
  return this.save();
};

repositorySchema.methods.updateAnalysisCache = function(filePath, analysisData) {
  if (!this.analysisCache) {
    this.analysisCache = {
      symbols: new Map(),
      references: new Map(),
      callGraph: new Map(),
      dependencyGraph: new Map(),
      codeIndex: new Map()
    };
  }
  
  // Update symbols cache
  const symbols = this.analysisCache.symbols || new Map();
  
  // Add functions
  if (analysisData.functions) {
    analysisData.functions.forEach(func => {
      symbols.set(`${filePath}:${func.name}`, {
        type: 'function',
        name: func.name,
        filePath,
        lineStart: func.lineStart,
        lineEnd: func.lineEnd,
        parameters: func.parameters
      });
    });
  }
  
  // Add classes
  if (analysisData.classes) {
    analysisData.classes.forEach(cls => {
      symbols.set(`${filePath}:${cls.name}`, {
        type: 'class',
        name: cls.name,
        filePath,
        lineStart: cls.lineStart,
        lineEnd: cls.lineEnd,
        methods: cls.methods
      });
    });
  }
  
  this.analysisCache.symbols = symbols;
  this.markModified('analysisCache');
};

repositorySchema.methods.findSymbol = function(symbolName, symbolType) {
  if (!this.analysisCache?.symbols) return null;
  
  const symbols = Array.from(this.analysisCache.symbols.values());
  return symbols.find(symbol => 
    symbol.name === symbolName && 
    (!symbolType || symbol.type === symbolType)
  );
};

repositorySchema.methods.searchSymbols = function(query, options = {}) {
  if (!this.analysisCache?.symbols) return [];
  
  const symbols = Array.from(this.analysisCache.symbols.values());
  const { type, filePath, limit = 50 } = options;
  
  let results = symbols.filter(symbol => {
    if (type && symbol.type !== type) return false;
    if (filePath && symbol.filePath !== filePath) return false;
    return symbol.name.toLowerCase().includes(query.toLowerCase());
  });
  
  return results.slice(0, limit);
};

repositorySchema.methods.getFileAnalysis = function(filePath) {
  return this.analysisResults.find(result => result.filePath === filePath);
};

repositorySchema.methods.updateStatistics = function() {
  const stats = {
    totalFiles: 0,
    totalLines: 0,
    totalSize: 0,
    filesByLanguage: new Map(),
    complexityDistribution: { low: 0, medium: 0, high: 0, critical: 0 }
  };
  
  this.analysisResults.forEach(result => {
    stats.totalFiles++;
    stats.totalLines += result.codeMetrics?.linesOfCode || 0;
    
    if (result.language) {
      const langStats = stats.filesByLanguage.get(result.language) || { files: 0, lines: 0 };
      langStats.files++;
      langStats.lines += result.codeMetrics?.linesOfCode || 0;
      stats.filesByLanguage.set(result.language, langStats);
    }
    
    // Update complexity distribution
    const complexity = result.codeMetrics?.complexity || 0;
    if (complexity < 5) stats.complexityDistribution.low++;
    else if (complexity < 10) stats.complexityDistribution.medium++;
    else if (complexity < 20) stats.complexityDistribution.high++;
    else stats.complexityDistribution.critical++;
  });
  
  this.statistics = stats;
  return this.save();
};

repositorySchema.methods.clearAnalysisCache = function() {
  this.analysisCache = {
    symbols: new Map(),
    references: new Map(),
    callGraph: new Map(),
    dependencyGraph: new Map(),
    codeIndex: new Map()
  };
  this.markModified('analysisCache');
  return this.save();
};

// Pre-save middleware
repositorySchema.pre('save', function(next) {
  if (this.isModified('analysisResults')) {
    // Update statistics when analysis results change
    this.updateStatistics();
  }
  next();
});

// Post-save middleware for real-time updates
repositorySchema.post('save', function(doc) {
  // Emit to WebSocket for real-time updates
  const io = require('../server').io;
  if (io) {
    io.to(doc.sessionId).emit('repositoryUpdate', {
      sessionId: doc.sessionId,
      status: doc.status,
      analysisProgress: doc.analysisProgress,
      statistics: doc.statistics
    });
  }
});

module.exports = mongoose.model('Repository', repositorySchema);