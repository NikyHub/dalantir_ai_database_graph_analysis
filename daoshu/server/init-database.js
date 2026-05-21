import pg from 'pg';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

dotenv.config();

const { Pool } = pg;
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// PostgreSQL 连接配置
const pool = new Pool({
  host: process.env.PG_HOST || 'localhost',
  port: process.env.PG_PORT || 5432,
  database: process.env.PG_DATABASE || 'daoshu_db',
  user: process.env.PG_USER || 'postgres',
  password: process.env.PG_PASSWORD || 'postgres',
});

async function initDatabase() {
  const client = await pool.connect();
  
  try {
    console.log('开始初始化数据库...');
    
    // 读取SQL文件
    const sqlFile = path.join(__dirname, 'database', 'init-auth.sql');
    const sql = fs.readFileSync(sqlFile, 'utf8');
    
    // 执行SQL
    await client.query(sql);
    
    console.log('✓ 数据库初始化成功！');
    console.log('✓ 已删除旧的微信登录相关表');
    console.log('✓ 已创建新的用户认证表结构');
    console.log('  - users (用户表)');
    console.log('  - subscriptions (订阅表)');
    console.log('  - payments (支付记录表)');
    
  } catch (error) {
    console.error('数据库初始化失败:', error);
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

// 运行初始化
initDatabase()
  .then(() => {
    console.log('\n数据库初始化完成！');
    process.exit(0);
  })
  .catch((error) => {
    console.error('\n数据库初始化失败:', error);
    process.exit(1);
  });
