import { query } from '../config/database.js';

/**
 * 订阅计划限制配置
 */
const PLAN_LIMITS = {
  free: {
    ai_analysis_limit: 3,
    max_tables: 5,
    max_projects: 3,
    max_collaborators: 0
  },
  pro: {
    ai_analysis_limit: 50,
    max_tables: 50,
    max_projects: 20,
    max_collaborators: 3
  },
  enterprise: {
    ai_analysis_limit: 999999,
    max_tables: 999999,
    max_projects: 999999,
    max_collaborators: 999999
  }
};

/**
 * 检查用户的 AI 分析次数限制
 */
export const checkAILimit = async (req, res, next) => {
  try {
    const userId = req.user.userId;
    
    // 获取用户信息
    const result = await query(
      'SELECT subscription_plan, ai_analysis_count, ai_analysis_limit FROM users WHERE id = $1',
      [userId]
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({ 
        success: false, 
        error: 'User not found' 
      });
    }
    
    const user = result.rows[0];
    const limit = user.ai_analysis_limit || PLAN_LIMITS[user.subscription_plan]?.ai_analysis_limit || 3;
    
    if (user.ai_analysis_count >= limit) {
      return res.status(403).json({
        success: false,
        error: 'AI analysis limit reached',
        code: 'AI_LIMIT_REACHED',
        current: user.ai_analysis_count,
        limit: limit,
        plan: user.subscription_plan
      });
    }
    
    // 将用户信息附加到请求对象
    req.userPlan = user.subscription_plan;
    req.aiUsage = {
      current: user.ai_analysis_count,
      limit: limit
    };
    
    next();
  } catch (error) {
    console.error('Check AI limit error:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to check AI limit' 
    });
  }
};

/**
 * 检查用户的表数量限制
 */
export const checkTableLimit = async (req, res, next) => {
  try {
    const userId = req.user.userId;
    const { tableCount } = req.body; // 前端传递的表数量
    
    // 获取用户信息
    const result = await query(
      'SELECT subscription_plan, max_tables FROM users WHERE id = $1',
      [userId]
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({ 
        success: false, 
        error: 'User not found' 
      });
    }
    
    const user = result.rows[0];
    const limit = user.max_tables || PLAN_LIMITS[user.subscription_plan]?.max_tables || 5;
    
    if (tableCount > limit) {
      return res.status(403).json({
        success: false,
        error: 'Table limit exceeded',
        code: 'TABLE_LIMIT_EXCEEDED',
        current: tableCount,
        limit: limit,
        plan: user.subscription_plan
      });
    }
    
    req.userPlan = user.subscription_plan;
    req.tableLimit = limit;
    
    next();
  } catch (error) {
    console.error('Check table limit error:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to check table limit' 
    });
  }
};

/**
 * 检查用户的项目数量限制
 */
export const checkProjectLimit = async (req, res, next) => {
  try {
    const userId = req.user.userId;
    
    // 获取用户信息和项目数量
    const userResult = await query(
      'SELECT subscription_plan FROM users WHERE id = $1',
      [userId]
    );
    
    if (userResult.rows.length === 0) {
      return res.status(404).json({ 
        success: false, 
        error: 'User not found' 
      });
    }
    
    const user = userResult.rows[0];
    const limit = PLAN_LIMITS[user.subscription_plan]?.max_projects || 3;
    
    // 获取用户当前项目数量
    const projectResult = await query(
      'SELECT COUNT(*) as count FROM projects WHERE owner_id = $1 AND deleted_at IS NULL',
      [userId]
    );
    
    const currentCount = parseInt(projectResult.rows[0].count);
    
    if (currentCount >= limit) {
      return res.status(403).json({
        success: false,
        error: 'Project limit reached',
        code: 'PROJECT_LIMIT_REACHED',
        current: currentCount,
        limit: limit,
        plan: user.subscription_plan
      });
    }
    
    req.userPlan = user.subscription_plan;
    req.projectLimit = limit;
    
    next();
  } catch (error) {
    console.error('Check project limit error:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to check project limit' 
    });
  }
};

/**
 * 检查用户是否有权限访问项目
 */
export const checkProjectAccess = async (req, res, next) => {
  try {
    const userId = req.user.userId;
    const projectId = req.params.projectId || req.body.projectId;
    
    if (!projectId) {
      return res.status(400).json({ 
        success: false, 
        error: 'Project ID required' 
      });
    }
    
    // 检查用户是否是项目所有者或协作者
    const result = await query(
      `SELECT p.id, p.owner_id, pc.user_id as collaborator_id, pc.role
       FROM projects p
       LEFT JOIN project_collaborators pc ON p.id = pc.project_id AND pc.user_id = $1
       WHERE p.id = $2 AND p.deleted_at IS NULL`,
      [userId, projectId]
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({ 
        success: false, 
        error: 'Project not found' 
      });
    }
    
    const project = result.rows[0];
    
    // 检查是否是所有者或协作者
    if (project.owner_id !== userId && !project.collaborator_id) {
      return res.status(403).json({ 
        success: false, 
        error: 'Access denied' 
      });
    }
    
    // 将项目信息和角色附加到请求对象
    req.project = {
      id: project.id,
      isOwner: project.owner_id === userId,
      role: project.owner_id === userId ? 'owner' : project.role
    };
    
    next();
  } catch (error) {
    console.error('Check project access error:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to check project access' 
    });
  }
};

/**
 * 检查用户是否是项目所有者
 */
export const requireProjectOwner = async (req, res, next) => {
  if (!req.project || !req.project.isOwner) {
    return res.status(403).json({ 
      success: false, 
      error: 'Only project owner can perform this action' 
    });
  }
  next();
};

/**
 * 增加 AI 分析使用次数
 */
export const incrementAIUsage = async (userId) => {
  try {
    await query(
      'UPDATE users SET ai_analysis_count = ai_analysis_count + 1, updated_at = NOW() WHERE id = $1',
      [userId]
    );
    return true;
  } catch (error) {
    console.error('Increment AI usage error:', error);
    return false;
  }
};

/**
 * 获取用户限制信息
 */
export const getUserLimits = async (userId) => {
  try {
    const result = await query(
      `SELECT 
        subscription_plan,
        ai_analysis_count,
        ai_analysis_limit,
        max_tables,
        (SELECT COUNT(*) FROM projects WHERE owner_id = $1 AND deleted_at IS NULL) as project_count
       FROM users 
       WHERE id = $1`,
      [userId]
    );
    
    if (result.rows.length === 0) {
      return null;
    }
    
    const user = result.rows[0];
    const planLimits = PLAN_LIMITS[user.subscription_plan] || PLAN_LIMITS.free;
    
    return {
      plan: user.subscription_plan,
      ai: {
        current: user.ai_analysis_count,
        limit: user.ai_analysis_limit || planLimits.ai_analysis_limit
      },
      tables: {
        limit: user.max_tables || planLimits.max_tables
      },
      projects: {
        current: parseInt(user.project_count),
        limit: planLimits.max_projects
      },
      collaborators: {
        limit: planLimits.max_collaborators
      }
    };
  } catch (error) {
    console.error('Get user limits error:', error);
    return null;
  }
};

export { PLAN_LIMITS };