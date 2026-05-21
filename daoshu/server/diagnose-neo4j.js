/**
 * Neo4j 诊断工具
 * 用于检查Neo4j连接状态和配置
 */

import neo4j from 'neo4j-driver';
import dotenv from 'dotenv';

dotenv.config();

const config = {
  uri: process.env.NEO4J_URI || 'bolt://localhost:7687',
  user: process.env.NEO4J_USER || 'neo4j',
  password: process.env.NEO4J_PASSWORD || 'li8245172'
};

console.log('🔍 Neo4j 诊断工具');
console.log('==================');
console.log('配置信息:');
console.log(`  URI: ${config.uri}`);
console.log(`  User: ${config.user}`);
console.log(`  Password: ${'*'.repeat(config.password.length)}`);
console.log('');

async function diagnose() {
  let driver = null;
  
  try {
    console.log('📡 步骤 1/5: 创建驱动...');
    driver = neo4j.driver(
      config.uri,
      neo4j.auth.basic(config.user, config.password),
      {
        maxConnectionPoolSize: 10,
        connectionAcquisitionTimeout: 60000, // 60秒超时
        maxTransactionRetryTime: 30000
      }
    );
    console.log('✅ 驱动创建成功');
    
    console.log('');
    console.log('📡 步骤 2/5: 验证连接...');
    const startTime = Date.now();
    await driver.verifyConnectivity();
    const connectTime = Date.now() - startTime;
    console.log(`✅ 连接验证成功 (耗时: ${connectTime}ms)`);
    
    console.log('');
    console.log('📡 步骤 3/5: 测试查询...');
    const session = driver.session({ database: 'neo4j' });
    
    try {
      const queryStart = Date.now();
      const result = await session.run('RETURN 1 as test');
      const queryTime = Date.now() - queryStart;
      console.log(`✅ 查询成功 (耗时: ${queryTime}ms)`);
      console.log(`   结果: ${result.records[0].get('test')}`);
    } finally {
      await session.close();
    }
    
    console.log('');
    console.log('📡 步骤 4/5: 获取数据库信息...');
    const infoSession = driver.session({ database: 'neo4j' });
    
    try {
      // 获取节点数量
      const nodeCountResult = await infoSession.run('MATCH (n) RETURN count(n) as count');
      const nodeCount = nodeCountResult.records[0].get('count').toNumber();
      console.log(`   节点数量: ${nodeCount}`);
      
      // 获取关系数量
      const relCountResult = await infoSession.run('MATCH ()-[r]->() RETURN count(r) as count');
      const relCount = relCountResult.records[0].get('count').toNumber();
      console.log(`   关系数量: ${relCount}`);
      
      // 获取标签
      const labelsResult = await infoSession.run('CALL db.labels()');
      const labels = labelsResult.records.map(r => r.get(0));
      console.log(`   标签数量: ${labels.length}`);
      if (labels.length > 0) {
        console.log(`   标签列表: ${labels.slice(0, 10).join(', ')}${labels.length > 10 ? '...' : ''}`);
      }
      
      // 获取关系类型
      const typesResult = await infoSession.run('CALL db.relationshipTypes()');
      const types = typesResult.records.map(r => r.get(0));
      console.log(`   关系类型数量: ${types.length}`);
      if (types.length > 0) {
        console.log(`   关系类型: ${types.slice(0, 10).join(', ')}${types.length > 10 ? '...' : ''}`);
      }
      
    } finally {
      await infoSession.close();
    }
    
    console.log('');
    console.log('📡 步骤 5/5: 性能测试...');
    const perfSession = driver.session({ database: 'neo4j' });
    
    try {
      // 测试写入性能
      const writeStart = Date.now();
      await perfSession.run(
        'CREATE (n:TestNode {id: $id, timestamp: $timestamp}) RETURN n',
        { id: 'test_' + Date.now(), timestamp: new Date().toISOString() }
      );
      const writeTime = Date.now() - writeStart;
      console.log(`   写入测试: ${writeTime}ms`);
      
      // 清理测试节点
      await perfSession.run('MATCH (n:TestNode) WHERE n.id STARTS WITH "test_" DELETE n');
      
      // 测试复杂查询
      const complexStart = Date.now();
      await perfSession.run('MATCH (n) RETURN n LIMIT 10');
      const complexTime = Date.now() - complexStart;
      console.log(`   查询测试: ${complexTime}ms`);
      
    } finally {
      await perfSession.close();
    }
    
    console.log('');
    console.log('✅ 所有诊断测试通过！');
    console.log('');
    console.log('📊 性能评估:');
    if (connectTime < 1000) {
      console.log('   连接速度: 优秀 ✨');
    } else if (connectTime < 3000) {
      console.log('   连接速度: 良好 👍');
    } else {
      console.log('   连接速度: 较慢 ⚠️ (可能需要优化网络或Neo4j配置)');
    }
    
    console.log('');
    console.log('💡 建议:');
    console.log('   1. Neo4j 运行正常，可以正常使用');
    console.log('   2. 如果前端仍然无法连接，请检查:');
    console.log('      - 后端服务是否正常运行');
    console.log('      - 环境变量配置是否正确');
    console.log('      - 防火墙/网络配置');
    console.log('      - Docker网络配置');
    
  } catch (error) {
    console.error('');
    console.error('❌ 诊断失败!');
    console.error('');
    console.error('错误信息:', error.message);
    console.error('');
    
    if (error.code === 'ServiceUnavailable') {
      console.error('💡 可能的原因:');
      console.error('   1. Neo4j 服务未启动');
      console.error('   2. 连接地址错误 (检查 NEO4J_URI)');
      console.error('   3. Neo4j 正在启动中 (请等待1-2分钟后重试)');
      console.error('');
      console.error('🔧 解决方案:');
      console.error('   1. 检查 Docker 容器状态: docker ps | grep neo4j');
      console.error('   2. 查看 Neo4j 日志: docker logs daoshu-neo4j');
      console.error('   3. 重启 Neo4j: docker restart daoshu-neo4j');
    } else if (error.code === 'Neo.ClientError.Security.Unauthorized') {
      console.error('💡 可能的原因:');
      console.error('   1. 用户名或密码错误');
      console.error('   2. Neo4j 认证配置问题');
      console.error('');
      console.error('🔧 解决方案:');
      console.error('   1. 检查 .env 文件中的 NEO4J_USER 和 NEO4J_PASSWORD');
      console.error('   2. 确认 docker-compose 中的 NEO4J_AUTH 配置');
      console.error('   3. 尝试重置 Neo4j 密码');
    } else {
      console.error('💡 其他可能的原因:');
      console.error('   1. 网络连接问题');
      console.error('   2. Neo4j 配置错误');
      console.error('   3. 端口被占用或防火墙阻止');
      console.error('');
      console.error('🔧 通用解决方案:');
      console.error('   1. 检查 Neo4j 是否在运行: docker ps');
      console.error('   2. 检查端口是否开放: netstat -an | findstr 7687');
      console.error('   3. 查看完整错误日志: docker logs daoshu-neo4j');
    }
    
    console.error('');
    console.error('📝 详细错误堆栈:');
    console.error(error.stack);
    
    process.exit(1);
  } finally {
    if (driver) {
      await driver.close();
      console.log('');
      console.log('🔌 连接已关闭');
    }
  }
}

// 运行诊断
diagnose().catch(error => {
  console.error('诊断工具执行失败:', error);
  process.exit(1);
});
