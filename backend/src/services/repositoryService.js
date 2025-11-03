const fs = require('fs').promises;
const path = require('path');
const { exec } = require('child_process');
const { promisify } = require('util');
const { logger } = require('../utils/logger');
const Repository = require('../models/Repository');
const codeAnalysisService = require('./codeAnalysisService');

const execAsync = promisify(exec);

class RepositoryService {
  constructor() {
    this.repositoriesPath = process.env.REPOSITORIES_PATH || path.join(__dirname, '../../repositories');
    this.maxFileSize = 10 * 1024 * 1024; // 10MB
    this.ignoredDirs = ['node_modules', '.git', 'dist', 'build', '.next', 'coverage', '.nyc_output'];
    this.ignoredFiles = ['.DS_Store', 'Thumbs.db', '.gitignore', '.env'];
  }

  /**
   * Initialize repositories directory
   */
  async initializeRepositoriesDirectory() {
    try {
      await fs.mkdir(this.repositoriesPath, { recursive: true });
      logger.info('Repositories directory initialized');
    } catch (error) {
      logger.error('Error initializing repositories directory:', error);
      throw error;
    }
  }

  /**
   * Clone a repository from Git URL
   */
  async cloneRepository(gitUrl, repositoryName, userId) {
    try {
      const repositoryPath = path.join(this.repositoriesPath, repositoryName);
      
      // Check if repository already exists
      const existingRepo = await Repository.findOne({ name: repositoryName, userId });
      if (existingRepo) {
        throw new Error('Repository with this name already exists');
      }

      // Clone the repository
      const cloneCommand = `git clone ${gitUrl} ${repositoryPath}`;
      await execAsync(cloneCommand);

      // Analyze the repository
      const analysis = await codeAnalysisService.generateCodebaseSummary(repositoryPath);

      // Create repository record in database
      const repository = new Repository({
        name: repositoryName,
        gitUrl,
        path: repositoryPath,
        userId,
        analysis,
        lastAnalyzed: new Date()
      });

      await repository.save();
      logger.info(`Repository cloned successfully: ${repositoryName}`);
      
      return repository;
    } catch (error) {
      logger.error('Error cloning repository:', error);
      throw new Error(`Failed to clone repository: ${error.message}`);
    }
  }

  /**
   * Upload repository from local files (zip upload)
   */
  async uploadRepository(repositoryName, files, userId) {
    try {
      const repositoryPath = path.join(this.repositoriesPath, repositoryName);
      
      // Check if repository already exists
      const existingRepo = await Repository.findOne({ name: repositoryName, userId });
      if (existingRepo) {
        throw new Error('Repository with this name already exists');
      }

      // Create repository directory
      await fs.mkdir(repositoryPath, { recursive: true });

      // Process uploaded files
      for (const file of files) {
        const filePath = path.join(repositoryPath, file.originalname);
        const fileDir = path.dirname(filePath);
        
        // Create directory if it doesn't exist
        await fs.mkdir(fileDir, { recursive: true });
        
        // Write file
        await fs.writeFile(filePath, file.buffer);
      }

      // Analyze the repository
      const analysis = await codeAnalysisService.generateCodebaseSummary(repositoryPath);

      // Create repository record in database
      const repository = new Repository({
        name: repositoryName,
        path: repositoryPath,
        userId,
        analysis,
        lastAnalyzed: new Date(),
        isLocal: true
      });

      await repository.save();
      logger.info(`Repository uploaded successfully: ${repositoryName}`);
      
      return repository;
    } catch (error) {
      logger.error('Error uploading repository:', error);
      throw new Error(`Failed to upload repository: ${error.message}`);
    }
  }

  /**
   * Get repository file structure
   */
  async getFileStructure(repositoryId, userId) {
    try {
      const repository = await Repository.findOne({ _id: repositoryId, userId });
      if (!repository) {
        throw new Error('Repository not found');
      }

      const structure = await this.buildFileTree(repository.path);
      return structure;
    } catch (error) {
      logger.error('Error getting file structure:', error);
      throw new Error(`Failed to get file structure: ${error.message}`);
    }
  }

  /**
   * Build file tree structure recursively
   */
  async buildFileTree(dirPath, relativePath = '') {
    try {
      const items = await fs.readdir(dirPath, { withFileTypes: true });
      const tree = [];

      for (const item of items) {
        // Skip ignored directories and files
        if (this.ignoredDirs.includes(item.name) || this.ignoredFiles.includes(item.name)) {
          continue;
        }

        const fullPath = path.join(dirPath, item.name);
        const itemRelativePath = path.join(relativePath, item.name);

        if (item.isDirectory()) {
          const children = await this.buildFileTree(fullPath, itemRelativePath);
          tree.push({
            name: item.name,
            type: 'directory',
            path: itemRelativePath,
            children
          });
        } else {
          const stats = await fs.stat(fullPath);
          
          // Skip files that are too large
          if (stats.size > this.maxFileSize) {
            continue;
          }

          tree.push({
            name: item.name,
            type: 'file',
            path: itemRelativePath,
            size: stats.size,
            extension: path.extname(item.name),
            lastModified: stats.mtime
          });
        }
      }

      return tree.sort((a, b) => {
        // Directories first, then files
        if (a.type !== b.type) {
          return a.type === 'directory' ? -1 : 1;
        }
        return a.name.localeCompare(b.name);
      });
    } catch (error) {
      logger.error('Error building file tree:', error);
      throw error;
    }
  }

  /**
   * Read file content
   */
  async readFile(repositoryId, filePath, userId) {
    try {
      const repository = await Repository.findOne({ _id: repositoryId, userId });
      if (!repository) {
        throw new Error('Repository not found');
      }

      const fullPath = path.join(repository.path, filePath);
      
      // Security check - ensure file is within repository
      const resolvedPath = path.resolve(fullPath);
      const resolvedRepoPath = path.resolve(repository.path);
      
      if (!resolvedPath.startsWith(resolvedRepoPath)) {
        throw new Error('Access denied: File outside repository bounds');
      }

      // Check if file exists
      const stats = await fs.stat(fullPath);
      if (!stats.isFile()) {
        throw new Error('Path is not a file');
      }

      // Check file size
      if (stats.size > this.maxFileSize) {
        throw new Error('File too large to read');
      }

      const content = await fs.readFile(fullPath, 'utf-8');
      const analysis = await codeAnalysisService.parseCodeFile(filePath, content);

      return {
        content,
        analysis,
        size: stats.size,
        lastModified: stats.mtime
      };
    } catch (error) {
      logger.error('Error reading file:', error);
      throw new Error(`Failed to read file: ${error.message}`);
    }
  }

  /**
   * Search for files by name or content
   */
  async searchRepository(repositoryId, query, userId, searchType = 'both') {
    try {
      const repository = await Repository.findOne({ _id: repositoryId, userId });
      if (!repository) {
        throw new Error('Repository not found');
      }

      const results = {
        files: [],
        content: []
      };

      const files = await codeAnalysisService.getAllFiles(repository.path);

      for (const filePath of files) {
        const relativePath = path.relative(repository.path, filePath);
        
        // Search by filename
        if ((searchType === 'filename' || searchType === 'both') && 
            path.basename(filePath).toLowerCase().includes(query.toLowerCase())) {
          results.files.push({
            path: relativePath,
            name: path.basename(filePath),
            type: 'filename'
          });
        }

        // Search by content
        if ((searchType === 'content' || searchType === 'both')) {
          try {
            const content = await fs.readFile(filePath, 'utf-8');
            const lines = content.split('\n');
            
            lines.forEach((line, index) => {
              if (line.toLowerCase().includes(query.toLowerCase())) {
                results.content.push({
                  path: relativePath,
                  line: index + 1,
                  content: line.trim(),
                  context: this.getLineContext(lines, index, 2)
                });
              }
            });
          } catch (error) {
            // Skip files that can't be read as text
            continue;
          }
        }
      }

      return results;
    } catch (error) {
      logger.error('Error searching repository:', error);
      throw new Error(`Failed to search repository: ${error.message}`);
    }
  }

  /**
   * Get context lines around a specific line
   */
  getLineContext(lines, targetIndex, contextSize) {
    const start = Math.max(0, targetIndex - contextSize);
    const end = Math.min(lines.length, targetIndex + contextSize + 1);
    
    const context = [];
    for (let i = start; i < end; i++) {
      context.push({
        lineNumber: i + 1,
        content: lines[i],
        isTarget: i === targetIndex
      });
    }
    
    return context;
  }

  /**
   * Get repository statistics
   */
  async getRepositoryStats(repositoryId, userId) {
    try {
      const repository = await Repository.findOne({ _id: repositoryId, userId });
      if (!repository) {
        throw new Error('Repository not found');
      }

      // Get fresh analysis if needed
      let analysis = repository.analysis;
      const lastAnalyzed = repository.lastAnalyzed;
      const shouldReanalyze = !lastAnalyzed || 
        (new Date() - lastAnalyzed) > (24 * 60 * 60 * 1000); // 24 hours

      if (shouldReanalyze) {
        analysis = await codeAnalysisService.generateCodebaseSummary(repository.path);
        
        // Update repository with new analysis
        repository.analysis = analysis;
        repository.lastAnalyzed = new Date();
        await repository.save();
      }

      return {
        ...analysis,
        repositoryInfo: {
          name: repository.name,
          gitUrl: repository.gitUrl,
          isLocal: repository.isLocal,
          lastAnalyzed: repository.lastAnalyzed,
          createdAt: repository.createdAt
        }
      };
    } catch (error) {
      logger.error('Error getting repository stats:', error);
      throw new Error(`Failed to get repository stats: ${error.message}`);
    }
  }

  /**
   * Find references to a symbol across the repository
   */
  async findSymbolReferences(repositoryId, symbol, userId) {
    try {
      const repository = await Repository.findOne({ _id: repositoryId, userId });
      if (!repository) {
        throw new Error('Repository not found');
      }

      const references = await codeAnalysisService.findReferences(repository.path, symbol);
      return references;
    } catch (error) {
      logger.error('Error finding symbol references:', error);
      throw new Error(`Failed to find symbol references: ${error.message}`);
    }
  }

  /**
   * Get recent files (by modification time)
   */
  async getRecentFiles(repositoryId, userId, limit = 10) {
    try {
      const repository = await Repository.findOne({ _id: repositoryId, userId });
      if (!repository) {
        throw new Error('Repository not found');
      }

      const files = await codeAnalysisService.getAllFiles(repository.path);
      const filesWithStats = [];

      for (const filePath of files) {
        try {
          const stats = await fs.stat(filePath);
          const relativePath = path.relative(repository.path, filePath);
          
          filesWithStats.push({
            path: relativePath,
            name: path.basename(filePath),
            lastModified: stats.mtime,
            size: stats.size,
            extension: path.extname(filePath)
          });
        } catch (error) {
          // Skip files that can't be accessed
          continue;
        }
      }

      // Sort by last modified (most recent first) and limit
      return filesWithStats
        .sort((a, b) => b.lastModified - a.lastModified)
        .slice(0, limit);
    } catch (error) {
      logger.error('Error getting recent files:', error);
      throw new Error(`Failed to get recent files: ${error.message}`);
    }
  }

  /**
   * Delete repository
   */
  async deleteRepository(repositoryId, userId) {
    try {
      const repository = await Repository.findOne({ _id: repositoryId, userId });
      if (!repository) {
        throw new Error('Repository not found');
      }

      // Delete files from filesystem
      await fs.rmdir(repository.path, { recursive: true });

      // Delete from database
      await Repository.deleteOne({ _id: repositoryId, userId });

      logger.info(`Repository deleted successfully: ${repository.name}`);
      return { success: true };
    } catch (error) {
      logger.error('Error deleting repository:', error);
      throw new Error(`Failed to delete repository: ${error.message}`);
    }
  }

  /**
   * Update repository (pull latest changes if it's a git repo)
   */
  async updateRepository(repositoryId, userId) {
    try {
      const repository = await Repository.findOne({ _id: repositoryId, userId });
      if (!repository) {
        throw new Error('Repository not found');
      }

      if (!repository.gitUrl) {
        throw new Error('Cannot update non-git repository');
      }

      // Pull latest changes
      const pullCommand = `cd ${repository.path} && git pull origin main`;
      await execAsync(pullCommand);

      // Re-analyze the repository
      const analysis = await codeAnalysisService.generateCodebaseSummary(repository.path);

      // Update repository record
      repository.analysis = analysis;
      repository.lastAnalyzed = new Date();
      repository.lastUpdated = new Date();
      await repository.save();

      logger.info(`Repository updated successfully: ${repository.name}`);
      return repository;
    } catch (error) {
      logger.error('Error updating repository:', error);
      throw new Error(`Failed to update repository: ${error.message}`);
    }
  }

  /**
   * Get all repositories for a user
   */
  async getUserRepositories(userId) {
    try {
      const repositories = await Repository.find({ userId })
        .select('name gitUrl isLocal lastAnalyzed createdAt analysis.totalFiles analysis.totalLines')
        .sort({ lastAnalyzed: -1 });

      return repositories;
    } catch (error) {
      logger.error('Error getting user repositories:', error);
      throw new Error(`Failed to get user repositories: ${error.message}`);
    }
  }
}

module.exports = new RepositoryService();