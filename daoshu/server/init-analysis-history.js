import pg from 'pg';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config();

const { Pool } = pg;

// PostgreSQL 连接配置
const pool = new Pool({
  host: process.env.PG_HOST || 'localhost',
  port: process.env.PG_PORT || 5432,
  database: process.env.PG_DATABASE || 'daoshu_db',
  user: process.env.PG_USER || 'postgres',
  password: process.env.PG_PASSWORD || 'postgres',
});

async function initAnalysisHistory() {
  console.log('🚀 开始初始化AI分析历史表...');
  
  try {
    // 读取SQL文件
    const sqlPath = path.join(__dirname, 'database', 'migrations', '001_create_analysis_history_pg.sql');
    const sql = fs.readFileSync(sqlPath, 'utf8');
    
    console.log('📄 读取SQL文件:', sqlPath);
    
    // 执行SQL
    await pool.query(sql);
    
    console.log('✅ AI分析历史表创建成功！');
    console.log('\n创建的表：');
    console.log('  - analysis_history (分析历史主表)');
    console.log('  - analysis_favorites (收藏表)');
    console.log('  - analysis_tags (标签表)');
    console.log('\n支持的分析类型：');
    console.log('  - data_sampling (数据采样)');
    console.log('  - relationship_inference (关系推断)');
    console.log('  - ontology_modeling (本体建模)');
    console.log('  - ai_insights (AI洞察)');
    
    // 验证表是否创建成功
    const result = await pool.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
      AND table_name IN ('analysis_history', 'analysis_favorites', 'analysis_tags')
      ORDER BY table_name
    `);
    
    console.log('\n✓ 验证表创建成功:');
    result.rows.forEach(row => {
      console.log(`  ✓ ${row.table_name}`);
    });
    
  } catch (error) {
    console.error('❌ 初始化失败:', error.message);
    console.error('详细错误:', error);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

// 执行初始化
initAnalysisHistory();
