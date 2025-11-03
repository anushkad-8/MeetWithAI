import React, { useState, useEffect } from 'react';
import Editor from '@monaco-editor/react';
import FileTree from './FileTree';
import { Folder, File, Search } from 'lucide-react';

const CodeViewer = ({ currentFile, onFileSelect, onCodeContextUpdate, socket }) => {
  const [files, setFiles] = useState([]);
  const [selectedFile, setSelectedFile] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [codeSymbols, setCodeSymbols] = useState({});

  useEffect(() => {
    // Load repository structure
    loadRepositoryStructure();
  }, []);

  useEffect(() => {
    if (selectedFile) {
      analyzeCode(selectedFile.content);
    }
  }, [selectedFile]);

  const loadRepositoryStructure = async () => {
    // Mock repository structure - replace with actual API call
    const mockFiles = [
      {
        id: '1',
        name: 'src',
        type: 'folder',
        children: [
          {
            id: '2',
            name: 'components',
            type: 'folder',
            children: [
              { id: '3', name: 'App.jsx', type: 'file', path: 'src/components/App.jsx' },
              { id: '4', name: 'Header.jsx', type: 'file', path: 'src/components/Header.jsx' }
            ]
          },
          { id: '5', name: 'utils.js', type: 'file', path: 'src/utils.js' }
        ]
      },
      { id: '6', name: 'package.json', type: 'file', path: 'package.json' }
    ];
    setFiles(mockFiles);
  };

  const analyzeCode = (code) => {
    // Extract functions, variables, and classes from code
    const functions = extractFunctions(code);
    const variables = extractVariables(code);
    const imports = extractImports(code);
    
    const symbols = {
      functions: functions.map(f => f.name),
      variables,
      imports,
      definitions: {}
    };

    // Create definitions mapping
    functions.forEach(func => {
      symbols.definitions[func.name] = func.signature;
    });

    setCodeSymbols(symbols);
    onCodeContextUpdate({
      symbols: [...symbols.functions, ...symbols.variables],
      definitions: symbols.definitions,
      imports: symbols.imports
    });
  };

  const extractFunctions = (code) => {
    const functionRegex = /(?:function\s+(\w+)|const\s+(\w+)\s*=\s*(?:\([^)]*\)\s*=>|\([^)]*\)\s*=>\s*{|async\s*\([^)]*\)\s*=>))/g;
    const functions = [];
    let match;

    while ((match = functionRegex.exec(code)) !== null) {
      const name = match[1] || match[2];
      if (name) {
        functions.push({
          name,
          signature: match[0]
        });
      }
    }

    return functions;
  };

  const extractVariables = (code) => {
    const variableRegex = /(?:const|let|var)\s+(\w+)/g;
    const variables = [];
    let match;

    while ((match = variableRegex.exec(code)) !== null) {
      variables.push(match[1]);
    }

    return [...new Set(variables)]; // Remove duplicates
  };

  const extractImports = (code) => {
    const importRegex = /import\s+(?:{\s*([^}]+)\s*}|(\w+))\s+from\s+['"]([^'"]+)['"]/g;
    const imports = [];
    let match;

    while ((match = importRegex.exec(code)) !== null) {
      const namedImports = match[1] ? match[1].split(',').map(s => s.trim()) : [];
      const defaultImport = match[2];
      const source = match[3];

      imports.push({
        namedImports,
        defaultImport,
        source
      });
    }

    return imports;
  };

  const handleFileClick = async (file) => {
    if (file.type === 'file') {
      // Load file content - replace with actual API call
      const content = await loadFileContent(file.path);
      const fileWithContent = { ...file, content };
      
      setSelectedFile(fileWithContent);
      onFileSelect(fileWithContent);
    }
  };

  const loadFileContent = async (filePath) => {
    // Mock file content - replace with actual API call
    const mockContent = {
      'src/components/App.jsx': `import React from 'react';
import Header from './Header';

const App = () => {
  const [count, setCount] = useState(0);
  
  const handleClick = () => {
    setCount(count + 1);
  };

  return (
    <div>
      <Header />
      <button onClick={handleClick}>Count: {count}</button>
    </div>
  );
};

export default App;`,
      'src/components/Header.jsx': `import React from 'react';

const Header = ({ title = "My App" }) => {
  return (
    <header className="header">
      <h1>{title}</h1>
    </header>
  );
};

export default Header;`,
      'src/utils.js': `export const formatDate = (date) => {
  return new Intl.DateTimeFormat('en-US').format(date);
};

export const debounce = (func, wait) => {
  let timeout;
  return function executedFunction(...args) {
    const later = () => {
      clearTimeout(timeout);
      func(...args);
    };
    clearTimeout(timeout);
    timeout = setTimeout(later, wait);
  };
};`
    };

    return mockContent[filePath] || '// File content not available';
  };

  const handleEditorChange = (value) => {
    if (selectedFile) {
      setSelectedFile({ ...selectedFile, content: value });
      analyzeCode(value);
      
      // Emit cursor position and changes to other participants
      if (socket) {
        socket.emit('code-change', {
          filePath: selectedFile.path,
          content: value,
          timestamp: Date.now()
        });
      }
    }
  };

  return (
    <div className="h-full flex">
      {/* File Explorer */}
      <div className="w-64 border-r border-gray-200 bg-gray-50">
        <div className="p-3 border-b border-gray-200">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="Search files..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-3 py-2 border border-gray-200 rounded-md text-sm focus:outline-none focus:border-blue-500"
            />
          </div>
        </div>
        
        <div className="p-3">
          <FileTree 
            files={files} 
            onFileClick={handleFileClick}
            searchTerm={searchTerm}
          />
        </div>
      </div>

      {/* Code Editor */}
      <div className="flex-1 flex flex-col">
        {/* File Tabs */}
        {selectedFile && (
          <div className="bg-white border-b border-gray-200 px-4 py-2">
            <div className="flex items-center space-x-2">
              <File className="w-4 h-4 text-gray-500" />
              <span className="text-sm font-medium text-gray-900">
                {selectedFile.name}
              </span>
              <span className="text-xs text-gray-500">
                {selectedFile.path}
              </span>
            </div>
          </div>
        )}

        {/* Editor */}
        <div className="flex-1">
          {selectedFile ? (
            <Editor
              height="100%"
              language={getLanguageFromFile(selectedFile.name)}
              value={selectedFile.content}
              onChange={handleEditorChange}
              theme="vs-dark"
              options={{
                minimap: { enabled: true },
                fontSize: 14,
                wordWrap: 'on',
                automaticLayout: true,
                scrollBeyondLastLine: false,
                renderWhitespace: 'selection',
                bracketPairColorization: { enabled: true }
              }}
            />
          ) : (
            <div className="flex items-center justify-center h-full text-gray-500">
              <div className="text-center">
                <Folder className="w-12 h-12 mx-auto mb-4 text-gray-400" />
                <p>Select a file to view its contents</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const getLanguageFromFile = (filename) => {
  const extension = filename.split('.').pop().toLowerCase();
  const languageMap = {
    'js': 'javascript',
    'jsx': 'javascript',
    'ts': 'typescript',
    'tsx': 'typescript',
    'py': 'python',
    'java': 'java',
    'cpp': 'cpp',
    'c': 'c',
    'h': 'c',
    'css': 'css',
    'html': 'html',
    'json': 'json',
    'md': 'markdown'
  };
  return languageMap[extension] || 'plaintext';
};

export default CodeViewer;