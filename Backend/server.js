const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const dotenv = require('dotenv');
const path = require('path');
const http = require('http');
const { Server } = require('socket.io');
const rateLimit = require('express-rate-limit');
const authMiddleware = require('./middleware/auth');

// Routes
const otpRoutes = require('./routes/otpRoutes');
const investigatorRoutes = require('./routes/investigators');
const personnelRoutes = require('./routes/personnel');
const dutiesRoutes = require('./routes/duties');
const teamRoutes = require('./routes/teams');
const caseRoutes = require('./routes/caseRoutes');
const caseStatsRoutes = require('./routes/caseStats');
const fileRoutes = require('./routes/fileRoutes');
const authRoutes = require('./routes/authRoutes');
const publicRoutes = require('./routes/publicSearch');
const coRoutes = require('./routes/co');
const legalAuthRoutes = require('./routes/legalAuth');

dotenv.config();

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
cors: {
origin: 'http://localhost:3000',
methods: ['GET', 'POST', 'PUT'],
credentials: true,
},
pingTimeout: 60000,
pingInterval: 25000,
maxHttpBufferSize: 1e6,
});
app.set('io', io);

// Middleware
app.use(cors({ origin: 'http://localhost:3000', credentials: true }));
app.use(express.json());
app.use('/uploads', express.static(path.join(__dirname, 'Uploads')));

// Rate limit for case add
const caseAddLimiter = rateLimit({
windowMs: 15 * 60 * 1000,
max: 100,
});

// Public case creation endpoint
app.post('/api/public/cases/add', caseAddLimiter, async (req, res) => {
console.log('[PublicCaseAdd] Received request:', {
headers: req.headers,
body: req.body,
timestamp: new Date().toISOString(),
});
try {
const { taskingDate, serviceNumber, name, unit, offence, description, teamName, rank, isCivilian } = req.body;
if (!taskingDate || !serviceNumber || !name || !unit || !offence || !description) {
console.warn('[PublicCaseAdd] Missing required fields:', req.body);
return res.status(400).json({ message: 'All fields required' });
}
if (!/^\d{5,}$/.test(serviceNumber)) {
console.warn('[PublicCaseAdd] Invalid service number:', serviceNumber);
return res.status(400).json({ message: 'Service number must be numeric & ≥ 5 digits' });
}
const taskDate = new Date(taskingDate);
if (isNaN(taskDate.getTime())) {
console.warn('[PublicCaseAdd] Invalid taskingDate:', taskingDate);
return res.status(400).json({ message: 'Invalid tasking date' });
}
const y = taskDate.getFullYear().toString().slice(-2);
const m = (taskDate.getMonth() + 1).toString().padStart(2, '0');
const d = taskDate.getDate().toString().padStart(2, '0');
const dateStr = `${y}${m}${d}`;
const start = new Date(taskDate.setHours(0, 0, 0, 0));
const end = new Date(taskDate.setHours(23, 59, 59, 999));
const count = await mongoose.model('Case').countDocuments({ taskingDate: { $gte: start, $lte: end } });
const caseData = {
taskingDate,
serviceNumber,
name,
unit,
offence,
description,
caseId: `${dateStr}/${count + 1}`,
serialNumber: (await mongoose.model('Case').countDocuments()) + 1,
status: 'New',
servedBy: null,
servedAt: null,
orderDateTime: null,
rank: rank || '',
isCivilian: isCivilian || false,
};
if (teamName) {
const team = await mongoose.model('Team').findOne({ teamName: teamName.trim() });
if (!team) {
console.warn('[PublicCaseAdd] Team not found:', teamName);
return res.status(400).json({ message: 'Team not found' });
}
caseData.investigationTeam = team._id;
}
const newCase = new (mongoose.model('Case'))(caseData);
await newCase.save();
await newCase.populate([
{ path: 'investigationTeam', select: 'teamName' },
{ path: 'closedBy', select: 'name' },
{ path: 'servedBy', select: 'name' },
{ path: 'comments.createdBy', select: 'name' },
]);
console.log('[PublicCaseAdd] Case created:', {
caseId: newCase.caseId,
status: newCase.status,
timestamp: new Date().toISOString(),
});
io.emit('caseUpdated');
res.status(201).json({ message: 'Case created', case: newCase });
} catch (err) {
console.error('[PublicCaseAdd] Error:', {
error: err.message,
stack: err.stack,
timestamp: new Date().toISOString(),
});
if (err.name === 'ValidationError') {
return res.status(400).json({
message: 'Validation failed',
errors: Object.values(err.errors).map((e) => e.message),
});
}
res.status(500).json({ message: 'Server error', error: err.message });
}
});

// MongoDB Connection
async function connectMongoDB() {
try {
await mongoose.connect(process.env.MONGODB_URI);
console.log('✅ Connected to MongoDB');
} catch (err) {
console.error('❌ MongoDB error:', err);
throw err;
}
}

async function startServer() {
// Mount Routes
app.use('/api/public', publicRoutes);
app.use('/api/otp', otpRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/personnel', personnelRoutes);
app.use('/api/duties', dutiesRoutes);
app.use('/api/teams', authMiddleware, teamRoutes);
app.use('/api/cases', authMiddleware, caseRoutes(io ));
app.use('/api/cases', caseStatsRoutes);
app.use('/api/investigators', investigatorRoutes);
app.use('/api/files', fileRoutes);
app.use('/api/co', coRoutes);
app.use('/api/legalAuth', legalAuthRoutes);

// Comment endpoint
app.post('/api/cases/:id/comments', authMiddleware, async (req, res) => {
try {
const caseId = req.params.id;
const { text, type = 'comment' } = req.body;
if (!text) {
return res.status(400).json({ message: 'Comment text is required' });
}
const caseItem = await mongoose.model('Case').findById(caseId);
if (!caseItem) {
return res.status(404).json({ message: 'Case not found' });
}
if (caseItem.status === 'Closed') {
return res.status(400).json({ message: 'Cannot add comments to a closed case' });
}
const newComment = {
text,
createdBy: req.user.id,
createdAt: new Date(),
type,
};
caseItem.comments.push(newComment);
await caseItem.save();
const populatedCase = await mongoose
.model('Case')
.findById(caseId)
.populate('comments.createdBy', 'name');
res.status(200).json({ message: 'Comment added', case: populatedCase });
io.emit('caseUpdate', { caseId, comment: newComment });
} catch (error) {
console.error('[Comment Error]', error);
res.status(500).json({ error: 'Server error' });
}
});

// Root route
app.get('/', (req, res) => res.send('✅ Backend is running'));

// DB Connect
await connectMongoDB();

// Socket.io
io.on('connection', (socket) => {
console.log(`🔌 Connected: ${socket.id}`);
socket.on('ping', () => socket.emit('pong'));
socket.on('disconnect', (reason) =>
console.log(`🔌 Disconnected: ${socket.id} - ${reason}`)
);
});

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => console.log(`🚀 Server running on port ${PORT}`));
}

startServer().catch((err) => {
console.error('❌ Startup failed:', err);
process.exit(1);
});

module.exports = {};