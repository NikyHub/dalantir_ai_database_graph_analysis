/**
 * AI分析面板集成示例
 * 展示如何在AIAnalystPanel中集成分析历史功能
 */

// ============ 1. 导入必要的组件和工具 ============
import { useState } from 'react';
import { Button } from '@douyinfe/semi-ui';
import AnalysisHistoryModal from '../AnalysisHistory/AnalysisHistoryModal';
import { autoSaveAnalysis } from '../../utils/analysisStorage';

// ============ 2. 在组件中添加状态 ============
function AIAnalystPanel() {
  // ... 其他状态
  const [showHistory, setShowHistory] = useState(false);
  
  // ============ 3. 在分析完成后自动保存 ============
  
  // 示例1: 数据采样完成后保存
  const startSampling = async () => {
    setDataSampling(true);
    try {
      // ... 执行采样逻辑
      const result = await performSampling();
      setSampledData(result);
      
      // 🔥 自动保存分析结果
      if (graphDBName) {
        await autoSaveAnalysis(
          'data_sampling',
          graphDBName,
          `数据采样 - ${new Date().toLocaleString('zh-CN')}`,
          {
            tables: tables.length,
            sampleSize: 1000
          },
          result
        );
      }
    } catch (error) {
      console.error('采样失败:', error);
    } finally {
      setDataSampling(false);
    }
  };
  
  // 示例2: 关系推断完成后保存
  const analyzeRelationships = async () => {
    setAnalyzing(true);
    try {
      // ... 执行关系推断
      const suggestions = await inferRelationships();
      setRelationshipSuggestions(suggestions);
      
      // 🔥 自动保存分析结果
      if (graphDBName) {
        await autoSaveAnalysis(
          'relationship_inference',
          graphDBName,
          `关系推断 - ${new Date().toLocaleString('zh-CN')}`,
          {
            tableCount: tables.length
          },
          {
            suggestions,
            appliedCount: appliedRelationships.size
          }
        );
      }
    } catch (error) {
      console.error('关系推断失败:', error);
    } finally {
      setAnalyzing(false);
    }
  };
  
  // 示例3: 本体建模完成后保存
  const buildOntology = async () => {
    setOntologyLoading(true);
    try {
      // ... 执行本体建模
      const result = await performOntologyModeling();
      setOntology(result);
      
      // 🔥 自动保存分析结果
      if (graphDBName) {
        await autoSaveAnalysis(
          'ontology_modeling',
          graphDBName,
          `本体建模 - ${new Date().toLocaleString('zh-CN')}`,
          {
            algorithm: 'enhanced',
            nodeCount: result.nodes?.length || 0
          },
          result
        );
      }
    } catch (error) {
      console.error('本体建模失败:', error);
    } finally {
      setOntologyLoading(false);
    }
  };
  
  // 示例4: AI洞察完成后保存
  const generateInsights = async () => {
    setAnalyzing(true);
    try {
      // ... 生成AI洞察
      const result = await performAIAnalysis();
      setInsights(result);
      
      // 🔥 自动保存分析结果
      if (graphDBName) {
        await autoSaveAnalysis(
          'ai_insights',
          graphDBName,
          `AI洞察 - ${new Date().toLocaleString('zh-CN')}`,
          {
            useIterative: useIterative
          },
          result
        );
      }
    } catch (error) {
      console.error('AI洞察失败:', error);
    } finally {
      setAnalyzing(false);
    }
  };
  
  // ============ 4. 渲染UI ============
  return (
    <div className="ai-analyst-panel">
      {/* 顶部工具栏 - 添加查看历史按钮 */}
      <div className="toolbar flex justify-between items-center mb-4">
        <h2>AI分析助手</h2>
        <div className="flex gap-2">
          {/* 🔥 查看历史按钮 */}
          <Button
            icon={<i className="fa-solid fa-clock-rotate-left"></i>}
            onClick={() => setShowHistory(true)}
          >
            使用记录
          </Button>
          
          <Button
            icon={<i className="fa-solid fa-cog"></i>}
            onClick={() => setConfigMode(true)}
          >
            配置
          </Button>
        </div>
      </div>
      
      {/* 分析内容区域 */}
      <div className="analysis-content">
        {/* ... 其他分析内容 */}
      </div>
      
      {/* 🔥 分析历史模态框 */}
      <AnalysisHistoryModal 
        visible={showHistory} 
        onClose={() => setShowHistory(false)} 
      />
    </div>
  );
}

// ============ 5. 可选：手动保存功能 ============
// 如果需要用户手动保存，可以添加保存按钮

import { manualSaveAnalysis } from '../../utils/analysisStorage';

const handleManualSave = async () => {
  if (!sampledData) {
    Toast.warning('没有可保存的分析结果');
    return;
  }
  
  await manualSaveAnalysis(
    'data_sampling',
    graphDBName,
    `手动保存 - ${new Date().toLocaleString('zh-CN')}`,
    { manual: true },
    sampledData
  );
};

// 在UI中添加保存按钮
<Button 
  icon={<i className="fa-solid fa-save"></i>}
  onClick={handleManualSave}
>
  保存结果
</Button>

// ============ 6. 数据库初始化 ============
// 在服务器启动时，确保数据库表已创建
// 运行: mysql -u root -p your_database < server/database/migrations/001_create_analysis_history.sql

export default AIAnalystPanel;
