/**
 * 自动修复控制台错误脚本
 * 
 * 修复内容：
 * 1. datatypes.js 中的 null 检查
 * 2. dataManager.js 中的警告级别
 * 3. 搜索并报告需要手动修复的问题
 */

const fs = require('fs');
const path = require('path');

console.log('🔧 开始修复控制台错误...\n');

// 修复 1: datatypes.js 中的 null 检查
function fixDatatypes() {
  const filePath = path.join(__dirname, 'src/data/datatypes.js');
  let content = fs.readFileSync(filePath, 'utf8');
  
  // 替换所有不安全的 toUpperCase 调用
  const pattern = /checkDefault:\s*\(field\)\s*=>\s*\{[\s\S]*?if\s*\(\s*field\.default\.toUpperCase\(\)/g;
  
  const replacement = `checkDefault: (field) => {
      if (!field.default || typeof field.default !== 'string') {
        return false;
      }
      if (field.default.toUpperCase()`;
  
  // 计数替换次数
  const matches = content.match(pattern);
  if (matches) {
    content = content.replace(
      /(\s+checkDefault:\s*\(field\)\s*=>\s*\{)\s*(if\s*\(\s*field\.default\.toUpperCase\(\))/g,
      '$1\n      if (!field.default || typeof field.default !== \'string\') {\n        return false;\n      }\n      $2'
    );
    
    fs.writeFileSync(filePath, content, 'utf8');
    console.log(`✅ 修复 datatypes.js: 添加了 ${matches.length} 处 null 检查`);
  } else {
    console.log('⚠️  datatypes.js: 未找到需要修复的模式');
  }
}

// 修复 2: dataManager.js 中的警告级别
function fixDataManager() {
  const filePath = path.join(__dirname, 'src/utils/dataManager.js');
  let content = fs.readFileSync(filePath, 'utf8');
  
  // 将 console.warn 改为 console.debug
  const before = content;
  content = content.replace(
    /console\.warn\(`跳过无效的统计数据: \$\{tableName\}`\);/g,
    'console.debug(`跳过无效的统计数据: ${tableName}`);'
  );
  
  if (content !== before) {
    fs.writeFileSync(filePath, content, 'utf8');
    console.log('✅ 修复 dataManager.js: 将警告级别改为 debug');
  } else {
    console.log('⚠️  dataManager.js: 未找到需要修复的代码');
  }
}

// 搜索需要手动修复的问题
function findManualFixes() {
  console.log('\n📋 需要手动修复的问题：\n');
  
  // 搜索 ReactDOM.render
  const aiAnalystPath = path.join(__dirname, 'src/components/AIAnalyst/AIAnalystPanel.jsx');
  if (fs.existsSync(aiAnalystPath)) {
    const content = fs.readFileSync(aiAnalystPath, 'utf8');
    if (content.includes('ReactDOM.render')) {
      console.log('⚠️  AIAnalystPanel.jsx: 需要将 ReactDOM.render 改为 createRoot');
      console.log('   位置: 搜索 "ReactDOM.render"');
      console.log('   修复: 使用 React 18 的 createRoot API\n');
    }
  }
  
  // 搜索 autofocus
  const searchDir = path.join(__dirname, 'src');
  let autofocusFiles = [];
  
  function searchAutofocus(dir) {
    const files = fs.readdirSync(dir);
    files.forEach(file => {
      const filePath = path.join(dir, file);
      const stat = fs.statSync(filePath);
      
      if (stat.isDirectory()) {
        searchAutofocus(filePath);
      } else if (file.endsWith('.jsx') || file.endsWith('.js')) {
        const content = fs.readFileSync(filePath, 'utf8');
        if (content.includes('autofocus=')) {
          autofocusFiles.push(filePath.replace(__dirname, ''));
        }
      }
    });
  }
  
  searchAutofocus(searchDir);
  
  if (autofocusFiles.length > 0) {
    console.log('⚠️  找到使用 autofocus 的文件（应改为 autoFocus）:');
    autofocusFiles.forEach(file => console.log(`   - ${file}`));
    console.log('');
  }
}

// 执行修复
try {
  fixDatatypes();
  fixDataManager();
  findManualFixes();
  
  console.log('\n✨ 自动修复完成！');
  console.log('💡 提示: 请重启开发服务器以应用更改');
  console.log('💡 提示: 某些问题需要手动修复（见上方列表）\n');
} catch (error) {
  console.error('❌ 修复过程中出错:', error.message);
  process.exit(1);
}
