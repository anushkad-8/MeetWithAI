import React, { useState } from 'react';
import { ChevronDown, ChevronRight, Lightbulb, Code, AlertCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const AIContextualHelp = ({ insights }) => {
  const [expandedItems, setExpandedItems] = useState(new Set());

  const toggleExpanded = (id) => {
    const newExpanded = new Set(expandedItems);
    if (newExpanded.has(id)) {
      newExpanded.delete(id);
    } else {
      newExpanded.add(id);
    }
    setExpandedItems(newExpanded);
  };

  const getInsightIcon = (type) => {
    switch (type) {
      case 'contextual-help':
        return <Code className="w-4 h-4 text-blue-500" />;
      case 'explanation':
        return <Lightbulb className="w-4 h-4 text-yellow-500" />;
      case 'knowledge-gap':
        return <AlertCircle className="w-4 h-4 text-orange-500" />;
      default:
        return <Lightbulb className="w-4 h-4 text-gray-500" />;
    }
  };

  const formatInsight = (insight) => {
    if (insight.type === 'contextual-help') {
      return {
        title: `Help: ${insight.reference}`,
        content: insight.help,
        timestamp: insight.timestamp
      };
    }
    
    if (insight.references) {
      return {
        title: 'Code References Found',
        content: insight.references.map(ref => `${ref.type}: ${ref.name}`).join(', '),
        details: insight.summary,
        timestamp: new Date()
      };
    }

    return {
      title: 'AI Insight',
      content: JSON.stringify(insight, null, 2),
      timestamp: new Date()
    };
  };

  return (
    <div className="h-full bg-white">
      <div className="p-4 border-b border-gray-200">
        <h3 className="text-lg font-semibold text-gray-900 flex items-center">
          <Lightbulb className="w-5 h-5 mr-2 text-yellow-500" />
          AI Contextual Help
        </h3>
      </div>

      <div className="p-4 space-y-3 overflow-y-auto max-h-96">
        <AnimatePresence>
          {insights.length === 0 ? (
            <div className="text-center text-gray-500 py-8">
              <Lightbulb className="w-8 h-8 mx-auto mb-2 text-gray-400" />
              <p className="text-sm">AI will provide contextual help as you discuss code</p>
            </div>
          ) : (
            insights.map((insight, index) => {
              const formatted = formatInsight(insight);
              const isExpanded = expandedItems.has(index);

              return (
                <motion.div
                  key={index}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="border border-gray-200 rounded-lg overflow-hidden"
                >
                  <div
                    className="p-3 bg-gray-50 cursor-pointer hover:bg-gray-100 transition-colors"
                    onClick={() => toggleExpanded(index)}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-2">
                        {getInsightIcon(insight.type)}
                        <span className="font-medium text-sm text-gray-900">
                          {formatted.title}
                        </span>
                      </div>
                      {isExpanded ? (
                        <ChevronDown className="w-4 h-4 text-gray-500" />
                      ) : (
                        <ChevronRight className="w-4 h-4 text-gray-500" />
                      )}
                    </div>
                    
                    <div className="text-xs text-gray-500 mt-1">
                      {formatted.timestamp ? new Date(formatted.timestamp).toLocaleTimeString() : 'Just now'}
                    </div>
                  </div>

                  <AnimatePresence>
                    {isExpanded && (
                      <motion.div
                        initial={{ height: 0 }}
                        animate={{ height: 'auto' }}
                        exit={{ height: 0 }}
                        className="overflow-hidden"
                      >
                        <div className="p-3 border-t border-gray-200">
                          <div className="text-sm text-gray-700 whitespace-pre-wrap">
                            {formatted.content}
                          </div>
                          {formatted.details && (
                            <div className="mt-2 text-xs text-gray-600 border-t pt-2">
                              <strong>Summary:</strong> {formatted.details}
                            </div>
                          )}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>
              );
            })
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

export default AIContextualHelp;