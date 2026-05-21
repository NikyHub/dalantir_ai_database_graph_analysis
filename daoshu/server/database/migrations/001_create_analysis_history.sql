-- AI分析历史记录表
-- 用于保存用户的各类分析结果，支持查看历史分析

CREATE TABLE IF NOT EXISTS analysis_history (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  analysis_type ENUM('data_sampling', 'relationship_inference', 'ontology_modeling', 'ai_insights') NOT NULL,
  graph_db_name VARCHAR(255) NOT NULL,
  analysis_title VARCHAR(500),
  analysis_params JSON,
  analysis_result JSON NOT NULL,
  status ENUM('pending', 'completed', 'failed') DEFAULT 'completed',
  error_message TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_user_id (user_id),
  INDEX idx_analysis_type (analysis_type),
  INDEX idx_graph_db_name (graph_db_name),
  INDEX idx_created_at (created_at),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 分析收藏表（用户可以收藏重要的分析结果）
CREATE TABLE IF NOT EXISTS analysis_favorites (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  analysis_id INT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY unique_user_analysis (user_id, analysis_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (analysis_id) REFERENCES analysis_history(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 分析标签表（用户可以给分析打标签）
CREATE TABLE IF NOT EXISTS analysis_tags (
  id INT AUTO_INCREMENT PRIMARY KEY,
  analysis_id INT NOT NULL,
  tag_name VARCHAR(50) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_tag_name (tag_name),
  FOREIGN KEY (analysis_id) REFERENCES analysis_history(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
