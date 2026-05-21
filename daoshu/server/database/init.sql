-- 道数科技数据库初始化脚本
-- PostgreSQL 14+

-- 创建数据库（如果不存在）
-- CREATE DATABASE daoshu_db;

-- 连接到数据库
-- \c daoshu_db;

-- 创建扩展
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================
-- 1. 用户表
-- ============================================
CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    openid VARCHAR(100) UNIQUE NOT NULL,
    unionid VARCHAR(100),
    nickname VARCHAR(100),
    avatar_url VARCHAR(500),
    phone VARCHAR(20),
    email VARCHAR(100),
    
    -- 订阅信息
    subscription_plan VARCHAR(20) DEFAULT 'free' CHECK (subscription_plan IN ('free', 'pro', 'enterprise')),
    subscription_status VARCHAR(20) DEFAULT 'active' CHECK (subscription_status IN ('active', 'expired', 'cancelled')),
    subscription_start_date TIMESTAMP,
    subscription_end_date TIMESTAMP,
    
    -- 使用统计
    ai_analysis_count INT DEFAULT 0,
    ai_analysis_limit INT DEFAULT 3,
    max_tables INT DEFAULT 5,
    
    -- 时间戳
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    last_login_at TIMESTAMP
);

-- 创建索引
CREATE INDEX IF NOT EXISTS idx_users_openid ON users(openid);
CREATE INDEX IF NOT EXISTS idx_users_subscription_plan ON users(subscription_plan);
CREATE INDEX IF NOT EXISTS idx_users_created_at ON users(created_at);

-- ============================================
-- 2. 项目表
-- ============================================
CREATE TABLE IF NOT EXISTS projects (
    id SERIAL PRIMARY KEY,
    user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name VARCHAR(200) NOT NULL,
    description TEXT,
    database_type VARCHAR(50) DEFAULT 'generic',
    
    -- 项目数据（JSON格式）
    tables JSONB DEFAULT '[]',
    relationships JSONB DEFAULT '[]',
    notes JSONB DEFAULT '[]',
    areas JSONB DEFAULT '[]',
    types JSONB DEFAULT '[]',
    enums JSONB DEFAULT '[]',
    
    -- 视图设置
    pan_x FLOAT DEFAULT 0,
    pan_y FLOAT DEFAULT 0,
    zoom FLOAT DEFAULT 1,
    
    -- 协作
    is_public BOOLEAN DEFAULT FALSE,
    share_token VARCHAR(100),
    
    -- 统计
    table_count INT DEFAULT 0,
    view_count INT DEFAULT 0,
    
    -- 时间戳
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 创建索引
CREATE INDEX IF NOT EXISTS idx_projects_user_id ON projects(user_id);
CREATE INDEX IF NOT EXISTS idx_projects_share_token ON projects(share_token);
CREATE INDEX IF NOT EXISTS idx_projects_created_at ON projects(created_at);

-- ============================================
-- 3. 项目版本表
-- ============================================
CREATE TABLE IF NOT EXISTS project_versions (
    id SERIAL PRIMARY KEY,
    project_id INT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    version_number INT NOT NULL,
    
    -- 版本数据快照
    snapshot JSONB NOT NULL,
    
    -- 变更信息
    change_description TEXT,
    changed_by INT REFERENCES users(id),
    
    -- 时间戳
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    UNIQUE(project_id, version_number)
);

-- 创建索引
CREATE INDEX IF NOT EXISTS idx_project_versions_project_id ON project_versions(project_id);
CREATE INDEX IF NOT EXISTS idx_project_versions_created_at ON project_versions(created_at);

-- ============================================
-- 4. AI分析记录表
-- ============================================
CREATE TABLE IF NOT EXISTS ai_analysis_logs (
    id SERIAL PRIMARY KEY,
    user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    project_id INT REFERENCES projects(id) ON DELETE SET NULL,
    
    -- 分析信息
    analysis_type VARCHAR(50),
    input_data JSONB,
    output_data JSONB,
    
    -- 统计
    tokens_used INT,
    cost DECIMAL(10, 4),
    duration_ms INT,
    
    -- 状态
    status VARCHAR(20) DEFAULT 'success' CHECK (status IN ('success', 'failed')),
    error_message TEXT,
    
    -- 时间戳
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 创建索引
CREATE INDEX IF NOT EXISTS idx_ai_analysis_logs_user_id ON ai_analysis_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_ai_analysis_logs_project_id ON ai_analysis_logs(project_id);
CREATE INDEX IF NOT EXISTS idx_ai_analysis_logs_created_at ON ai_analysis_logs(created_at);

-- ============================================
-- 5. 订阅订单表
-- ============================================
CREATE TABLE IF NOT EXISTS subscription_orders (
    id SERIAL PRIMARY KEY,
    user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    order_no VARCHAR(50) UNIQUE NOT NULL,
    
    -- 订单信息
    plan VARCHAR(20) NOT NULL CHECK (plan IN ('free', 'pro', 'enterprise')),
    duration INT NOT NULL,
    amount DECIMAL(10, 2) NOT NULL,
    
    -- 支付信息
    payment_method VARCHAR(20) CHECK (payment_method IN ('wechat', 'alipay')),
    payment_status VARCHAR(20) DEFAULT 'pending' CHECK (payment_status IN ('pending', 'paid', 'failed', 'refunded')),
    transaction_id VARCHAR(100),
    paid_at TIMESTAMP,
    
    -- 时间戳
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 创建索引
CREATE INDEX IF NOT EXISTS idx_subscription_orders_user_id ON subscription_orders(user_id);
CREATE INDEX IF NOT EXISTS idx_subscription_orders_order_no ON subscription_orders(order_no);
CREATE INDEX IF NOT EXISTS idx_subscription_orders_payment_status ON subscription_orders(payment_status);

-- ============================================
-- 6. 协作成员表
-- ============================================
CREATE TABLE IF NOT EXISTS project_collaborators (
    id SERIAL PRIMARY KEY,
    project_id INT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    
    -- 权限
    role VARCHAR(20) DEFAULT 'viewer' CHECK (role IN ('owner', 'editor', 'viewer')),
    
    -- 时间戳
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    UNIQUE(project_id, user_id)
);

-- 创建索引
CREATE INDEX IF NOT EXISTS idx_project_collaborators_project_id ON project_collaborators(project_id);
CREATE INDEX IF NOT EXISTS idx_project_collaborators_user_id ON project_collaborators(user_id);

-- ============================================
-- 7. 操作日志表
-- ============================================
CREATE TABLE IF NOT EXISTS activity_logs (
    id SERIAL PRIMARY KEY,
    user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    project_id INT REFERENCES projects(id) ON DELETE SET NULL,
    
    -- 操作信息
    action VARCHAR(50) NOT NULL,
    entity_type VARCHAR(50),
    entity_id VARCHAR(100),
    details JSONB,
    
    -- 客户端信息
    ip_address VARCHAR(50),
    user_agent TEXT,
    
    -- 时间戳
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 创建索引
CREATE INDEX IF NOT EXISTS idx_activity_logs_user_id ON activity_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_activity_logs_project_id ON activity_logs(project_id);
CREATE INDEX IF NOT EXISTS idx_activity_logs_created_at ON activity_logs(created_at);

-- ============================================
-- 触发器：自动更新 updated_at
-- ============================================
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

-- 为需要的表创建触发器
CREATE TRIGGER update_users_updated_at 
    BEFORE UPDATE ON users
    FOR EACH ROW 
    EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_projects_updated_at 
    BEFORE UPDATE ON projects
    FOR EACH ROW 
    EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_subscription_orders_updated_at 
    BEFORE UPDATE ON subscription_orders
    FOR EACH ROW 
    EXECUTE FUNCTION update_updated_at_column();

-- ============================================
-- 插入测试数据（可选）
-- ============================================

-- 测试用户1：免费版
INSERT INTO users (openid, nickname, avatar_url, subscription_plan, ai_analysis_count, ai_analysis_limit, max_tables)
VALUES ('test_openid_free', '测试用户（免费版）', 'https://api.dicebear.com/7.x/avataaars/svg?seed=free', 'free', 0, 3, 5)
ON CONFLICT (openid) DO NOTHING;

-- 测试用户2：专业版
INSERT INTO users (openid, nickname, avatar_url, subscription_plan, ai_analysis_count, ai_analysis_limit, max_tables, subscription_start_date, subscription_end_date)
VALUES ('test_openid_pro', '测试用户（专业版）', 'https://api.dicebear.com/7.x/avataaars/svg?seed=pro', 'pro', 5, 50, 50, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP + INTERVAL '30 days')
ON CONFLICT (openid) DO NOTHING;

-- 测试用户3：企业版
INSERT INTO users (openid, nickname, avatar_url, subscription_plan, ai_analysis_count, ai_analysis_limit, max_tables, subscription_start_date, subscription_end_date)
VALUES ('test_openid_enterprise', '测试用户（企业版）', 'https://api.dicebear.com/7.x/avataaars/svg?seed=enterprise', 'enterprise', 100, 999999, 999999, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP + INTERVAL '365 days')
ON CONFLICT (openid) DO NOTHING;

-- ============================================
-- 完成
-- ============================================
SELECT 'Database initialized successfully!' AS status;

-- 显示表信息
SELECT 
    schemaname,
    tablename,
    pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename)) AS size
FROM pg_tables
WHERE schemaname = 'public'
ORDER BY tablename;