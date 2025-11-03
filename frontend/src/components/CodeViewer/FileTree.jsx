import React, { useState } from 'react';
import { ChevronRight, ChevronDown, File, Folder, FolderOpen } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const FileTree = ({ files, onFileSelect, selectedFile }) => {
  const [expandedFolders, setExpandedFolders] = useState(new Set());

  const toggleFolder = (path) => {
    const newExpanded = new Set(expandedFolders);
    if (newExpanded.has(path)) {
      newExpanded.delete(path);
    } else {
      newExpanded.add(path);
    }
    setExpandedFolders(newExpanded);
  };

  const renderTreeNode = (node, path = '', level = 0) => {
    const fullPath = path ? `${path}/${node.name}` : node.name;
    const isExpanded = expandedFolders.has(fullPath);
    const isSelected = selectedFile === fullPath;

    if (node.type === 'file') {
      return (
        <motion.div
          key={fullPath}
          initial={{ opacity: 0, x: -10 }}
          animate={{ opacity: 1, x: 0 }}
          className={`flex items-center px-2 py-1 cursor-pointer hover:bg-gray-100 rounded ${
            isSelected ? 'bg-blue-100 text-blue-700' : 'text-gray-700'
          }`}
          style={{ paddingLeft: `${(level + 1) * 16 + 8}px` }}
          onClick={() => onFileSelect(fullPath)}
        >
          <File size={16} className="mr-2 flex-shrink-0" />
          <span className="truncate text-sm">{node.name}</span>
        </motion.div>
      );
    }

    return (
      <div key={fullPath}>
        <motion.div
          initial={{ opacity: 0, x: -10 }}
          animate={{ opacity: 1, x: 0 }}
          className="flex items-center px-2 py-1 cursor-pointer hover:bg-gray-100 rounded text-gray-700"
          style={{ paddingLeft: `${level * 16 + 8}px` }}
          onClick={() => toggleFolder(fullPath)}
        >
          {isExpanded ? (
            <ChevronDown size={16} className="mr-1 flex-shrink-0" />
          ) : (
            <ChevronRight size={16} className="mr-1 flex-shrink-0" />
          )}
          {isExpanded ? (
            <FolderOpen size={16} className="mr-2 flex-shrink-0" />
          ) : (
            <Folder size={16} className="mr-2 flex-shrink-0" />
          )}
          <span className="truncate text-sm font-medium">{node.name}</span>
        </motion.div>
        <AnimatePresence>
          {isExpanded && node.children && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.2 }}
            >
              {node.children.map((child) =>
                renderTreeNode(child, fullPath, level + 1)
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    );
  };

  return (
    <div className="h-full bg-white border-r border-gray-200 overflow-y-auto">
      <div className="p-3 border-b border-gray-200">
        <h3 className="text-sm font-semibold text-gray-800">Project Files</h3>
      </div>
      <div className="p-2">
        {files.map((file) => renderTreeNode(file))}
      </div>
    </div>
  );
};

export default FileTree;