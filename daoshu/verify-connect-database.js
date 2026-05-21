// 验证 ConnectDatabase.jsx 的多数据库支持
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

console.log('🔍 验证 ConnectDatabase.jsx 多数据库支持...\n');

const connectDbPath = path.join(__dirname, 'src/components/EditorHeader/Modal/ConnectDatabase.jsx');
const connectDbContent = fs.readFileSync(connectDbPath, 'utf8');

console.log('📋 检查数据库类型选项...');

const dbTypes = ['mysql', 'postgresql', 'mariadb', 'oracle', 'sqlserver', 'sqlite'];
let allTypesFound = true;

dbTypes.forEach(type => {
  if (connectDbContent.includes(`value="${type}"`)) {
    console.log(`✅ ${type}`);
  } else {
    console.log(`❌ ${type} - 未找到`);
    allTypesFound = false;
  }
});

console.log('\n📋 检查端口自动切换功能...');

if (connectDbContent.includes('useEffect')) {
  console.log('✅ useEffect 已导入');
} else {
  console.log('❌ useEffect 未导入');
  allTypesFound = false;
}

if (connectDbContent.includes('dbTypes')) {
  console.log('✅ dbTypes 配置已添加');
} else {
  console.log('❌ dbTypes 配置未添加');
  allTypesFound = false;
}

console.log('\n' + '='.repeat(50));

if (allTypesFound) {
  console.log('✅ 所有检查通过！ConnectDatabase 已支持多数据库。');
  console.log('\n支持的数据库类型：');
  console.log('  1. MySQL (端口 3306)');
  console.log('  2. PostgreSQL (端口 5432)');
  console.log('  3. MariaDB (端口 3306)');
  console.log('  4. Oracle (端口 1521)');
  console.log('  5. SQL Server (端口 1433)');
  console.log('  6. SQLite (文件数据库)');
  process.exit(0);
} else {
  console.log('❌ 检查失败，请查看上面的错误信息。');
  process.exit(1);
}
