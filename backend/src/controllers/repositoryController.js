const Repository = require('../models/Repository');
const repositoryService = require('../services/repositoryService');
const codeAnalysisService = require('../services/codeAnalysisService');
const logger = require('../utils/logger');
const path = require('path');
const fs = require('fs').promises;

class RepositoryController {
  // Initialize or connect to a repository
  async initializeRepository(req, res) {
    try {
      const { repoUrl, sessionId, accessToken } = req.body;

      if (!repoUrl || !sessionId) {
        return res.status(400).json({ error: 'Repository URL and session ID are required' });
      }

      // Check if repository already exists
      let repository = await Repository.findOne({ repoUrl, sessionId });

      if (!repository) {
        // Clone or connect to the repository
        const repoData = await repositoryService.cloneRepository(repoUrl, accessToken);
        
        // Analyze repository structure
        const structure = await repositoryService.analyzeRepositoryStructure(repoData.localPath);
        
        // Create repository record
        repository = await Repository.create({
          repoUrl,
          sessionId,
          localPath: repoData.localPath,
          structure,
          languages: repoData.languages,
          mainBranch: repoData.mainBranch,
          lastAnalyzed: new Date(),
          analysisCache: {}
        });

        // Perform initial code analysis
        await codeAnalysisService.analyzeRepositoryCode(repository._id, repoData.localPath);
      }

      res.json({
        repository,
        success: true
      });

    } catch (error) {
      logger.error('Error initializing repository:', error);
      res.status(500).json({ error: 'Failed to initialize repository' });
    }
  }

  // Get repository file structure
  async getFileStructure(req, res) {
    try {
      const { sessionId } = req.params;
      const { path: requestedPath = '' } = req.query;

      const repository = await Repository.findOne({ sessionId });
      if (!repository) {
        return res.status(404).json({ error: 'Repository not found' });
      }

      const structure = await repositoryService.getFileStructure(
        repository.localPath, 
        requestedPath
      );

      res.json({
        structure,
        currentPath: requestedPath,
        success: true
      });

    } catch (error) {
      logger.error('Error getting file structure:', error);
      res.status(500).json({ error: 'Failed to get file structure' });
    }
  }

  // Get file content
  async getFileContent(req, res) {
    try {
      const { sessionId } = req.params;
      const { filePath } = req.query;

      if (!filePath) {
        return res.status(400).json({ error: 'File path is required' });
      }

      const repository = await Repository.findOne({ sessionId });
      if (!repository) {
        return res.status(404).json({ error: 'Repository not found' });
      }

      const content = await repositoryService.getFileContent(repository.localPath, filePath);
      
      // Get file metadata
      const metadata = await repositoryService.getFileMetadata(repository.localPath, filePath);

      // Analyze file for code references
      const codeReferences = await codeAnalysisService.analyzeFileReferences(
        content, 
        filePath, 
        repository._id
      );

      res.json({
        content,
        metadata,
        codeReferences,
        filePath,
        success: true
      });

    } catch (error) {
      logger.error('Error getting file content:', error);
      res.status(500).json({ error: 'Failed to get file content' });
    }
  }

  // Search within repository
  async searchRepository(req, res) {
    try {
      const { sessionId } = req.params;
      const { query, fileTypes, caseSensitive = false } = req.body;

      if (!query) {
        return res.status(400).json({ error: 'Search query is required' });
      }

      const repository = await Repository.findOne({ sessionId });
      if (!repository) {
        return res.status(404).json({ error: 'Repository not found' });
      }

      const searchResults = await repositoryService.searchInRepository(
        repository.localPath,
        query,
        { fileTypes, caseSensitive }
      );

      // Enhance results with context
      const enhancedResults = await codeAnalysisService.enhanceSearchResults(
        searchResults,
        repository._id
      );

      res.json({
        results: enhancedResults,
        query,
        totalMatches: enhancedResults.length,
        success: true
      });

    } catch (error) {
      logger.error('Error searching repository:', error);
      res.status(500).json({ error: 'Failed to search repository' });
    }
  }

  // Get code dependencies for a file
  async getFileDependencies(req, res) {
    try {
      const { sessionId } = req.params;
      const { filePath } = req.query;

      if (!filePath) {
        return res.status(400).json({ error: 'File path is required' });
      }

      const repository = await Repository.findOne({ sessionId });
      if (!repository) {
        return res.status(404).json({ error: 'Repository not found' });
      }

      const dependencies = await codeAnalysisService.analyzeDependencies(
        repository.localPath,
        filePath
      );

      const dependencyGraph = await codeAnalysisService.buildDependencyGraph(
        dependencies,
        repository._id
      );

      res.json({
        dependencies,
        dependencyGraph,
        filePath,
        success: true
      });

    } catch (error) {
      logger.error('Error getting file dependencies:', error);
      res.status(500).json({ error: 'Failed to get file dependencies' });
    }
  }

  // Get function/class definitions
  async getDefinitions(req, res) {
    try {
      const { sessionId } = req.params;
      const { symbol, filePath } = req.query;

      if (!symbol) {
        return res.status(400).json({ error: 'Symbol is required' });
      }

      const repository = await Repository.findOne({ sessionId });
      if (!repository) {
        return res.status(404).json({ error: 'Repository not found' });
      }

      const definitions = await codeAnalysisService.findDefinitions(
        repository.localPath,
        symbol,
        filePath
      );

      const usages = await codeAnalysisService.findUsages(
        repository.localPath,
        symbol,
        filePath
      );

      res.json({
        definitions,
        usages,
        symbol,
        success: true
      });

    } catch (error) {
      logger.error('Error getting definitions:', error);
      res.status(500).json({ error: 'Failed to get definitions' });
    }
  }

  // Update repository (pull latest changes)
  async updateRepository(req, res) {
    try {
      const { sessionId } = req.params;

      const repository = await Repository.findOne({ sessionId });
      if (!repository) {
        return res.status(404).json({ error: 'Repository not found' });
      }

      // Pull latest changes
      const updateResult = await repositoryService.updateRepository(repository.localPath);

      // Re-analyze if there are changes
      if (updateResult.hasChanges) {
        const newStructure = await repositoryService.analyzeRepositoryStructure(repository.localPath);
        
        // Update repository record
        await Repository.findByIdAndUpdate(repository._id, {
          structure: newStructure,
          lastAnalyzed: new Date(),
          $unset: { analysisCache: 1 } // Clear cache
        });

        // Re-analyze changed files
        await codeAnalysisService.analyzeChangedFiles(
          repository._id,
          repository.localPath,
          updateResult.changedFiles
        );
      }

      res.json({
        updateResult,
        success: true
      });

    } catch (error) {
      logger.error('Error updating repository:', error);
      res.status(500).json({ error: 'Failed to update repository' });
    }
  }

  // Get repository statistics
  async getRepositoryStats(req, res) {
    try {
      const { sessionId } = req.params;

      const repository = await Repository.findOne({ sessionId });
      if (!repository) {
        return res.status(404).json({ error: 'Repository not found' });
      }

      const stats = await repositoryService.getRepositoryStatistics(repository.localPath);
      
      // Get code complexity metrics
      const complexity = await codeAnalysisService.analyzeCodeComplexity(
        repository.localPath,
        repository.languages
      );

      res.json({
        stats,
        complexity,
        languages: repository.languages,
        success: true
      });

    } catch (error) {
      logger.error('Error getting repository stats:', error);
      res.status(500).json({ error: 'Failed to get repository statistics' });
    }
  }

  // Get recently modified files
  async getRecentlyModified(req, res) {
    try {
      const { sessionId } = req.params;
      const { limit = 10 } = req.query;

      const repository = await Repository.findOne({ sessionId });
      if (!repository) {
        return res.status(404).json({ error: 'Repository not found' });
      }

      const recentFiles = await repositoryService.getRecentlyModifiedFiles(
        repository.localPath,
        parseInt(limit)
      );

      res.json({
        recentFiles,
        success: true
      });

    } catch (error) {
      logger.error('Error getting recently modified files:', error);
      res.status(500).json({ error: 'Failed to get recently modified files' });
    }
  }

  // Get code navigation suggestions
  async getNavigationSuggestions(req, res) {
    try {
      const { sessionId } = req.params;
      const { currentFile, currentFunction } = req.query;

      const repository = await Repository.findOne({ sessionId });
      if (!repository) {
        return res.status(404).json({ error: 'Repository not found' });
      }

      const suggestions = await codeAnalysisService.getNavigationSuggestions(
        repository.localPath,
        currentFile,
        currentFunction
      );

      res.json({
        suggestions,
        currentContext: { currentFile, currentFunction },
        success: true
      });

    } catch (error) {
      logger.error('Error getting navigation suggestions:', error);
      res.status(500).json({ error: 'Failed to get navigation suggestions' });
    }
  }
}

module.exports = new RepositoryController();