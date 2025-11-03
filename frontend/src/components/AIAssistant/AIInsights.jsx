import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Brain, 
  Lightbulb, 
  Code, 
  FileText, 
  ArrowRight, 
  Clock,
  Target,
  TrendingUp,
  AlertCircle,
  CheckCircle
} from 'lucide-react';

const AIInsights = ({ sessionId, codeContext, conversationHistory, isActive }) => {
  const [insights, setInsights] = useState([]);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('suggestions');

  useEffect(() => {
    if (isActive && codeContext) {
      generateInsights();
    }
  }, [codeContext, conversationHistory, isActive]);

  const generateInsights = async () => {
    setLoading(true);
    try {
      // Simulate AI analysis - replace with actual API call
      await new Promise(resolve => setTimeout(resolve, 1500));
      
      const mockInsights = [
        {
          id: 1,
          type: 'suggestion',
          title: 'Code Optimization Opportunity',
          description: 'The current loop in processUserData() could be optimized using Array.map() for better performance.',
          confidence: 85,
          file: 'src/utils/userProcessor.js',
          line: 45,
          impact: 'medium',
          timestamp: new Date()
        },
        {
          id: 2,
          type: 'context',
          title: 'Related Function Context',
          description: 'The validateInput() function mentioned is defined in the validation module and includes email and phone validation.',
          confidence: 95,
          file: 'src/validators/index.js',
          line: 12,
          impact: 'low',
          timestamp: new Date()
        },
        {
          id: 3,
          type: 'warning',
          title: 'Potential Issue Detected',
          description: 'The async function lacks proper error handling which could cause unhandled promise rejections.',
          confidence: 78,
          file: 'src/services/apiService.js',
          line: 89,
          impact: 'high',
          timestamp: new Date()
        },
        {
          id: 4,
          type: 'insight',
          title: 'Pattern Recognition',
          description: 'Similar implementation found in 3 other files. Consider creating a reusable utility function.',
          confidence: 92,
          file: 'Multiple files',
          line: null,
          impact: 'medium',
          timestamp: new Date()
        }
      ];
      
      setInsights(mockInsights);
    } catch (error) {
      console.error('Error generating insights:', error);
    } finally {
      setLoading(false);
    }
  };

  const getInsightIcon = (type) => {
    switch (type) {
      case 'suggestion': return <Lightbulb className="w-4 h-4" />;
      case 'context': return <FileText className="w-4 h-4" />;
      case 'warning': return <AlertCircle className="w-4 h-4" />;
      case 'insight': return <Brain className="w-4 h-4" />;
      default: return <Code className="w-4 h-4" />;
    }
  };

  const getInsightColor = (type) => {
    switch (type) {
      case 'suggestion': return 'blue';
      case 'context': return 'green';
      case 'warning': return 'orange';
      case 'insight': return 'purple';
      default: return 'gray';
    }
  };

  const getImpactColor = (impact) => {
    switch (impact) {
      case 'high': return 'text-red-600 bg-red-100';
      case 'medium': return 'text-yellow-600 bg-yellow-100';
      case 'low': return 'text-green-600 bg-green-100';
      default: return 'text-gray-600 bg-gray-100';
    }
  };

  const filteredInsights = insights.filter(insight => {
    if (activeTab === 'suggestions') return insight.type === 'suggestion';
    if (activeTab === 'context') return insight.type === 'context';
    if (activeTab === 'warnings') return insight.type === 'warning';
    if (activeTab === 'patterns') return insight.type === 'insight';
    return true;
  });

  const tabs = [
    { id: 'suggestions', label: 'Suggestions', icon: Lightbulb, count: insights.filter(i => i.type === 'suggestion').length },
    { id: 'context', label: 'Context', icon: FileText, count: insights.filter(i => i.type === 'context').length },
    { id: 'warnings', label: 'Warnings', icon: AlertCircle, count: insights.filter(i => i.type === 'warning').length },
    { id: 'patterns', label: 'Patterns', icon: TrendingUp, count: insights.filter(i => i.type === 'insight').length }
  ];

  if (!isActive) {
    return (
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <div className="text-center">
          <Brain className="w-12 h-12 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">AI Insights</h3>
          <p className="text-sm text-gray-500">
            Start coding or discussing to get AI-powered insights and suggestions
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200">
      {/* Header */}
      <div className="p-4 border-b border-gray-200">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Brain className="w-5 h-5 text-purple-600" />
            <h3 className="text-lg font-medium text-gray-900">AI Insights</h3>
          </div>
          <div className="flex items-center space-x-2">
            {loading && (
              <div className="flex items-center space-x-2 text-sm text-gray-500">
                <div className="animate-spin w-4 h-4 border-2 border-purple-600 border-t-transparent rounded-full"></div>
                <span>Analyzing...</span>
              </div>
            )}
            <button
              onClick={generateInsights}
              disabled={loading}
              className="px-3 py-1 text-sm bg-purple-100 text-purple-700 rounded-md hover:bg-purple-200 disabled:opacity-50"
            >
              Refresh
            </button>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b border-gray-200">
        <nav className="flex space-x-8 px-4" aria-label="Tabs">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`
                  py-3 px-1 border-b-2 font-medium text-sm flex items-center space-x-2
                  ${activeTab === tab.id
                    ? 'border-purple-500 text-purple-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                  }
                `}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
                {tab.count > 0 && (
                  <span className={`
                    px-2 py-1 text-xs rounded-full
                    ${activeTab === tab.id ? 'bg-purple-100 text-purple-800' : 'bg-gray-100 text-gray-600'}
                  `}>
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Content */}
      <div className="p-4 max-h-96 overflow-y-auto">
        <AnimatePresence mode="wait">
          {loading ? (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="space-y-4"
            >
              {[...Array(3)].map((_, i) => (
                <div key={i} className="animate-pulse">
                  <div className="h-4 bg-gray-200 rounded w-3/4 mb-2"></div>
                  <div className="h-3 bg-gray-200 rounded w-1/2"></div>
                </div>
              ))}
            </motion.div>
          ) : filteredInsights.length > 0 ? (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-4"
            >
              {filteredInsights.map((insight) => {
                const color = getInsightColor(insight.type);
                return (
                  <motion.div
                    key={insight.id}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    className="border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow"
                  >
                    <div className="flex items-start space-x-3">
                      <div className={`p-2 rounded-lg bg-${color}-100 text-${color}-600 flex-shrink-0`}>
                        {getInsightIcon(insight.type)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between mb-2">
                          <h4 className="text-sm font-medium text-gray-900 truncate">
                            {insight.title}
                          </h4>
                          <div className="flex items-center space-x-2">
                            <span className={`px-2 py-1 text-xs rounded-full ${getImpactColor(insight.impact)}`}>
                              {insight.impact}
                            </span>
                            <span className="text-xs text-gray-500">
                              {insight.confidence}%
                            </span>
                          </div>
                        </div>
                        <p className="text-sm text-gray-600 mb-3">
                          {insight.description}
                        </p>
                        <div className="flex items-center justify-between">
                          <div className="flex items-center space-x-2 text-xs text-gray-500">
                            <FileText className="w-3 h-3" />
                            <span>{insight.file}</span>
                            {insight.line && (
                              <>
                                <span>:</span>
                                <span>Line {insight.line}</span>
                              </>
                            )}
                          </div>
                          <button className="flex items-center space-x-1 text-xs text-purple-600 hover:text-purple-800">
                            <span>View</span>
                            <ArrowRight className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </motion.div>
          ) : (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="text-center py-8"
            >
              <Target className="w-12 h-12 text-gray-400 mx-auto mb-4" />
              <h4 className="text-sm font-medium text-gray-900 mb-2">
                No {activeTab} found
              </h4>
              <p className="text-sm text-gray-500">
                Continue coding and discussing to get AI-powered insights
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Footer */}
      <div className="px-4 py-3 bg-gray-50 border-t border-gray-200 rounded-b-lg">
        <div className="flex items-center justify-between text-xs text-gray-500">
          <div className="flex items-center space-x-1">
            <Clock className="w-3 h-3" />
            <span>Last updated: {new Date().toLocaleTimeString()}</span>
          </div>
          <div className="flex items-center space-x-1">
            <CheckCircle className="w-3 h-3" />
            <span>AI Analysis Active</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AIInsights;