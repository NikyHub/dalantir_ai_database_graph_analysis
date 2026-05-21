/**
 * 多数据库连接服务
 * 支持MySQL, PostgreSQL, Oracle, SQL Server, MariaDB, SQLite
 */

import mysql from 'mysql2/promise';
import pg from 'pg';

const { Pool: PgPool } = pg;

class DatabaseConnector {
  /**
   * 创建数据库连接
   * @param {string} type - 数据库类型
   * @param {object} config - 连接配置
   * @returns {Promise<object>} 连接对象
   */
  async createConnection(type, config) {
    switch (type) {
      case 'mysql':
      case 'mariadb':
        return await this.connectMySQL(config);
      
      case 'postgresql':
        return await this.connectPostgreSQL(config);
      
      case 'oracle':
        return await this.connectOracle(config);
      
      case 'sqlserver':
        return await this.connectSQLServer(config);
      
      case 'sqlite':
        return await this.connectSQLite(config);
      
      default:
        throw new Error(`不支持的数据库类型: ${type}`);
    }
  }

  /**
   * 连接MySQL/MariaDB
   */
  async connectMySQL(config) {
    const connection = await mysql.createConnection({
      host: config.host,
      port: config.port || 3306,
      user: config.user,
      password: config.password,
      database: config.database
    });

    return {
      connection,
      type: 'mysql',
      async getTables() {
        const [tables] = await connection.execute('SHOW TABLES');
        return tables.map(t => Object.values(t)[0]);
      },
      async getSchema(tableName) {
        const [columns] = await connection.execute(`DESCRIBE ${tableName}`);
        return columns;
      },
      async close() {
        await connection.end();
      }
    };
  }

  /**
   * 连接PostgreSQL
   */
  async connectPostgreSQL(config) {
    const pool = new PgPool({
      host: config.host,
      port: config.port || 5432,
      user: config.user,
      password: config.password,
      database: config.database
    });

    // 测试连接
    const client = await pool.connect();
    client.release();

    return {
      connection: pool,
      type: 'postgresql',
      async getTables() {
        const result = await pool.query(`
          SELECT table_name 
          FROM information_schema.tables 
          WHERE table_schema = 'public' 
          AND table_type = 'BASE TABLE'
        `);
        return result.rows.map(r => r.table_name);
      },
      async getSchema(tableName) {
        const result = await pool.query(`
          SELECT 
            column_name,
            data_type,
            is_nullable,
            column_default
          FROM information_schema.columns
          WHERE table_name = $1
          ORDER BY ordinal_position
        `, [tableName]);
        return result.rows;
      },
      async close() {
        await pool.end();
      }
    };
  }

  /**
   * 连接Oracle
   * 注意：需要安装 oracledb 包
   */
  async connectOracle(config) {
    try {
      const oracledb = await import('oracledb');
      
      const connection = await oracledb.default.getConnection({
        user: config.user,
        password: config.password,
        connectString: `${config.host}:${config.port || 1521}/${config.database}`
      });

      return {
        connection,
        type: 'oracle',
        async getTables() {
          const result = await connection.execute(
            `SELECT table_name FROM user_tables ORDER BY table_name`
          );
          return result.rows.map(r => r[0]);
        },
        async getSchema(tableName) {
          const result = await connection.execute(
            `SELECT column_name, data_type, nullable, data_default
             FROM user_tab_columns
             WHERE table_name = :tableName
             ORDER BY column_id`,
            [tableName.toUpperCase()]
          );
          return result.rows;
        },
        async close() {
          await connection.close();
        }
      };
    } catch (error) {
      throw new Error('Oracle数据库驱动未安装，请运行: npm install oracledb');
    }
  }

  /**
   * 连接SQL Server
   * 注意：需要安装 mssql 包
   */
  async connectSQLServer(config) {
    try {
      const sql = await import('mssql');
      
      const pool = await sql.default.connect({
        server: config.host,
        port: config.port || 1433,
        user: config.user,
        password: config.password,
        database: config.database,
        options: {
          encrypt: false,
          trustServerCertificate: true
        }
      });

      return {
        connection: pool,
        type: 'sqlserver',
        async getTables() {
          const result = await pool.request().query(`
            SELECT TABLE_NAME 
            FROM INFORMATION_SCHEMA.TABLES 
            WHERE TABLE_TYPE = 'BASE TABLE'
            ORDER BY TABLE_NAME
          `);
          return result.recordset.map(r => r.TABLE_NAME);
        },
        async getSchema(tableName) {
          const result = await pool.request().query(`
            SELECT 
              COLUMN_NAME,
              DATA_TYPE,
              IS_NULLABLE,
              COLUMN_DEFAULT
            FROM INFORMATION_SCHEMA.COLUMNS
            WHERE TABLE_NAME = '${tableName}'
            ORDER BY ORDINAL_POSITION
          `);
          return result.recordset;
        },
        async close() {
          await pool.close();
        }
      };
    } catch (error) {
      throw new Error('SQL Server数据库驱动未安装，请运行: npm install mssql');
    }
  }

  /**
   * 连接SQLite
   * 注意：需要安装 better-sqlite3 包
   */
  async connectSQLite(config) {
    try {
      const Database = (await import('better-sqlite3')).default;
      const db = new Database(config.database);

      return {
        connection: db,
        type: 'sqlite',
        async getTables() {
          const tables = db.prepare(`
            SELECT name FROM sqlite_master 
            WHERE type='table' 
            AND name NOT LIKE 'sqlite_%'
            ORDER BY name
          `).all();
          return tables.map(t => t.name);
        },
        async getSchema(tableName) {
          const columns = db.prepare(`PRAGMA table_info(${tableName})`).all();
          return columns;
        },
        async close() {
          db.close();
        }
      };
    } catch (error) {
      throw new Error('SQLite数据库驱动未安装，请运行: npm install better-sqlite3');
    }
  }
}

export default new DatabaseConnector();
