// 验证数据库支持更新的脚本
// 检查所有必要的文件和配置是否正确

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

console.log('🔍 验证数据库支持更新...\n');

// 检查文件是否存在
const filesToCheck = [
  'src/components/EditorHeader/Modal/EnhancedConnectDatabase.jsx',
  'src/components/EditorHeader/Modal/Modal.jsx',
  'src/assets/mysql-icon.png',
  'src/assets/postgres-icon.png',
  'src/assets/mariadb-icon.png',
  'src/assets/oraclesql-icon.png',
  'src/assets/mssql-icon.png',
  'src/assets/sqlite-icon.png',
  'server/services/databaseConnector.js'
];

let allFilesExist = true;

filesToCheck.forEach(file => {
  const fullPath = path.join(__dirname, file);
  if (fs.existsSync(fullPath)) {
    console.log(`✅ ${file}`);
  } else {
    console.log(`❌ ${file} - 文件不存在`);
    allFilesExist = false;
  }
});

console.log('\n📋 检查 Modal.jsx 中的导入...');

const modalPath = path.join(__dirname, 'src/components/EditorHeader/Modal/Modal.jsx');
const modalContent = fs.readFileSync(modalPath, 'utf8');

if (modalContent.includes('import EnhancedConnectDatabase')) {
  console.log('✅ EnhancedConnectDatabase 已正确导入');
} else {
  console.log('❌ EnhancedConnectDatabase 未导入');
  allFilesExist = false;
}

if (modalContent.includes('<EnhancedConnectDatabase')) {
  console.log('✅ EnhancedConnectDatabase 组件已使用');
} else {
  console.log('❌ EnhancedConnectDatabase 组件未使用');
  allFilesExist = false;
}

console.log('\n📋 检查 EnhancedConnectDatabase.jsx 中的导入路径...');

const enhancedPath = path.join(__dirname, 'src/components/EditorHeader/Modal/EnhancedConnectDatabase.jsx');
const enhancedContent = fs.readFileSync(enhancedPath, 'utf8');

if (enhancedContent.includes("from '../../../assets/")) {
  console.log('✅ 图标导入路径正确 (../../../assets/)');
} else if (enhancedContent.includes("from '../../assets/")) {
  console.log('⚠️  图标导入路径可能不正确 (../../assets/)');
} else {
  console.log('❌ 未找到图标导入');
  allFilesExist = false;
}

console.log('\n📋 检查支持的数据库类型...');

const dbTypes = ['mysql', 'postgresql', 'mariadb', 'oracle', 'sqlserver', 'sqlite'];
let allTypesFound = true;

dbTypes.forEach(type => {
  if (enhancedContent.includes(`value: '${type}'`)) {
    console.log(`✅ ${type}`);
  } else {
    console.log(`❌ ${type} - 未找到`);
    allTypesFound = false;
  }
});

console.log('\n' + '='.repeat(50));

if (allFilesExist && allTypesFound) {
  console.log('✅ 所有检查通过！数据库支持已成功更新。');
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
