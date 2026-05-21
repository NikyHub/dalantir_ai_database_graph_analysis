/**
 * 测试Neo4j连接 - 验证修复
 */

import { getNeo4jGraphService } from './services/neo4jGraphService.js';
import dotenv from 'dotenv';

dotenv.config();

console.log('🧪 测试Neo4j连接配置');
console.log('==================');
console.log('环境变量:');
console.log(`  NEO4J_URI: ${process.env.NEO4J_URI || '未设置'}`);
console.log(`  NEO4J_USER: ${process.env.NEO4J_USER || '未设置'}`);
console.log(`  NEO4J_PASSWORD: ${process.env.NEO4J_PASSWORD ? '已设置 (****)' : '未设置'}`);
console.log('');

async function test() {
  try {
    console.log('📝 创建Neo4j服务实例（使用空配置，应该使用环境变量）...');
    const service = getNeo4jGraphService({});
    
    console.log('配置信息:');
    console.log(`  URI: ${service.config.uri}`);
    console.log(`  User: ${service.config.user}`);
    console.log(`  Password: ${service.config.password ? '****' : '未设置'}`);
    console.log('');
    
    console.log('🔄 尝试连接...');
    await service.connectWithRetry(3, 5000);
    
    console.log('✅ 连接成功！');
    
    // 关闭连接
    await service.disconnect();
    console.log('🔌 连接已关闭');
    
    process.exit(0);
  } catch (error) {
    console.error('❌ 测试失败:', error.message);
    process.exit(1);
  }
}

test();
