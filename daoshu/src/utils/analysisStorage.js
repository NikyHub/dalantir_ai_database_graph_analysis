import axios from 'axios';
import { Toast } from '@douyinfe/semi-ui';

// 获取 API 基础 URL
const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5174/api';

/**
 * 保存分析结果到服务器
 * @param {string} analysisType - 分析类型: data_sampling, relationship_inference, ontology_modeling, ai_insights
 * @param {string} graphDBName - 图数据库名称
 * @param {string} analysisTitle - 分析标题
 * @param {object} analysisParams - 分析参数
 * @param {object} analysisResult - 分析结果
 * @returns {Promise<object>} 保存结果
 */
export async function saveAnalysisResult(analysisType, graphDBName, analysisTitle, analysisParams, analysisResult) {
  try {
    const token = localStorage.getItem('token');
    if (!token) {
      console.warn('用户未登录，跳过保存分析结果');
      return { success: false, error: '用户未登录' };
    }

    const response = await axios.post(
      `${API_BASE_URL}/analysis/save`,
      {
        analysisType,
        graphDBName,
        analysisTitle,
        analysisParams,
        analysisResult
      },
      {
        headers: { Authorization: `Bearer ${token}` }
      }
    );

    if (response.data.success) {
      console.log('✅ 分析结果已保存:', response.data.data);
      return { success: true, data: response.data.data };
    } else {
      console.error('❌ 保存分析结果失败:', response.data.error);
      return { success: false, error: response.data.error };
    }
  } catch (error) {
    console.error('❌ 保存分析结果异常:', error);
    return { success: false, error: error.message };
  }
}

/**
 * 自动保存分析结果（静默保存，不显示提示）
 */
export async function autoSaveAnalysis(analysisType, graphDBName, analysisTitle, analysisParams, analysisResult) {
  const result = await saveAnalysisResult(analysisType, graphDBName, analysisTitle, analysisParams, analysisResult);
  if (result.success) {
    console.log('📝 分析结果已自动保存');
  }
  return result;
}

/**
 * 手动保存分析结果（显示提示）
 */
export async function manualSaveAnalysis(analysisType, graphDBName, analysisTitle, analysisParams, analysisResult) {
  Toast.info('正在保存分析结果...');
  const result = await saveAnalysisResult(analysisType, graphDBName, analysisTitle, analysisParams, analysisResult);
  
  if (result.success) {
    Toast.success('分析结果已保存');
  } else {
    Toast.error(`保存失败: ${result.error}`);
  }
  
  return result;
}

/**
 * 获取分析历史列表
 */
export async function getAnalysisHistory(params = {}) {
  try {
    const token = localStorage.getItem('token');
    if (!token) {
      return { success: false, error: '用户未登录' };
    }

    const response = await axios.get(`${API_BASE_URL}/analysis/history`, {
      headers: { Authorization: `Bearer ${token}` },
      params
    });

    return response.data;
  } catch (error) {
    console.error('获取分析历史失败:', error);
    return { success: false, error: error.message };
  }
}

/**
 * 删除分析记录
 */
export async function deleteAnalysis(id) {
  try {
    const token = localStorage.getItem('token');
    if (!token) {
      return { success: false, error: '用户未登录' };
    }

    const response = await axios.delete(`${API_BASE_URL}/analysis/${id}`, {
      headers: { Authorization: `Bearer ${token}` }
    });

    return response.data;
  } catch (error) {
    console.error('删除分析记录失败:', error);
    return { success: false, error: error.message };
  }
}

export default {
  saveAnalysisResult,
  autoSaveAnalysis,
  manualSaveAnalysis,
  getAnalysisHistory,
  deleteAnalysis
};
