import React, { useState, useEffect } from 'react';
import { Highlight, themes } from 'prism-react-renderer';
import { 
  Copy, 
  Check, 
  Download, 
  Search, 
  ZoomIn, 
  ZoomOut, 
  Eye,
  EyeOff,
  MessageSquare,
  Bookmark,
  FileText
} from 'lucide-react';

const CodeHighlighter = ({ 
  code, 
  language, 
  fileName, 
  highlightLines = [], 
  showLineNumbers = true,
  onLineClick,
  aiAnnotations = [],
  showAnnotations = true
}) => {
  const [copied, setCopied] = useState(false);
  const [fontSize, setFontSize] = useState(14);
  const [searchTerm, setSearchTerm] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [currentSearchIndex, setCurrentSearchIndex] = useState(0);
  const [showSearch, setShowSearch] = useState(false);
  const [bookmarks, setBookmarks] = useState([]);
  const [theme, setTheme] = useState('light');

  useEffect(() => {
    if (searchTerm) {
      const lines = code.split('\n');
      const results = [];
      lines.forEach((line, index) => {
        const matches = [...line.matchAll(new RegExp(searchTerm, 'gi'))];
        matches.forEach(match => {
          results.push({
            line: index + 1,
            column: match.index,
            text: match[0]
          });
        });
      });
      setSearchResults(results);
      setCurrentSearchIndex(0);
    } else {
      setSearchResults([]);
    }
  }, [searchTerm, code]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy code:', err);
    }
  };

  const handleDownload = () => {
    const blob = new Blob([code], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName || 'code.txt';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleLineClick = (lineNumber) => {
    if (onLineClick) {
      onLineClick(lineNumber);
    }
  };

  const toggleBookmark = (lineNumber) => {
    setBookmarks(prev => 
      prev.includes(lineNumber)
        ? prev.filter(line => line !== lineNumber)
        : [...prev, lineNumber]
    );
  };

  const getLineAnnotation = (lineNumber) => {
    return aiAnnotations.find(annotation => annotation.line === lineNumber);
  };

  const isLineHighlighted = (lineNumber) => {
    return highlightLines.includes(lineNumber) || 
           searchResults.some(result => result.line === lineNumber);
  };

  const navigateSearch = (direction) => {
    if (searchResults.length === 0) return;
    
    if (direction === 'next') {
      setCurrentSearchIndex((prev) => (prev + 1) % searchResults.length);
    } else {
      setCurrentSearchIndex((prev) => (prev - 1 + searchResults.length) % searchResults.length);
    }
  };

  const currentTheme = theme === 'dark' ? themes.vsDark : themes.vsLight;

  return (
    <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between p-3 bg-gray-50 border-b border-gray-200">
        <div className="flex items-center space-x-3">
          <FileText className="w-4 h-4 text-gray-500" />
          <span className="text-sm font-medium text-gray-700">
            {fileName || 'Code'}
          </span>
          <span className="text-xs text-gray-500 px-2 py-1 bg-gray-200 rounded">
            {language}
          </span>
        </div>
        
        <div className="flex items-center space-x-2">
          {/* Search */}
          {showSearch && (
            <div className="flex items-center space-x-2 bg-white border border-gray-300 rounded-md px-2 py-1">
              <Search className="w-3 h-3 text-gray-400" />
              <input
                type="text"
                placeholder="Search..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="text-xs outline-none w-24"
              />
              {searchResults.length > 0 && (
                <div className="flex items-center space-x-1">
                  <span className="text-xs text-gray-500">
                    {currentSearchIndex + 1}/{searchResults.length}
                  </span>
                  <button
                    onClick={() => navigateSearch('prev')}
                    className="p-1 hover:bg-gray-100 rounded"
                  >
                    ↑
                  </button>
                  <button
                    onClick={() => navigateSearch('next')}
                    className="p-1 hover:bg-gray-100 rounded"
                  >
                    ↓
                  </button>
                </div>
              )}
            </div>
          )}
          
          <button
            onClick={() => setShowSearch(!showSearch)}
            className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-md"
            title="Search code"
          >
            <Search className="w-4 h-4" />
          </button>
          
          {/* Font size controls */}
          <button
            onClick={() => setFontSize(prev => Math.max(10, prev - 1))}
            className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-md"
            title="Decrease font size"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <span className="text-xs text-gray-500 w-8 text-center">{fontSize}px</span>
          <button
            onClick={() => setFontSize(prev => Math.min(24, prev + 1))}
            className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-md"
            title="Increase font size"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          
          {/* Theme toggle */}
          <button
            onClick={() => setTheme(prev => prev === 'light' ? 'dark' : 'light')}
            className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-md"
            title={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}
          >
            {theme === 'light' ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
          
          {/* Annotations toggle */}
          <button
            onClick={() => setShowAnnotations(!showAnnotations)}
            className={`p-2 rounded-md ${showAnnotations ? 'text-blue-600 bg-blue-100' : 'text-gray-500 hover:text-gray-700 hover:bg-gray-100'}`}
            title="Toggle AI annotations"
          >
            <MessageSquare className="w-4 h-4" />
          </button>
          
          {/* Copy button */}
          <button
            onClick={handleCopy}
            className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-md"
            title="Copy code"
          >
            {copied ? <Check className="w-4 h-4 text-green-600" /> : <Copy className="w-4 h-4" />}
          </button>
          
          {/* Download button */}
          <button
            onClick={handleDownload}
            className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-md"
            title="Download file"
          >
            <Download className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Code content */}
      <div className="relative">
        <Highlight theme={currentTheme} code={code} language={language}>
          {({ className, style, tokens, getLineProps, getTokenProps }) => (
            <pre 
              className={`${className} overflow-auto p-4`} 
              style={{ 
                ...style, 
                fontSize: `${fontSize}px`,
                backgroundColor: theme === 'dark' ? '#1e1e1e' : '#ffffff'
              }}
            >
              {tokens.map((line, i) => {
                const lineNumber = i + 1;
                const isHighlighted = isLineHighlighted(lineNumber);
                const annotation = getLineAnnotation(lineNumber);
                const isBookmarked = bookmarks.includes(lineNumber);
                const isSearchResult = searchResults.some(result => result.line === lineNumber);

                return (
                  <div key={i} className="relative group">
                    <div
                      {...getLineProps({ line, key: i })}
                      className={`
                        flex items-start relative
                        ${isHighlighted ? 'bg-yellow-100' : ''}
                        ${isSearchResult ? 'bg-blue-100' : ''}
                        ${isBookmarked ? 'border-l-4 border-blue-500' : ''}
                        hover:bg-gray-50 cursor-pointer
                      `}
                      onClick={() => handleLineClick(lineNumber)}
                    >
                      {/* Line number */}
                      {showLineNumbers && (
                        <div className="flex items-center space-x-2 pr-4">
                          <span className="text-gray-400 text-xs w-8 text-right select-none">
                            {lineNumber}
                          </span>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleBookmark(lineNumber);
                            }}
                            className="opacity-0 group-hover:opacity-100 transition-opacity"
                          >
                            <Bookmark 
                              className={`w-3 h-3 ${isBookmarked ? 'text-blue-500 fill-current' : 'text-gray-400'}`} 
                            />
                          </button>
                        </div>
                      )}
                      
                      {/* Code content */}
                      <div className="flex-1">
                        {line.map((token, key) => (
                          <span key={key} {...getTokenProps({ token, key })} />
                        ))}
                      </div>
                    </div>

                    {/* AI Annotation */}
                    {showAnnotations && annotation && (
                      <div className="ml-12 mt-1 mb-2">
                        <div className="bg-blue-50 border-l-4 border-blue-400 p-3 rounded-r-md">
                          <div className="flex items-start space-x-2">
                            <MessageSquare className="w-4 h-4 text-blue-600 mt-0.5 flex-shrink-0" />
                            <div>
                              <p className="text-sm text-blue-800 font-medium">
                                {annotation.title}
                              </p>
                              <p className="text-sm text-blue-700 mt-1">
                                {annotation.description}
                              </p>
                              {annotation.suggestion && (
                                <div className="mt-2 p-2 bg-blue-100 rounded text-xs text-blue-800">
                                  <strong>Suggestion:</strong> {annotation.suggestion}
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </pre>
          )}
        </Highlight>

        {/* Bookmarks sidebar */}
        {bookmarks.length > 0 && (
          <div className="absolute top-0 right-0 bg-white border-l border-gray-200 p-2 space-y-1">
            <div className="text-xs text-gray-500 font-medium mb-2">Bookmarks</div>
            {bookmarks.map(line => (
              <button
                key={line}
                onClick={() => handleLineClick(line)}
                className="block w-full text-left px-2 py-1 text-xs text-blue-600 hover:bg-blue-50 rounded"
              >
                Line {line}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Footer stats */}
      <div className="px-4 py-2 bg-gray-50 border-t border-gray-200 text-xs text-gray-500">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <span>{tokens.length} lines</span>
            <span>{code.length} characters</span>
            {aiAnnotations.length > 0 && (
              <span>{aiAnnotations.length} AI annotations</span>
            )}
          </div>
          <div className="flex items-center space-x-4">
            {searchResults.length > 0 && (
              <span>{searchResults.length} search results</span>
            )}
            {bookmarks.length > 0 && (
              <span>{bookmarks.length} bookmarks</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default CodeHighlighter;