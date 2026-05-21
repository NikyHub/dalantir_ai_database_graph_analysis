/**
 * 批量修复 datatypes.js 中的 null 检查问题
 * 
 * 这个脚本会自动在所有 checkDefault 函数中添加 null 检查
 */

const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, 'src/data/datatypes.js');

console.log('🔧 开始批量修复 datatypes.js...\n');

let content = fs.readFileSync(filePath, 'utf8');
const originalContent = content;

// 模式1: 修复使用 strHasQuotes 的 checkDefault
const pattern1 = /checkDefault:\s*\(field\)\s*=>\s*\{\s*\n\s*if\s*\(strHasQuotes\(field\.default\)\)/g;
const replacement1 = `checkDefault: (field) => {
      if (field.default === "") return true;
      if (!field.default || typeof field.default !== 'string') {
        return false;
      }
      if (strHasQuotes(field.default))`;

content = content.replace(pattern1, replacement1);

// 模式2: 修复使用 binaryRegex 的 checkDefault
const pattern2 = /checkDefault:\s*\(field\)\s*=>\s*\{\s*\n\s*return\s*\(\s*\n\s*field\.default\.length/g;
const replacement2 = `checkDefault: (field) => {
      if (field.default === "") return true;
      if (!field.default || typeof field.default !== 'string') {
        return false;
      }
      return (
        field.default.length`;

content = content.replace(pattern2, replacement2);

// 保存文件
if (content !== originalContent) {
  fs.writeFileSync(filePath, content, 'utf8');
  console.log('✅ 成功修复 datatypes.js');
  console.log('📊 修复统计:');
  
  // 统计修复次数
  const matches1 = originalContent.match(pattern1);
  const matches2 = originalContent.match(pattern2);
  
  console.log(`   - strHasQuotes 模式: ${matches1 ? matches1.length : 0} 处`);
  console.log(`   - binaryRegex 模式: ${matches2 ? matches2.length : 0} 处`);
  console.log(`   - 总计: ${(matches1 ? matches1.length : 0) + (matches2 ? matches2.length : 0)} 处\n`);
} else {
  console.log('⚠️  未找到需要修复的模式\n');
}

console.log('✨ 修复完成！');
console.log('💡 提示: 请重启开发服务器以应用更改\n');
