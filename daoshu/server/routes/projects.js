import express from 'express';
import { query, transaction } from '../config/database.js';
import { authenticateToken } from '../middleware/auth.js';
import { checkProjectLimit, checkProjectAccess, requireProjectOwner, checkTableLimit } from '../middleware/permissions.js';

const router = express.Router();

/**
 * 获取用户的所有项目
 * GET /api/projects
 */
router.get('/', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.userId;
    
    const result = await query(
      `SELECT p.id, p.name, p.description, p.thumbnail, p.created_at, p.updated_at,
              COUNT(DISTINCT pv.id) as version_count,
              MAX(pv.created_at) as last_version_at
       FROM projects p
       LEFT JOIN project_versions pv ON p.id = pv.project_id
       WHERE p.owner_id = $1 AND p.deleted_at IS NULL
       GROUP BY p.id
       ORDER BY p.updated_at DESC`,
      [userId]
    );
    
    res.json({
      success: true,
      projects: result.rows
    });
  } catch (error) {
    console.error('Get projects error:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to get projects' 
    });
  }
});

/**
 * 创建新项目
 * POST /api/projects
 */
router.post('/', authenticateToken, checkProjectLimit, async (req, res) => {
  try {
    const userId = req.user.userId;
    const { name, description, schema_data, thumbnail } = req.body;
    
    if (!name) {
      return res.status(400).json({ 
        success: false, 
        error: 'Project name is required' 
      });
    }
    
    // 使用事务创建项目和初始版本
    const result = await transaction(async (client) => {
      // 创建项目
      const projectResult = await client.query(
        `INSERT INTO projects (owner_id, name, description, thumbnail, created_at, updated_at)
         VALUES ($1, $2, $3, $4, NOW(), NOW())
         RETURNING id, name, description, thumbnail, created_at, updated_at`,
        [userId, name, description || '', thumbnail || null]
      );
      
      const project = projectResult.rows[0];
      
      // 创建初始版本
      if (schema_data) {
        await client.query(
          `INSERT INTO project_versions (project_id, version_number, schema_data, created_at)
           VALUES ($1, 1, $2, NOW())`,
          [project.id, JSON.stringify(schema_data)]
        );
      }
      
      // 记录活动日志
      await client.query(
        `INSERT INTO activity_logs (user_id, project_id, action, details, created_at)
         VALUES ($1, $2, 'create_project', $3, NOW())`,
        [userId, project.id, JSON.stringify({ project_name: name })]
      );
      
      return project;
    });
    
    res.status(201).json({
      success: true,
      message: 'Project created successfully',
      project: result
    });
  } catch (error) {
    console.error('Create project error:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to create project' 
    });
  }
});

/**
 * 获取单个项目详情
 * GET /api/projects/:projectId
 */
router.get('/:projectId', authenticateToken, checkProjectAccess, async (req, res) => {
  try {
    const { projectId } = req.params;
    
    // 获取项目信息
    const projectResult = await query(
      `SELECT p.id, p.name, p.description, p.thumbnail, p.owner_id, p.created_at, p.updated_at,
              u.nickname as owner_name, u.email as owner_email
       FROM projects p
       JOIN users u ON p.owner_id = u.id
       WHERE p.id = $1 AND p.deleted_at IS NULL`,
      [projectId]
    );
    
    if (projectResult.rows.length === 0) {
      return res.status(404).json({ 
        success: false, 
        error: 'Project not found' 
      });
    }
    
    const project = projectResult.rows[0];
    
    // 获取最新版本
    const versionResult = await query(
      `SELECT id, version_number, schema_data, created_at
       FROM project_versions
       WHERE project_id = $1
       ORDER BY version_number DESC
       LIMIT 1`,
      [projectId]
    );
    
    // 获取协作者
    const collaboratorsResult = await query(
      `SELECT pc.user_id, pc.role, u.nickname, u.email, u.avatar_url
       FROM project_collaborators pc
       JOIN users u ON pc.user_id = u.id
       WHERE pc.project_id = $1`,
      [projectId]
    );
    
    res.json({
      success: true,
      project: {
        ...project,
        latest_version: versionResult.rows[0] || null,
        collaborators: collaboratorsResult.rows,
        is_owner: req.project.isOwner,
        role: req.project.role
      }
    });
  } catch (error) {
    console.error('Get project error:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to get project' 
    });
  }
});

/**
 * 更新项目信息
 * PUT /api/projects/:projectId
 */
router.put('/:projectId', authenticateToken, checkProjectAccess, async (req, res) => {
  try {
    const { projectId } = req.params;
    const { name, description, thumbnail } = req.body;
    
    const updates = [];
    const values = [];
    let paramIndex = 1;
    
    if (name !== undefined) {
      updates.push(`name = $${paramIndex++}`);
      values.push(name);
    }
    
    if (description !== undefined) {
      updates.push(`description = $${paramIndex++}`);
      values.push(description);
    }
    
    if (thumbnail !== undefined) {
      updates.push(`thumbnail = $${paramIndex++}`);
      values.push(thumbnail);
    }
    
    if (updates.length === 0) {
      return res.status(400).json({ 
        success: false, 
        error: 'No fields to update' 
      });
    }
    
    updates.push(`updated_at = NOW()`);
    values.push(projectId);
    
    const result = await query(
      `UPDATE projects SET ${updates.join(', ')} 
       WHERE id = $${paramIndex} AND deleted_at IS NULL
       RETURNING id, name, description, thumbnail, updated_at`,
      values
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({ 
        success: false, 
        error: 'Project not found' 
      });
    }
    
    res.json({
      success: true,
      message: 'Project updated successfully',
      project: result.rows[0]
    });
  } catch (error) {
    console.error('Update project error:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to update project' 
    });
  }
});

/**
 * 保存项目新版本
 * POST /api/projects/:projectId/versions
 */
router.post('/:projectId/versions', authenticateToken, checkProjectAccess, checkTableLimit, async (req, res) => {
  try {
    const { projectId } = req.params;
    const { schema_data, comment } = req.body;
    
    if (!schema_data) {
      return res.status(400).json({ 
        success: false, 
        error: 'Schema data is required' 
      });
    }
    
    // 获取最新版本号
    const latestVersion = await query(
      'SELECT MAX(version_number) as max_version FROM project_versions WHERE project_id = $1',
      [projectId]
    );
    
    const nextVersion = (latestVersion.rows[0].max_version || 0) + 1;
    
    // 创建新版本
    const result = await query(
      `INSERT INTO project_versions (project_id, version_number, schema_data, comment, created_at)
       VALUES ($1, $2, $3, $4, NOW())
       RETURNING id, version_number, created_at`,
      [projectId, nextVersion, JSON.stringify(schema_data), comment || null]
    );
    
    // 更新项目的 updated_at
    await query(
      'UPDATE projects SET updated_at = NOW() WHERE id = $1',
      [projectId]
    );
    
    // 记录活动日志
    await query(
      `INSERT INTO activity_logs (user_id, project_id, action, details, created_at)
       VALUES ($1, $2, 'save_version', $3, NOW())`,
      [req.user.userId, projectId, JSON.stringify({ version: nextVersion, comment })]
    );
    
    res.status(201).json({
      success: true,
      message: 'Version saved successfully',
      version: result.rows[0]
    });
  } catch (error) {
    console.error('Save version error:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to save version' 
    });
  }
});

/**
 * 获取项目版本历史
 * GET /api/projects/:projectId/versions
 */
router.get('/:projectId/versions', authenticateToken, checkProjectAccess, async (req, res) => {
  try {
    const { projectId } = req.params;
    const { limit = 20, offset = 0 } = req.query;
    
    const result = await query(
      `SELECT id, version_number, comment, created_at
       FROM project_versions
       WHERE project_id = $1
       ORDER BY version_number DESC
       LIMIT $2 OFFSET $3`,
      [projectId, limit, offset]
    );
    
    const countResult = await query(
      'SELECT COUNT(*) as total FROM project_versions WHERE project_id = $1',
      [projectId]
    );
    
    res.json({
      success: true,
      versions: result.rows,
      total: parseInt(countResult.rows[0].total),
      limit: parseInt(limit),
      offset: parseInt(offset)
    });
  } catch (error) {
    console.error('Get versions error:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to get versions' 
    });
  }
});

/**
 * 获取特定版本详情
 * GET /api/projects/:projectId/versions/:versionId
 */
router.get('/:projectId/versions/:versionId', authenticateToken, checkProjectAccess, async (req, res) => {
  try {
    const { projectId, versionId } = req.params;
    
    const result = await query(
      `SELECT id, version_number, schema_data, comment, created_at
       FROM project_versions
       WHERE id = $1 AND project_id = $2`,
      [versionId, projectId]
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({ 
        success: false, 
        error: 'Version not found' 
      });
    }
    
    res.json({
      success: true,
      version: result.rows[0]
    });
  } catch (error) {
    console.error('Get version error:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to get version' 
    });
  }
});

/**
 * 删除项目（软删除）
 * DELETE /api/projects/:projectId
 */
router.delete('/:projectId', authenticateToken, checkProjectAccess, requireProjectOwner, async (req, res) => {
  try {
    const { projectId } = req.params;
    
    await query(
      'UPDATE projects SET deleted_at = NOW() WHERE id = $1',
      [projectId]
    );
    
    // 记录活动日志
    await query(
      `INSERT INTO activity_logs (user_id, project_id, action, details, created_at)
       VALUES ($1, $2, 'delete_project', $3, NOW())`,
      [req.user.userId, projectId, JSON.stringify({ project_id: projectId })]
    );
    
    res.json({
      success: true,
      message: 'Project deleted successfully'
    });
  } catch (error) {
    console.error('Delete project error:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to delete project' 
    });
  }
});

/**
 * 添加协作者
 * POST /api/projects/:projectId/collaborators
 */
router.post('/:projectId/collaborators', authenticateToken, checkProjectAccess, requireProjectOwner, async (req, res) => {
  try {
    const { projectId } = req.params;
    const { user_email, role = 'editor' } = req.body;
    
    if (!user_email) {
      return res.status(400).json({ 
        success: false, 
        error: 'User email is required' 
      });
    }
    
    // 查找用户
    const userResult = await query(
      'SELECT id, nickname, email FROM users WHERE email = $1',
      [user_email]
    );
    
    if (userResult.rows.length === 0) {
      return res.status(404).json({ 
        success: false, 
        error: 'User not found' 
      });
    }
    
    const collaborator = userResult.rows[0];
    
    // 检查是否已经是协作者
    const existingResult = await query(
      'SELECT id FROM project_collaborators WHERE project_id = $1 AND user_id = $2',
      [projectId, collaborator.id]
    );
    
    if (existingResult.rows.length > 0) {
      return res.status(409).json({ 
        success: false, 
        error: 'User is already a collaborator' 
      });
    }
    
    // 添加协作者
    await query(
      `INSERT INTO project_collaborators (project_id, user_id, role, created_at)
       VALUES ($1, $2, $3, NOW())`,
      [projectId, collaborator.id, role]
    );
    
    res.status(201).json({
      success: true,
      message: 'Collaborator added successfully',
      collaborator: {
        user_id: collaborator.id,
        nickname: collaborator.nickname,
        email: collaborator.email,
        role
      }
    });
  } catch (error) {
    console.error('Add collaborator error:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to add collaborator' 
    });
  }
});

/**
 * 移除协作者
 * DELETE /api/projects/:projectId/collaborators/:userId
 */
router.delete('/:projectId/collaborators/:userId', authenticateToken, checkProjectAccess, requireProjectOwner, async (req, res) => {
  try {
    const { projectId, userId } = req.params;
    
    const result = await query(
      'DELETE FROM project_collaborators WHERE project_id = $1 AND user_id = $2 RETURNING user_id',
      [projectId, userId]
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({ 
        success: false, 
        error: 'Collaborator not found' 
      });
    }
    
    res.json({
      success: true,
      message: 'Collaborator removed successfully'
    });
  } catch (error) {
    console.error('Remove collaborator error:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to remove collaborator' 
    });
  }
});

export default router;