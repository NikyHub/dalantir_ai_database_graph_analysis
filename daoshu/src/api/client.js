import axios from 'axios';

// API 基础 URL
const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5174/api';

// 导出基础 URL 供其他组件使用
export const BASE_URL = API_BASE_URL.replace('/api', '');

// 创建 axios 实例
const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// 请求拦截器 - 添加 Token
apiClient.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('auth_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// 响应拦截器 - 处理错误
apiClient.interceptors.response.use(
  (response) => {
    return response.data;
  },
  (error) => {
    if (error.response) {
      // 服务器返回错误
      const { status, data } = error.response;
      
      if (status === 401) {
        // Token 过期或无效，清除本地存储
        localStorage.removeItem('auth_token');
        localStorage.removeItem('user_data');
        window.location.href = '/';
      }
      
      return Promise.reject({
        status,
        message: data.error || 'Request failed',
        code: data.code,
        ...data
      });
    } else if (error.request) {
      // 请求发送但没有收到响应
      return Promise.reject({
        message: 'Network error. Please check your connection.',
        isNetworkError: true
      });
    } else {
      // 其他错误
      return Promise.reject({
        message: error.message || 'An error occurred'
      });
    }
  }
);

// ==================== 用户 API ====================

export const userAPI = {
  // 注册
  register: (data) => apiClient.post('/users/register', data),
  
  // 登录
  login: (email, password) => apiClient.post('/users/login', { email, password }),
  
  // 模拟登录（开发模式）
  mockLogin: (subscription_plan) => apiClient.post('/users/mock-login', { subscription_plan }),
  
  // 获取当前用户信息
  getMe: () => apiClient.get('/users/me'),
  
  // 更新用户信息
  updateMe: (data) => apiClient.put('/users/me', data),
  
  // 获取用户统计
  getStats: () => apiClient.get('/users/stats'),
};

// ==================== 项目 API ====================

export const projectAPI = {
  // 获取所有项目
  getAll: () => apiClient.get('/projects'),
  
  // 创建项目
  create: (data) => apiClient.post('/projects', data),
  
  // 获取项目详情
  getById: (projectId) => apiClient.get(`/projects/${projectId}`),
  
  // 更新项目
  update: (projectId, data) => apiClient.put(`/projects/${projectId}`, data),
  
  // 删除项目
  delete: (projectId) => apiClient.delete(`/projects/${projectId}`),
  
  // 保存新版本
  saveVersion: (projectId, data) => apiClient.post(`/projects/${projectId}/versions`, data),
  
  // 获取版本历史
  getVersions: (projectId, params) => apiClient.get(`/projects/${projectId}/versions`, { params }),
  
  // 获取特定版本
  getVersion: (projectId, versionId) => apiClient.get(`/projects/${projectId}/versions/${versionId}`),
  
  // 添加协作者
  addCollaborator: (projectId, data) => apiClient.post(`/projects/${projectId}/collaborators`, data),
  
  // 移除协作者
  removeCollaborator: (projectId, userId) => apiClient.delete(`/projects/${projectId}/collaborators/${userId}`),
};

// ==================== AI API ====================

export const aiAPI = {
  // AI 分析
  analyze: (data) => apiClient.post('/ai/analyze', data),
  
  // 优化建议
  optimize: (data) => apiClient.post('/ai/optimize', data),
  
  // 推断关系
  inferRelationships: (data) => apiClient.post('/ai/infer-relationships', data),
  
  // 获取分析历史
  getHistory: (params) => apiClient.get('/ai/history', { params }),
  
  // 获取分析详情
  getLog: (logId) => apiClient.get(`/ai/history/${logId}`),
};

// ==================== 工具函数 ====================

/**
 * 设置认证 Token
 */
export const setAuthToken = (token) => {
  if (token) {
    localStorage.setItem('auth_token', token);
  } else {
    localStorage.removeItem('auth_token');
  }
};

/**
 * 获取认证 Token
 */
export const getAuthToken = () => {
  return localStorage.getItem('auth_token');
};

/**
 * 清除认证信息
 */
export const clearAuth = () => {
  localStorage.removeItem('auth_token');
  localStorage.removeItem('user_data');
};

/**
 * 检查是否已认证
 */
export const isAuthenticated = () => {
  return !!getAuthToken();
};

export default apiClient;