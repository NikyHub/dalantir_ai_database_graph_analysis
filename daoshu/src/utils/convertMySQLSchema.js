import { nanoid } from "nanoid";

/**
 * 将 MySQL 数据库 schema 转换为道术AI格式
 * @param {Object} schema - MySQL schema 对象，格式: { tableName: [columns] }
 * @returns {Object} - 道术AI格式的数据 { tables, relationships }
 */
export function convertMySQLSchema(schema) {
  const tables = [];
  const relationships = [];
  const foreignKeys = [];

  // 第一遍：创建所有表
  Object.entries(schema).forEach(([tableName, columns]) => {
    const fields = [];

    columns.forEach((col) => {
      // 兼容多种数据库格式
      // MySQL DESCRIBE: { Field, Type, Null, Key, Default, Extra }
      // PostgreSQL: { column_name, data_type, is_nullable, column_default }
      // Oracle: { column_name, data_type, nullable, data_default }
      // SQL Server: { COLUMN_NAME, DATA_TYPE, IS_NULLABLE, COLUMN_DEFAULT }
      
      const fieldName = col.Field || col.column_name || col.COLUMN_NAME;
      const fieldType = col.Type || col.data_type || col.DATA_TYPE;
      const isNullable = col.Null || col.is_nullable || col.IS_NULLABLE;
      const fieldDefault = col.Default || col.column_default || col.COLUMN_DEFAULT || col.data_default;
      const fieldExtra = col.Extra || '';
      const fieldKey = col.Key || '';

      const field = {
        id: nanoid(),
        name: fieldName,
        type: parseType(fieldType || 'VARCHAR'),
        primary: fieldKey === 'PRI',
        unique: fieldKey === 'UNI',
        notNull: isNullable === 'NO' || isNullable === false,
        default: fieldDefault,
        increment: (fieldExtra || '').includes('auto_increment'),
        comment: '',
      };

      fields.push(field);

      // 收集外键信息（如果列名符合外键命名约定）
      if (fieldKey === 'MUL' || isForeignKeyName(fieldName)) {
        foreignKeys.push({
          table: tableName,
          field: fieldName,
          column: col,
        });
      }
    });

    tables.push({
      id: nanoid(),
      name: tableName,
      x: 100 + (tables.length % 5) * 300,
      y: 100 + Math.floor(tables.length / 5) * 250,
      fields,
      comment: '',
      color: '#175e7a',
      indices: [],
      locked: false,
      hidden: false,
    });
  });

  // 第二遍：尝试推断外键关系
  foreignKeys.forEach((fk) => {
    const referencedTableName = inferReferencedTable(fk.field);
    const sourceTable = tables.find(t => t.name === fk.table);
    const targetTable = tables.find(t => t.name === referencedTableName);

    if (sourceTable && targetTable) {
      const sourceField = sourceTable.fields.find(f => f.name === fk.field);
      const targetField = targetTable.fields.find(f => f.primary);

      if (sourceField && targetField) {
        relationships.push({
          id: nanoid(),
          name: `fk_${fk.table}_${fk.field}`,
          startTableId: sourceTable.id,
          endTableId: targetTable.id,
          startFieldId: sourceField.id,
          endFieldId: targetField.id,
          cardinality: 'many_to_one',
          updateConstraint: 'No action',
          deleteConstraint: 'No action',
        });
      }
    }
  });

  return { tables, relationships };
}

/**
 * 解析 MySQL 类型为道术AI类型
 */
function parseType(mysqlType) {
  if (!mysqlType) return 'VARCHAR';
  
  const type = String(mysqlType).toLowerCase();

  // 提取基本类型（去除长度和参数）
  const baseType = type.split('(')[0].trim();

  // 类型映射（支持多种数据库的类型名称）
  const typeMap = {
    'int': 'INT',
    'integer': 'INT',
    'int4': 'INT',
    'int8': 'BIGINT',
    'tinyint': 'TINYINT',
    'smallint': 'SMALLINT',
    'mediumint': 'MEDIUMINT',
    'bigint': 'BIGINT',
    'float': 'FLOAT',
    'float4': 'FLOAT',
    'float8': 'DOUBLE',
    'double': 'DOUBLE',
    'decimal': 'DECIMAL',
    'numeric': 'DECIMAL',
    'number': 'DECIMAL',
    'char': 'CHAR',
    'character': 'CHAR',
    'varchar': 'VARCHAR',
    'varchar2': 'VARCHAR',
    'character varying': 'VARCHAR',
    'text': 'TEXT',
    'tinytext': 'TINYTEXT',
    'mediumtext': 'MEDIUMTEXT',
    'longtext': 'LONGTEXT',
    'date': 'DATE',
    'datetime': 'DATETIME',
    'timestamp': 'TIMESTAMP',
    'time': 'TIME',
    'year': 'YEAR',
    'blob': 'BLOB',
    'tinyblob': 'TINYBLOB',
    'mediumblob': 'MEDIUMBLOB',
    'longblob': 'LONGBLOB',
    'binary': 'BINARY',
    'varbinary': 'VARBINARY',
    'bytea': 'BLOB',
    'enum': 'ENUM',
    'set': 'SET',
    'json': 'JSON',
    'jsonb': 'JSON',
    'boolean': 'BOOLEAN',
    'bool': 'BOOLEAN',
  };

  return typeMap[baseType] || type.toUpperCase();
}

/**
 * 判断字段名是否可能是外键
 */
function isForeignKeyName(fieldName) {
  const lowerName = fieldName.toLowerCase();
  return lowerName.endsWith('_id') ||
         lowerName.endsWith('id') && lowerName.length > 2;
}

/**
 * 从外键字段名推断引用的表名
 * 例如: user_id -> user, userId -> user, customer_id -> customer
 */
function inferReferencedTable(fieldName) {
  let tableName = fieldName;

  // 移除 _id 后缀
  if (tableName.endsWith('_id')) {
    tableName = tableName.slice(0, -3);
  } else if (tableName.endsWith('Id')) {
    tableName = tableName.slice(0, -2);
  } else if (tableName.endsWith('id') && tableName.length > 2) {
    tableName = tableName.slice(0, -2);
  }

  // 转换驼峰命名为下划线命名
  tableName = tableName.replace(/([A-Z])/g, '_$1').toLowerCase();

  // 移除开头的下划线
  if (tableName.startsWith('_')) {
    tableName = tableName.slice(1);
  }

  return tableName;
}
