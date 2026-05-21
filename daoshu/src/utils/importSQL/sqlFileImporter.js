import { nanoid } from "nanoid";

/**
 * 从SQL文件内容解析表结构
 * 支持 CREATE TABLE 语句解析
 */
export function parseSQLFile(sqlContent) {
  const tables = [];
  const relationships = [];
  
  // 移除注释
  let cleanSQL = sqlContent
    .replace(/--.*$/gm, '')  // 单行注释
    .replace(/\/\*[\s\S]*?\*\//g, '');  // 多行注释
  
  // 提取所有 CREATE TABLE 语句
  const createTableRegex = /CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?`?(\w+)`?\s*\(([\s\S]*?)\)\s*ENGINE/gi;
  let match;
  
  while ((match = createTableRegex.exec(cleanSQL)) !== null) {
    const tableName = match[1];
    const tableBody = match[2];
    
    const table = parseTableDefinition(tableName, tableBody);
    if (table) {
      tables.push(table);
    }
  }
  
  // 提取外键关系
  tables.forEach((table, tableIndex) => {
    const tableSQL = cleanSQL.substring(
      cleanSQL.indexOf(`CREATE TABLE`) + cleanSQL.substring(cleanSQL.indexOf(`CREATE TABLE`)).indexOf(table.name)
    );
    
    const fkRegex = /CONSTRAINT\s+`?(\w+)`?\s+FOREIGN\s+KEY\s+\(`?(\w+)`?\)\s+REFERENCES\s+`?(\w+)`?\s+\(`?(\w+)`?\)/gi;
    let fkMatch;
    
    while ((fkMatch = fkRegex.exec(tableSQL)) !== null) {
      const [, constraintName, sourceField, targetTableName, targetField] = fkMatch;
      
      const sourceTable = tables.find(t => t.name === table.name);
      const targetTable = tables.find(t => t.name === targetTableName);
      
      if (sourceTable && targetTable) {
        const sourceFieldObj = sourceTable.fields.find(f => f.name === sourceField);
        const targetFieldObj = targetTable.fields.find(f => f.name === targetField);
        
        if (sourceFieldObj && targetFieldObj) {
          relationships.push({
            id: nanoid(),
            name: constraintName,
            startTableId: sourceTable.id,
            endTableId: targetTable.id,
            startFieldId: sourceFieldObj.id,
            endFieldId: targetFieldObj.id,
            cardinality: 'many_to_one',
            updateConstraint: 'No action',
            deleteConstraint: 'No action',
          });
        }
      }
    }
  });
  
  return { tables, relationships };
}

function parseTableDefinition(tableName, tableBody) {
  const fields = [];
  const lines = tableBody.split(',').map(l => l.trim());
  
  let currentField = '';
  for (let line of lines) {
    // 跳过约束定义
    if (line.match(/^\s*(PRIMARY\s+KEY|UNIQUE\s+KEY|KEY|CONSTRAINT|FOREIGN\s+KEY)/i)) {
      continue;
    }
    
    currentField += line;
    
    // 解析字段定义
    const fieldMatch = currentField.match(/`?(\w+)`?\s+(\w+(?:\([^)]+\))?)/i);
    if (fieldMatch) {
      const [, fieldName, fieldType] = fieldMatch;
      
      const field = {
        id: nanoid(),
        name: fieldName,
        type: parseFieldType(fieldType),
        primary: currentField.toUpperCase().includes('PRIMARY KEY') || 
                 currentField.toUpperCase().includes('AUTO_INCREMENT'),
        unique: currentField.toUpperCase().includes('UNIQUE'),
        notNull: currentField.toUpperCase().includes('NOT NULL'),
        default: extractDefault(currentField),
        increment: currentField.toUpperCase().includes('AUTO_INCREMENT'),
        comment: extractComment(currentField),
      };
      
      fields.push(field);
      currentField = '';
    }
  }
  
  if (fields.length === 0) return null;
  
  return {
    id: nanoid(),
    name: tableName,
    x: 100 + (Math.random() * 500),
    y: 100 + (Math.random() * 500),
    fields,
    comment: '',
    color: '#175e7a',
    indices: [],
    locked: false,
    hidden: false,
  };
}

function parseFieldType(typeStr) {
  const baseType = typeStr.split('(')[0].toUpperCase();
  
  const typeMap = {
    'INT': 'INT',
    'INTEGER': 'INT',
    'TINYINT': 'TINYINT',
    'SMALLINT': 'SMALLINT',
    'MEDIUMINT': 'MEDIUMINT',
    'BIGINT': 'BIGINT',
    'FLOAT': 'FLOAT',
    'DOUBLE': 'DOUBLE',
    'DECIMAL': 'DECIMAL',
    'CHAR': 'CHAR',
    'VARCHAR': 'VARCHAR',
    'TEXT': 'TEXT',
    'DATETIME': 'DATETIME',
    'TIMESTAMP': 'TIMESTAMP',
    'DATE': 'DATE',
    'TIME': 'TIME',
  };
  
  return typeMap[baseType] || typeStr;
}

function extractDefault(fieldDef) {
  const defaultMatch = fieldDef.match(/DEFAULT\s+([^,\s]+)/i);
  return defaultMatch ? defaultMatch[1].replace(/['"]/g, '') : '';
}

function extractComment(fieldDef) {
  const commentMatch = fieldDef.match(/COMMENT\s+'([^']+)'/i);
  return commentMatch ? commentMatch[1] : '';
}