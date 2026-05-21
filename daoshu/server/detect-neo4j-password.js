/**
 * Neo4j 智能密码检测工具
 * 尝试多个可能的密码组合
 */

import neo4j from 'neo4j-driver';

const possiblePasswords = [
  'li8245172',
  'daoshu_password_2024',
  'neo4j',
  'password',
  'admin',
  '123456',
  'your-strong-neo4j-password-change-this',
  'daoshu123',
  'daoshu2024'
];

const config = {
  uri: process.env.NEO4J_URI || 'bolt://localhost:7687',
  user: 'neo4j'
};

console.log('🔍 Neo4j 密码检测工具');
console.log('==================');
console.log(`URI: ${config.uri}`);
console.log(`User: ${config.user}`);
console.log('');
console.log(`尝试 ${possiblePasswords.length} 个可能的密码...`);
console.log('');

async function tryPassword(password) {
  const driver = neo4j.driver(
    config.uri,
    neo4j.auth.basic(config.user, password),
    {
      maxConnectionPoolSize: 1,
      connectionAcquisitionTimeout: 5000
    }
  );

  try {
    await driver.verifyConnectivity();
    await driver.close();
    return true;
  } catch (error) {
    await driver.close();
    return false;
  }
}

async function detectPassword() {
  for (let i = 0; i < possiblePasswords.length; i++) {
    const password = possiblePasswords[i];
    const maskedPassword = password.length > 4 
      ? password.substring(0, 2) + '*'.repeat(password.length - 4) + password.substring(password.length - 2)
      : '*'.repeat(password.length);
    
    process.stdout.write(`[${i + 1}/${possiblePasswords.length}] 尝试密码: ${maskedPassword}... `);
    
    const success = await tryPassword(password);
    
    if (success) {
      console.log('✅ 成功！');
      console.log('');
      console.log('========================================');
      console.log('🎉 找到正确的密码！');
      console.log('========================================');
      console.log('');
      console.log('连接信息:');
      console.log(`  URI: ${config.uri}`);
      console.log(`  User: ${config.user}`);
      console.log(`  Password: ${password}`);
      console.log('');
      console.log('💡 下一步:');
      console.log('');
      console.log('1. 更新 .env 文件:');
      console.log(`   NEO4J_PASSWORD=${password}`);
      console.log('');
      console.log('2. 更新 daoshu/server/.env 文件:');
      console.log(`   NEO4J_PASSWORD=${password}`);
      console.log('');
      console.log('3. 重启后端服务');
      console.log('');
      console.log('或者，运行修复脚本重置为标准密码:');
      console.log('   fix-neo4j-password.bat');
      console.log('');
      return password;
    } else {
      console.log('❌ 失败');
    }
  }
  
  console.log('');
  console.log('========================================');
  console.log('❌ 未找到正确的密码');
  console.log('========================================');
  console.log('');
  console.log('💡 建议:');
  console.log('');
  console.log('1. 运行修复脚本重置密码:');
  console.log('   fix-neo4j-password.bat');
  console.log('');
  console.log('2. 或者手动重置:');
  console.log('   docker stop daoshu-neo4j');
  console.log('   docker rm daoshu-neo4j');
  console.log('   docker volume rm daoshu_neo4j_data');
  console.log('   cd daoshu');
  console.log('   docker-compose -f docker-compose-neo4j.yml up -d');
  console.log('');
  
  return null;
}

detectPassword().catch(error => {
  console.error('检测失败:', error);
  process.exit(1);
});
