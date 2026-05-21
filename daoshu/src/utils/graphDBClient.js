/**
 * 图数据库客户端 - Graph Database Client
 * 封装所有图数据库相关的API调用
 */

import axios from 'axios';

const API_BASE_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5174/api') + '/graph';

class GraphDBClient {
  constructor() {
    this.currentGraphDB = null;
    this.semanticLayerCache = null;
    
    // 🔥 创建带认证的axios实例
    this.axiosInstance = axios.create({
      baseURL: API_BASE_URL
    });
    
    // 🔥 添加请求拦截器，自动添加JWT Token
    this.axiosInstance.interceptors.request.use(
      (config) => {
        // 🔥 修复：使用正确的localStorage key（auth_token）
        const token = localStorage.getItem('auth_token');
        if (token) {
          config.headers['Authorization'] = `Bearer ${token}`;
          console.log('✅ JWT Token已添加到请求头');
        } else {
          console.warn('⚠️ 未找到JWT Token，请先登录');
          console.log('💡 提示：请确保已通过手机号登录');
        }
        return config;
      },
      (error) => {
        return Promise.reject(error);
      }
    );
  }

  /**
   * 🔥 获取认证Header（从localStorage获取JWT Token）
   * @deprecated 使用axiosInstance代替，自动添加认证Header
   */
  getAuthHeaders() {
    // 🔥 修复：使用正确的localStorage key（auth_token）
    const token = localStorage.getItem('auth_token');
    if (!token) {
      console.warn('⚠️ 未找到JWT Token，请先登录');
      return {};
    }
    return {
      'Authorization': `Bearer ${token}`
    };
  }

  /**
   * 注册图数据库实例
   * 🔥 使用axiosInstance自动添加JWT Token认证
   */
  async registerGraphDB(name, config = null) {
    try {
      // 🔥 使用环境变量中的正确密码，或使用空密码让后端使用环境变量
      const defaultConfig = {
        uri: 'bolt://localhost:7687',
        user: 'neo4j',
        password: '',  // 🔥 不在前端存储密码，让后端使用环境变量
        // 🔥 Neo4j Community版只支持默认数据库
        database: 'neo4j'
      };

      // 🔥 使用axiosInstance，自动添加认证Header
      const response = await this.axiosInstance.post('/register', {
        name,
        type: 'neo4j',
        config: config || defaultConfig
      });

      if (response.data.success) {
        this.currentGraphDB = name;
        console.log(`✅ 图数据库注册成功: ${name}`);
        return response.data;
      } else {
        throw new Error(response.data.error || '注册失败');
      }
    } catch (error) {
      console.error('注册图数据库失败:', error);
      throw new Error(`注册图数据库失败: ${error.message}`);
    }
  }

  /**
   * 导入数据到图数据库
   * @param {string} graphDBName - 图数据库名称
   * @param {Array} tables - 表结构
   * @param {Array} relationships - 关系
   * @param {Object} sampledData - 采样数据
   */
  async importData(graphDBName, tables, relationships, sampledData = null) {
    try {
      console.log(`🚀 开始导入数据到图数据库: ${graphDBName}`);
      console.log(`   - 表数量: ${tables.length}`);
      console.log(`   - 关系数量: ${relationships.length}`);
      console.log(`   - 采样数据: ${sampledData ? '有' : '无'}`);

      // 🔥 使用axiosInstance，自动添加认证Header
      const response = await this.axiosInstance.post('/import', {
        graphDBName,
        tables,
        relationships,
        sampledData
      });

      if (response.data.success) {
        console.log(`✅ 数据导入成功`);
        console.log(`   - 节点数: ${response.data.data.nodesCount}`);
        console.log(`   - 边数: ${response.data.data.edgesCount}`);
        return response.data.data;
      } else {
        throw new Error(response.data.error || '导入失败');
      }
    } catch (error) {
      console.error('导入数据失败:', error);
      throw new Error(`导入数据失败: ${error.message}`);
    }
  }

  /**
   * 提取语义层
   * @param {string} graphDBName - 图数据库名称
   */
  async extractSemanticLayer(graphDBName) {
    try {
      console.log(`🔍 提取语义层: ${graphDBName}`);

      // 🔥 使用axiosInstance，自动添加认证Header
      const response = await this.axiosInstance.get(`/semantic-layer/${graphDBName}`);

      if (response.data.success) {
        this.semanticLayerCache = response.data.data;
        console.log(`✅ 语义层提取成功`);
        console.log(`   - 核心对象: ${response.data.data.coreObjects.length}`);
        console.log(`   - 关系: ${response.data.data.relationships.length}`);
        console.log(`   - 推理路径: ${response.data.data.reasoningPaths.length}`);
        return response.data.data;
      } else {
        throw new Error(response.data.error || '提取失败');
      }
    } catch (error) {
      console.error('提取语义层失败:', error);
      throw new Error(`提取语义层失败: ${error.message}`);
    }
  }

  /**
   * 聚合所有语义层
   */
  async aggregateSemanticLayers() {
    try {
      const response = await axios.get(`${API_BASE_URL}/semantic-layer-aggregate`);

      if (response.data.success) {
        return response.data.data;
      } else {
        throw new Error(response.data.error || '聚合失败');
      }
    } catch (error) {
      console.error('聚合语义层失败:', error);
      throw new Error(`聚合语义层失败: ${error.message}`);
    }
  }

  /**
   * 准备AI上下文
   * @param {string} graphDBName - 图数据库名称
   * @param {Object} options - 选项
   */
  async prepareAIContext(graphDBName, options = {}) {
    try {
      console.log(`🤖 准备AI上下文: ${graphDBName}`);

      const response = await axios.post(`${API_BASE_URL}/ai-context`, {
        graphDBName,
        maxObjects: options.maxObjects || 20,
        maxPaths: options.maxPaths || 10
      });

      if (response.data.success) {
        console.log(`✅ AI上下文准备完成`);
        return response.data.data;
      } else {
        throw new Error(response.data.error || '准备失败');
      }
    } catch (error) {
      console.error('准备AI上下文失败:', error);
      throw new Error(`准备AI上下文失败: ${error.message}`);
    }
  }

  /**
   * 获取可视化数据
   * @param {string} graphDBName - 图数据库名称
   * @param {Object} options - 可视化选项
   */
  async getVisualizationData(graphDBName, options = {}) {
    try {
      console.log(`📊 获取可视化数据: ${graphDBName}`);

      const response = await axios.post(`${API_BASE_URL}/visualization`, {
        graphDBName,
        layout: options.layout || 'force',
        maxNodes: options.maxNodes || 100,
        maxEdges: options.maxEdges || 200
      });

      if (response.data.success) {
        console.log(`✅ 可视化数据获取成功`);
        console.log(`   - 节点数: ${response.data.data.nodes.length}`);
        console.log(`   - 边数: ${response.data.data.edges.length}`);
        return response.data.data;
      } else {
        throw new Error(response.data.error || '获取失败');
      }
    } catch (error) {
      console.error('获取可视化数据失败:', error);
      throw new Error(`获取可视化数据失败: ${error.message}`);
    }
  }

  /**
   * 执行自定义查询
   * @param {string} graphDBName - 图数据库名称
   * @param {string} query - nGQL查询语句
   */
  async executeQuery(graphDBName, query) {
    try {
      const response = await axios.post(`${API_BASE_URL}/query`, {
        graphDBName,
        query
      });

      if (response.data.success) {
        return response.data.data;
      } else {
        throw new Error(response.data.error || '查询失败');
      }
    } catch (error) {
      console.error('执行查询失败:', error);
      throw new Error(`执行查询失败: ${error.message}`);
    }
  }

  /**
   * 获取系统状态
   */
  async getSystemStatus() {
    try {
      const response = await axios.get(`${API_BASE_URL}/status`);

      if (response.data.success) {
        return response.data.data;
      } else {
        throw new Error(response.data.error || '获取状态失败');
      }
    } catch (error) {
      console.error('获取系统状态失败:', error);
      throw new Error(`获取系统状态失败: ${error.message}`);
    }
  }

  /**
   * 清除缓存
   */
  async clearCache() {
    try {
      const response = await axios.post(`${API_BASE_URL}/clear-cache`);

      if (response.data.success) {
        this.semanticLayerCache = null;
        console.log('✅ 缓存已清除');
        return response.data;
      } else {
        throw new Error(response.data.error || '清除失败');
      }
    } catch (error) {
      console.error('清除缓存失败:', error);
      throw new Error(`清除缓存失败: ${error.message}`);
    }
  }

  /**
   * 注销图数据库
   * @param {string} graphDBName - 图数据库名称
   */
  async unregisterGraphDB(graphDBName) {
    try {
      const response = await axios.delete(`${API_BASE_URL}/${graphDBName}`);

      if (response.data.success) {
        if (this.currentGraphDB === graphDBName) {
          this.currentGraphDB = null;
          this.semanticLayerCache = null;
        }
        console.log(`✅ 图数据库已注销: ${graphDBName}`);
        return response.data;
      } else {
        throw new Error(response.data.error || '注销失败');
      }
    } catch (error) {
      console.error('注销图数据库失败:', error);
      throw new Error(`注销图数据库失败: ${error.message}`);
    }
  }

  /**
   * 完整的本体建模流程
   * 一键完成：注册 → 导入 → 分析 → 提取语义层
   */
  async buildOntologyWithGraph(projectName, tables, relationships, sampledData = null) {
    try {
      console.log('🚀 开始完整的图数据库本体建模流程...');

      // 1. 注册图数据库
      const graphDBName = `project_${projectName}_${Date.now()}`;
      await this.registerGraphDB(graphDBName);

      // 2. 导入数据
      const importResult = await this.importData(graphDBName, tables, relationships, sampledData);

      // 3. 提取语义层（图数据库已自动完成分析）
      const semanticLayer = await this.extractSemanticLayer(graphDBName);

      console.log('✅ 图数据库本体建模完成！');

      return {
        graphDBName,
        importResult,
        semanticLayer,
        summary: {
          nodes: importResult.nodesCount,
          edges: importResult.edgesCount,
          coreObjects: semanticLayer.coreObjects.length,
          reasoningPaths: semanticLayer.reasoningPaths.length
        }
      };
    } catch (error) {
      console.error('本体建模流程失败:', error);
      throw error;
    }
  }

  /**
   * 完整的AI洞察流程
   * 基于图数据库分析结果
   */
  async analyzeWithGraph(graphDBName, aiEngine, config) {
    try {
      console.log('🤖 开始基于图数据库的AI分析...');

      // 1. 准备AI上下文（包含图算法结果）
      const aiContext = await this.prepareAIContext(graphDBName);

      // 2. 调用AI引擎分析
      // 注意：这里需要修改AI引擎以接受图上下文
      const analysis = await aiEngine.analyzeWithGraphContext(aiContext, config);

      console.log('✅ AI分析完成！');

      return {
        graphContext: aiContext,
        analysis,
        graphDBName
      };
    } catch (error) {
      console.error('AI分析流程失败:', error);
      throw error;
    }
  }

  /**
   * 获取当前图数据库名称
   */
  getCurrentGraphDB() {
    return this.currentGraphDB;
  }

  /**
   * 获取缓存的语义层
   */
  getCachedSemanticLayer() {
    return this.semanticLayerCache;
  }
}

// 创建单例
const graphDBClient = new GraphDBClient();

export default graphDBClient;