-- AI分析历史记录表（PostgreSQL版本）
-- 用于保存用户的各类分析结果，支持查看历史分析

-- 创建分析类型枚举
CREATE TYPE analysis_type_enum AS ENUM ('data_sampling', 'relationship_inference', 'ontology_modeling', 'ai_insights');

-- 创建状态枚举
CREATE TYPE analysis_status_enum AS ENUM ('pending', 'completed', 'failed');

-- 分析历史主表
CREATE TABLE IF NOT EXISTS analysis_history (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL,
  analysis_type analysis_type_enum NOT NULL,
  graph_db_name VARCHAR(255) NOT NULL,
  analysis_title VARCHAR(500),
  analysis_params JSONB,
  analysis_result JSONB NOT NULL,
  status analysis_status_enum DEFAULT 'completed',
  error_message TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 创建索引
CREATE INDEX idx_analysis_user_id ON analysis_history(user_id);
CREATE INDEX idx_analysis_type ON analysis_history(analysis_type);
CREATE INDEX idx_analysis_graph_db_name ON analysis_history(graph_db_name);
CREATE INDEX idx_analysis_created_at ON analysis_history(created_at DESC);

-- 分析收藏表（用户可以收藏重要的分析结果）
CREATE TABLE IF NOT EXISTS analysis_favorites (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL,
  analysis_id INTEGER NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (user_id, analysis_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (analysis_id) REFERENCES analysis_history(id) ON DELETE CASCADE
);

-- 分析标签表（用户可以给分析打标签）
CREATE TABLE IF NOT EXISTS analysis_tags (
  id SERIAL PRIMARY KEY,
  analysis_id INTEGER NOT NULL,
  tag_name VARCHAR(50) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (analysis_id) REFERENCES analysis_history(id) ON DELETE CASCADE
);

CREATE INDEX idx_tag_name ON analysis_tags(tag_name);

-- 创建更新时间触发器函数
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

-- 为analysis_history表添加更新时间触发器
CREATE TRIGGER update_analysis_history_updated_at 
BEFORE UPDATE ON analysis_history 
FOR EACH ROW 
EXECUTE FUNCTION update_updated_at_column();

-- 插入测试数据（可选）
-- INSERT INTO analysis_history (user_id, analysis_type, graph_db_name, analysis_title, analysis_result)
-- VALUES (1, 'data_sampling', 'test_graph', '测试数据采样', '{"summary": {"totalTables": 5}}'::jsonb);

COMMENT ON TABLE analysis_history IS 'AI分析历史记录表';
COMMENT ON TABLE analysis_favorites IS '分析收藏表';
COMMENT ON TABLE analysis_tags IS '分析标签表';
