const fs = require('fs').promises;
const path = require('path');
const { logger } = require('../utils/logger');

class CodeAnalysisService {
  constructor() {
    this.fileExtensions = {
      '.js': 'javascript',
      '.jsx': 'javascript',
      '.ts': 'typescript',
      '.tsx': 'typescript',
      '.py': 'python',
      '.java': 'java',
      '.cpp': 'cpp',
      '.c': 'c',
      '.html': 'html',
      '.css': 'css',
      '.json': 'json',
      '.md': 'markdown'
    };
  }

  /**
   * Parse a code file and extract meaningful information
   */
  async parseCodeFile(filePath, content) {
    try {
      const extension = path.extname(filePath);
      const language = this.fileExtensions[extension] || 'text';
      
      const analysis = {
        filePath,
        language,
        lineCount: content.split('\n').length,
        functions: [],
        variables: [],
        classes: [],
        imports: [],
        exports: [],
        comments: [],
        complexity: 0
      };

      switch (language) {
        case 'javascript':
        case 'typescript':
          return this.analyzeJavaScript(content, analysis);
        case 'python':
          return this.analyzePython(content, analysis);
        case 'java':
          return this.analyzeJava(content, analysis);
        default:
          return this.analyzeGeneric(content, analysis);
      }
    } catch (error) {
      logger.error('Error analyzing code file:', error);
      throw new Error(`Failed to analyze file: ${filePath}`);
    }
  }

  /**
   * Analyze JavaScript/TypeScript files
   */
  analyzeJavaScript(content, analysis) {
    const lines = content.split('\n');
    
    lines.forEach((line, index) => {
      const trimmedLine = line.trim();
      
      // Function declarations
      const functionMatch = trimmedLine.match(/(function\s+(\w+)|const\s+(\w+)\s*=\s*(?:async\s+)?\(|(\w+)\s*:\s*(?:async\s+)?function)/);
      if (functionMatch) {
        const functionName = functionMatch[2] || functionMatch[3] || functionMatch[4];
        if (functionName) {
          analysis.functions.push({
            name: functionName,
            line: index + 1,
            type: 'function'
          });
        }
      }

      // Variable declarations
      const variableMatch = trimmedLine.match(/(?:const|let|var)\s+(\w+)/);
      if (variableMatch) {
        analysis.variables.push({
          name: variableMatch[1],
          line: index + 1,
          type: 'variable'
        });
      }

      // Class declarations
      const classMatch = trimmedLine.match(/class\s+(\w+)/);
      if (classMatch) {
        analysis.classes.push({
          name: classMatch[1],
          line: index + 1,
          type: 'class'
        });
      }

      // Import statements
      const importMatch = trimmedLine.match(/import\s+(?:{([^}]+)}|\*\s+as\s+(\w+)|(\w+))\s+from\s+['"]([^'"]+)['"]/);
      if (importMatch) {
        analysis.imports.push({
          imports: importMatch[1] ? importMatch[1].split(',').map(s => s.trim()) : [importMatch[2] || importMatch[3]],
          from: importMatch[4],
          line: index + 1
        });
      }

      // Export statements
      const exportMatch = trimmedLine.match(/export\s+(?:default\s+)?(?:function\s+(\w+)|const\s+(\w+)|class\s+(\w+)|{([^}]+)})/);
      if (exportMatch) {
        const exportName = exportMatch[1] || exportMatch[2] || exportMatch[3];
        if (exportName) {
          analysis.exports.push({
            name: exportName,
            line: index + 1,
            type: 'export'
          });
        } else if (exportMatch[4]) {
          const exports = exportMatch[4].split(',').map(s => s.trim());
          exports.forEach(exp => {
            analysis.exports.push({
              name: exp,
              line: index + 1,
              type: 'export'
            });
          });
        }
      }

      // Comments
      if (trimmedLine.startsWith('//') || trimmedLine.startsWith('/*')) {
        analysis.comments.push({
          content: trimmedLine,
          line: index + 1
        });
      }

      // Calculate complexity (simplified)
      if (trimmedLine.includes('if') || trimmedLine.includes('for') || 
          trimmedLine.includes('while') || trimmedLine.includes('switch')) {
        analysis.complexity++;
      }
    });

    return analysis;
  }

  /**
   * Analyze Python files
   */
  analyzePython(content, analysis) {
    const lines = content.split('\n');
    
    lines.forEach((line, index) => {
      const trimmedLine = line.trim();
      
      // Function definitions
      const functionMatch = trimmedLine.match(/def\s+(\w+)/);
      if (functionMatch) {
        analysis.functions.push({
          name: functionMatch[1],
          line: index + 1,
          type: 'function'
        });
      }

      // Class definitions
      const classMatch = trimmedLine.match(/class\s+(\w+)/);
      if (classMatch) {
        analysis.classes.push({
          name: classMatch[1],
          line: index + 1,
          type: 'class'
        });
      }

      // Import statements
      const importMatch = trimmedLine.match(/(?:from\s+(\w+)\s+)?import\s+(.+)/);
      if (importMatch) {
        analysis.imports.push({
          from: importMatch[1] || 'builtin',
          imports: importMatch[2].split(',').map(s => s.trim()),
          line: index + 1
        });
      }

      // Comments
      if (trimmedLine.startsWith('#')) {
        analysis.comments.push({
          content: trimmedLine,
          line: index + 1
        });
      }
    });

    return analysis;
  }

  /**
   * Analyze Java files
   */
  analyzeJava(content, analysis) {
    const lines = content.split('\n');
    
    lines.forEach((line, index) => {
      const trimmedLine = line.trim();
      
      // Method definitions
      const methodMatch = trimmedLine.match(/(?:public|private|protected|static)?\s*(?:\w+\s+)*(\w+)\s*\(/);
      if (methodMatch && !trimmedLine.includes('class')) {
        analysis.functions.push({
          name: methodMatch[1],
          line: index + 1,
          type: 'method'
        });
      }

      // Class definitions
      const classMatch = trimmedLine.match(/(?:public|private)?\s*class\s+(\w+)/);
      if (classMatch) {
        analysis.classes.push({
          name: classMatch[1],
          line: index + 1,
          type: 'class'
        });
      }

      // Import statements
      const importMatch = trimmedLine.match(/import\s+([^;]+);/);
      if (importMatch) {
        analysis.imports.push({
          from: importMatch[1],
          line: index + 1
        });
      }
    });

    return analysis;
  }

  /**
   * Generic analysis for unsupported file types
   */
  analyzeGeneric(content, analysis) {
    const lines = content.split('\n');
    
    lines.forEach((line, index) => {
      const trimmedLine = line.trim();
      
      // Just capture comments for generic files
      if (trimmedLine.startsWith('#') || trimmedLine.startsWith('//') || 
          trimmedLine.startsWith('/*') || trimmedLine.startsWith('<!--')) {
        analysis.comments.push({
          content: trimmedLine,
          line: index + 1
        });
      }
    });

    return analysis;
  }

  /**
   * Find references to a specific identifier in the codebase
   */
  async findReferences(repositoryPath, identifier) {
    try {
      const references = [];
      const files = await this.getAllFiles(repositoryPath);
      
      for (const filePath of files) {
        const content = await fs.readFile(filePath, 'utf-8');
        const lines = content.split('\n');
        
        lines.forEach((line, index) => {
          if (line.includes(identifier)) {
            references.push({
              file: path.relative(repositoryPath, filePath),
              line: index + 1,
              context: line.trim(),
              type: this.determineReferenceType(line, identifier)
            });
          }
        });
      }
      
      return references;
    } catch (error) {
      logger.error('Error finding references:', error);
      throw new Error(`Failed to find references for: ${identifier}`);
    }
  }

  /**
   * Determine the type of reference (definition, usage, etc.)
   */
  determineReferenceType(line, identifier) {
    const trimmedLine = line.trim();
    
    if (trimmedLine.includes(`function ${identifier}`) || 
        trimmedLine.includes(`const ${identifier} =`) ||
        trimmedLine.includes(`let ${identifier} =`) ||
        trimmedLine.includes(`var ${identifier} =`) ||
        trimmedLine.includes(`class ${identifier}`)) {
      return 'definition';
    } else if (trimmedLine.includes(`import`) && trimmedLine.includes(identifier)) {
      return 'import';
    } else if (trimmedLine.includes(`export`) && trimmedLine.includes(identifier)) {
      return 'export';
    } else {
      return 'usage';
    }
  }

  /**
   * Get all files in a directory recursively
   */
  async getAllFiles(dirPath, extensions = null) {
    const files = [];
    
    try {
      const items = await fs.readdir(dirPath, { withFileTypes: true });
      
      for (const item of items) {
        const fullPath = path.join(dirPath, item.name);
        
        if (item.isDirectory() && !item.name.startsWith('.') && 
            item.name !== 'node_modules' && item.name !== 'dist' && item.name !== 'build') {
          const subFiles = await this.getAllFiles(fullPath, extensions);
          files.push(...subFiles);
        } else if (item.isFile()) {
          if (!extensions || extensions.includes(path.extname(item.name))) {
            files.push(fullPath);
          }
        }
      }
    } catch (error) {
      logger.error('Error reading directory:', error);
    }
    
    return files;
  }

  /**
   * Generate a summary of the codebase structure
   */
  async generateCodebaseSummary(repositoryPath) {
    try {
      const files = await this.getAllFiles(repositoryPath);
      const summary = {
        totalFiles: files.length,
        fileTypes: {},
        structure: {},
        functions: [],
        classes: [],
        totalLines: 0
      };

      for (const filePath of files) {
        const content = await fs.readFile(filePath, 'utf-8');
        const relativePath = path.relative(repositoryPath, filePath);
        const extension = path.extname(filePath);
        
        // Count file types
        summary.fileTypes[extension] = (summary.fileTypes[extension] || 0) + 1;
        
        // Analyze file
        const analysis = await this.parseCodeFile(relativePath, content);
        summary.totalLines += analysis.lineCount;
        
        // Collect functions and classes
        analysis.functions.forEach(func => {
          summary.functions.push({
            ...func,
            file: relativePath
          });
        });
        
        analysis.classes.forEach(cls => {
          summary.classes.push({
            ...cls,
            file: relativePath
          });
        });
        
        // Build directory structure
        const pathParts = relativePath.split(path.sep);
        let current = summary.structure;
        
        for (let i = 0; i < pathParts.length - 1; i++) {
          const part = pathParts[i];
          if (!current[part]) {
            current[part] = {};
          }
          current = current[part];
        }
        
        const fileName = pathParts[pathParts.length - 1];
        current[fileName] = {
          type: 'file',
          extension,
          lines: analysis.lineCount,
          functions: analysis.functions.length,
          classes: analysis.classes.length
        };
      }

      return summary;
    } catch (error) {
      logger.error('Error generating codebase summary:', error);
      throw new Error('Failed to generate codebase summary');
    }
  }

  /**
   * Extract context around a specific line in a file
   */
  async getContextAroundLine(filePath, lineNumber, contextLines = 5) {
    try {
      const content = await fs.readFile(filePath, 'utf-8');
      const lines = content.split('\n');
      
      const start = Math.max(0, lineNumber - contextLines - 1);
      const end = Math.min(lines.length, lineNumber + contextLines);
      
      const context = [];
      for (let i = start; i < end; i++) {
        context.push({
          lineNumber: i + 1,
          content: lines[i],
          isTarget: i + 1 === lineNumber
        });
      }
      
      return context;
    } catch (error) {
      logger.error('Error getting context around line:', error);
      throw new Error(`Failed to get context for line ${lineNumber} in ${filePath}`);
    }
  }
}

module.exports = new CodeAnalysisService();