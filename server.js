require('dotenv').config();

const path = require('path');
const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { DataTypes, Sequelize, UniqueConstraintError } = require('sequelize');
const { version } = require('./package.json');

const app = express();
app.use(cors());
app.use(express.json({ limit: '100kb' }));

const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET;
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '24h';
if (!JWT_SECRET) {
  throw new Error('JWT_SECRET must be set in the environment.');
}

const databaseFile = process.env.DB_NAME || 'tasks.db';
const sequelize = new Sequelize({
  dialect: 'sqlite',
  storage: process.env.DB_STORAGE || (
    path.isAbsolute(databaseFile) ? databaseFile : path.join(__dirname, databaseFile)
  ),
  logging: false
});

const User = sequelize.define('User', {
  username: {
    type: DataTypes.STRING(50),
    allowNull: true,
    unique: true
  },
  email: {
    type: DataTypes.STRING(254),
    allowNull: true,
    unique: true,
    validate: { isEmail: true }
  },
  passwordHash: {
    type: DataTypes.STRING,
    allowNull: false
  }
});

const Task = sequelize.define('Task', {
  title: {
    type: DataTypes.STRING(255),
    allowNull: false
  },
  description: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  completed: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false
  }
});

User.hasMany(Task, {
  foreignKey: { name: 'userId', allowNull: false },
  onDelete: 'CASCADE'
});
Task.belongsTo(User, {
  foreignKey: { name: 'userId', allowNull: false }
});

function publicUser(user) {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    createdAt: user.createdAt
  };
}

function authenticateToken(req, res, next) {
  const authorization = req.get('Authorization') || '';
  const match = /^Bearer\s+(.+)$/i.exec(authorization);
  if (!match) {
    return res.status(401).json({ error: 'A bearer token is required.' });
  }

  try {
    const payload = jwt.verify(match[1], JWT_SECRET);
    const userId = Number(payload.sub);
    if (!Number.isSafeInteger(userId)) {
      return res.status(401).json({ error: 'Invalid or expired token.' });
    }
    req.userId = userId;
    return next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token.' });
  }
}

app.get('/', (req, res) => {
  return res.json({
    message: 'Welcome to Task Management API',
    version,
    endpoints: {
      health: '/health',
      register: 'POST /api/register',
      login: 'POST /api/login',
      tasks: 'GET /api/tasks (requires auth)',
      createTask: 'POST /api/tasks (requires auth)',
      updateTask: 'PUT /api/tasks/:id (requires auth)',
      deleteTask: 'DELETE /api/tasks/:id (requires auth)'
    }
  });
});

async function healthCheck(req, res) {
  await sequelize.authenticate();
  return res.json({ status: 'ok', service: 'tasks-api' });
}

app.get('/health', healthCheck);
app.get('/api/health', healthCheck);

app.post('/api/register', async (req, res) => {
  const body = req.body || {};
  const emailValue = typeof body.email === 'string'
    ? body.email.trim().toLowerCase()
    : '';
  const usernameValue = typeof body.username === 'string'
    ? body.username.trim()
    : '';
  const email = emailValue || null;
  const username = usernameValue || null;
  const password = body.password;

  if ((!email && !username) || typeof password !== 'string' || password.length < 8) {
    return res.status(400).json({
      error: 'Provide an email or username and a password of at least 8 characters.'
    });
  }
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: 'Provide a valid email address.' });
  }
  if (username && (username.length > 50 || username.length === 0)) {
    return res.status(400).json({ error: 'Username must be between 1 and 50 characters.' });
  }

  try {
    const user = await User.create({
      email,
      username,
      passwordHash: await bcrypt.hash(password, 12)
    });
    return res.status(201).json({ user: publicUser(user) });
  } catch (error) {
    if (error instanceof UniqueConstraintError) {
      return res.status(409).json({ error: 'Email or username is already registered.' });
    }
    throw error;
  }
});

app.post('/api/login', async (req, res) => {
  const body = req.body || {};
  const email = typeof body.email === 'string'
    ? body.email.trim().toLowerCase()
    : '';
  const username = typeof body.username === 'string'
    ? body.username.trim()
    : '';
  const password = body.password;

  if ((!email && !username) || typeof password !== 'string') {
    return res.status(400).json({ error: 'Provide an email or username and a password.' });
  }

  const user = await User.findOne({
    where: email ? { email } : { username }
  });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    return res.status(401).json({ error: 'Invalid credentials.' });
  }

  const token = jwt.sign({}, JWT_SECRET, {
    subject: String(user.id),
    expiresIn: JWT_EXPIRES_IN
  });
  return res.json({ token, user: publicUser(user) });
});

app.get('/api/tasks', authenticateToken, async (req, res) => {
  const tasks = await Task.findAll({
    where: { userId: req.userId },
    order: [['createdAt', 'DESC']]
  });
  return res.json(tasks);
});

app.post('/api/tasks', authenticateToken, async (req, res) => {
  const { title, description, completed } = req.body || {};
  if (typeof title !== 'string' || title.trim().length === 0 || title.length > 255) {
    return res.status(400).json({ error: 'Title must be between 1 and 255 characters.' });
  }
  if (description !== undefined && typeof description !== 'string') {
    return res.status(400).json({ error: 'Description must be a string.' });
  }
  if (completed !== undefined && typeof completed !== 'boolean') {
    return res.status(400).json({ error: 'Completed must be a boolean.' });
  }

  const task = await Task.create({
    title: title.trim(),
    description: description || null,
    completed: completed === undefined ? false : completed,
    userId: req.userId
  });
  return res.status(201).json(task);
});

app.put('/api/tasks/:id', authenticateToken, async (req, res) => {
  const taskId = Number(req.params.id);
  if (!Number.isSafeInteger(taskId) || taskId < 1) {
    return res.status(400).json({ error: 'Task ID must be a positive integer.' });
  }

  const body = req.body || {};
  const updates = {};
  if (Object.prototype.hasOwnProperty.call(body, 'title')) {
    if (typeof body.title !== 'string' || body.title.trim().length === 0 || body.title.length > 255) {
      return res.status(400).json({ error: 'Title must be between 1 and 255 characters.' });
    }
    updates.title = body.title.trim();
  }
  if (Object.prototype.hasOwnProperty.call(body, 'description')) {
    if (typeof body.description !== 'string') {
      return res.status(400).json({ error: 'Description must be a string.' });
    }
    updates.description = body.description || null;
  }
  if (Object.prototype.hasOwnProperty.call(body, 'completed')) {
    if (typeof body.completed !== 'boolean') {
      return res.status(400).json({ error: 'Completed must be a boolean.' });
    }
    updates.completed = body.completed;
  }
  if (Object.keys(updates).length === 0) {
    return res.status(400).json({ error: 'Provide at least one task field to update.' });
  }

  const task = await Task.findOne({ where: { id: taskId, userId: req.userId } });
  if (!task) {
    return res.status(404).json({ error: 'Task not found.' });
  }
  await task.update(updates);
  return res.json(task);
});

app.delete('/api/tasks/:id', authenticateToken, async (req, res) => {
  const taskId = Number(req.params.id);
  if (!Number.isSafeInteger(taskId) || taskId < 1) {
    return res.status(400).json({ error: 'Task ID must be a positive integer.' });
  }

  const task = await Task.findOne({ where: { id: taskId, userId: req.userId } });
  if (!task) {
    return res.status(404).json({ error: 'Task not found.' });
  }
  await task.destroy();
  return res.json({ message: 'Task deleted successfully.' });
});

app.use((req, res) => {
  res.status(404).json({ error: 'Route not found.' });
});

app.use((error, req, res, next) => {
  if (res.headersSent) {
    return next(error);
  }
  if (error instanceof SyntaxError && Object.prototype.hasOwnProperty.call(error, 'body')) {
    return res.status(400).json({ error: 'Request body must be valid JSON.' });
  }
  console.error('Request failed:', error);
  return res.status(500).json({ error: 'Internal server error.' });
});

async function start() {
  await sequelize.authenticate();
  await sequelize.sync();
  return app.listen(PORT, () => {
    console.log(`Server listening on port ${PORT}`);
  });
}

if (require.main === module) {
  start().catch((error) => {
    console.error('Unable to start server:', error);
    process.exitCode = 1;
  });
}

module.exports = { app, sequelize, User, Task, start };
