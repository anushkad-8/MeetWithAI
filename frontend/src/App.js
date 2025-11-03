import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import Header from './components/Common/Header';
import SessionRoom from './components/Session/SessionRoom';
import './App.css';



function App() {
  return (
    <Router>
      <div className="App min-h-screen bg-gray-50">
        <Header />
        <main className="container mx-auto px-4 py-6">
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/session/:id" element={<SessionRoom />} />
          </Routes>
        </main>
        <Toaster position="top-right" />
      </div>
    </Router>
  );
}

const HomePage = () => (
  <div className="text-center">
    <h1 className="text-4xl font-bold text-gray-900 mb-6">
      AI-Powered Pair Programming
    </h1>
    <p className="text-xl text-gray-600 mb-8">
      Collaborate with real-time AI assistance and contextual help
    </p>
    <button 
      className="bg-blue-600 text-white px-8 py-3 rounded-lg text-lg font-semibold hover:bg-blue-700 transition-colors"
      onClick={() => window.location.href = '/session/new'}
    >
      Start New Session
    </button>
  </div>
);

export default App;