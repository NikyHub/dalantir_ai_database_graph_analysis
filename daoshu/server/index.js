import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';

// 导入路由
import authRouter from './routes/auth.js';
import usersRouter from './routes/users.js';
import projectsRouter from './routes/projects.js';
import aiRouter from './routes/ai.js';
import graphRouter from './routes/graph.js';
import analysisRouter from './routes/analysis.js';
import databaseRouter from './routes/database.js';
import agentRouter from './routes/agent.js';

// 导入性能监控
import performanceMonitor from './services/performanceMonitor.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// 内存监控 - 每30秒输出一次内存使用情况
setInterval(() => {
  const used = process.memoryUsage();
  if (used.heapUsed > 2 * 1024 * 1024 * 1024) {
    console.warn('⚠️ 内存使用较高:', {
      rss: `${Math.round(used.rss / 1024 / 1024)}MB`,
      heapTotal: `${Math.round(used.heapTotal / 1024 / 1024)}MB`,
      heapUsed: `${Math.round(used.heapUsed / 1024 / 1024)}MB`,
      external: `${Math.round(used.external / 1024 / 1024)}MB`
    });
    if (global.gc) {
      global.gc();
    }
  }
}, 30000);

// 进程内存限制警告
const memLimit = parseInt(process.env.NODE_OPTIONS?.match(/--max-old-space-size=(\d+)/)?.[1] || '0');
if (memLimit > 0) {
  console.log(`✅ Node.js 内存限制: ${memLimit}MB`);
} else {
  console.warn('⚠️ 未设置内存限制，建议使用: NODE_OPTIONS=--max-old-space-size=4096');
}

// 中间件
app.use(cors());
app.use(express.json({ limit: '500mb' }));
app.use(express.urlencoded({ extended: true, limit: '500mb' }));

// 全局超时（30分钟）
app.use((req, res, next) => {
  req.setTimeout(1800000);
  res.setTimeout(1800000);
  next();
});

// 请求日志
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
  next();
});

// API 路由
app.use('/api/auth', authRouter);
app.use('/api/users', usersRouter);
app.use('/api/projects', projectsRouter);
app.use('/api/ai', aiRouter);
app.use('/api/graph', graphRouter);
app.use('/api/analysis', analysisRouter);
app.use('/api', databaseRouter);
app.use('/api/agent', agentRouter);

// 健康检查
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    service: 'DaoShu AI Backend'
  });
});

// 根路由
app.get('/', (req, res) => {
  res.json({
    service: 'DaoShu AI Backend',
    version: '3.0',
    endpoints: {
      health: 'GET /health',
      auth: '/api/auth',
      users: '/api/users',
      projects: '/api/projects',
      ai: '/api/ai',
      graph: '/api/graph',
      analysis: '/api/analysis',
      database: '/api/connect',
      agent: '/api/agent'
    }
  });
});

// 404 处理
app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: 'Endpoint not found'
  });
});

// 错误处理中间件
app.use((err, req, res, next) => {
  console.error('Error:', err);
  res.status(500).json({
    success: false,
    error: err.message || 'Internal server error'
  });
});

// 启动服务器
const HOST = process.env.HOST || 'localhost';
const server = app.listen(PORT, HOST, () => {
  console.log(`
╔════════════════════════════════════════╗
║   DaoShu AI Backend Server Started    ║
╠════════════════════════════════════════╣
║  Host: ${HOST.padEnd(32)} ║
║  Port: ${PORT.toString().padEnd(32)} ║
║  Env:  ${(process.env.NODE_ENV || 'development').padEnd(32)} ║
╠════════════════════════════════════════╣
║  Routes:                               ║
║  /api/auth          /api/users         ║
║  /api/projects      /api/ai           ║
║  /api/graph         /api/analysis     ║
║  /api/connect       /api/agent        ║
║  /health                              ║
╚════════════════════════════════════════╝
  `);

  if (process.env.NODE_ENV === 'production' || process.env.ENABLE_MONITORING === 'true') {
    console.log('🚀 启动性能监控...');
    performanceMonitor.startMonitoring(60);
  }
}).on('error', (err) => {
  if (err.code === 'EACCES') {
    console.error(`❌ 端口 ${PORT} 需要管理员权限或被占用`);
  } else if (err.code === 'EADDRINUSE') {
    console.error(`❌ 端口 ${PORT} 已被占用`);
  } else {
    console.error('❌ 服务器启动失败:', err);
  }
  process.exit(1);
});

export default app;
