const Session = require('../models/Session');
const ChatLog = require('../models/ChatLog');

const createSession = async (req, res) => {
  try {
    const { repositoryId, participants } = req.body;
    
    const session = new Session({
      repositoryId,
      participants,
      status: 'active',
      createdAt: new Date()
    });
    
    await session.save();
    res.status(201).json(session);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

const getSession = async (req, res) => {
  try {
    const session = await Session.findById(req.params.id)
      .populate('repositoryId')
      .populate('participants.userId');
    
    if (!session) {
      return res.status(404).json({ error: 'Session not found' });
    }
    
    res.json(session);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

const updateSession = async (req, res) => {
  try {
    const session = await Session.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true }
    );
    
    res.json(session);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

const endSession = async (req, res) => {
  try {
    const session = await Session.findByIdAndUpdate(
      req.params.id,
      { status: 'ended', endedAt: new Date() },
      { new: true }
    );
    
    res.json(session);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

module.exports = {
  createSession,
  getSession,
  updateSession,
  endSession
};