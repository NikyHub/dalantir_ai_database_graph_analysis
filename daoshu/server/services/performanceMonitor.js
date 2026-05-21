/**
 * 性能监控工具
 * 实时监控内存、CPU使用情况
 */

import os from 'os';

class PerformanceMonitor {
  constructor() {
    this.startTime = Date.now();
    this.samples = [];
    this.maxSamples = 100;
  }

  /**
   * 获取当前性能指标
   */
  getCurrentMetrics() {
    const memUsage = process.memoryUsage();
    const cpuUsage = process.cpuUsage();
    
    return {
      timestamp: new Date().toISOString(),
      memory: {
        heapUsed: (memUsage.heapUsed / 1024 / 1024).toFixed(2) + ' MB',
        heapTotal: (memUsage.heapTotal / 1024 / 1024).toFixed(2) + ' MB',
        external: (memUsage.external / 1024 / 1024).toFixed(2) + ' MB',
        rss: (memUsage.rss / 1024 / 1024).toFixed(2) + ' MB',
        heapUsedPercent: ((memUsage.heapUsed / memUsage.heapTotal) * 100).toFixed(2) + '%'
      },
      cpu: {
        user: (cpuUsage.user / 1000).toFixed(2) + ' ms',
        system: (cpuUsage.system / 1000).toFixed(2) + ' ms'
      },
      system: {
        totalMemory: (os.totalmem() / 1024 / 1024 / 1024).toFixed(2) + ' GB',
        freeMemory: (os.freemem() / 1024 / 1024 / 1024).toFixed(2) + ' GB',
        cpuCount: os.cpus().length,
        loadAverage: os.loadavg(),
        uptime: (os.uptime() / 3600).toFixed(2) + ' hours'
      },
      process: {
        uptime: ((Date.now() - this.startTime) / 1000 / 60).toFixed(2) + ' minutes',
        pid: process.pid
      }
    };
  }

  /**
   * 记录性能样本
   */
  recordSample() {
    const metrics = this.getCurrentMetrics();
    this.samples.push(metrics);
    
    // 保持最近100个样本
    if (this.samples.length > this.maxSamples) {
      this.samples.shift();
    }
    
    return metrics;
  }

  /**
   * 获取性能统计
   */
  getStatistics() {
    if (this.samples.length === 0) {
      return null;
    }

    const heapUsedValues = this.samples.map(s => 
      parseFloat(s.memory.heapUsed)
    );

    return {
      sampleCount: this.samples.length,
      memory: {
        heapUsed: {
          current: heapUsedValues[heapUsedValues.length - 1].toFixed(2) + ' MB',
          average: (heapUsedValues.reduce((a, b) => a + b) / heapUsedValues.length).toFixed(2) + ' MB',
          min: Math.min(...heapUsedValues).toFixed(2) + ' MB',
          max: Math.max(...heapUsedValues).toFixed(2) + ' MB'
        }
      },
      warnings: this.getWarnings()
    };
  }

  /**
   * 获取性能警告
   */
  getWarnings() {
    const warnings = [];
    const current = this.getCurrentMetrics();
    
    // 内存警告
    const heapUsedPercent = parseFloat(current.memory.heapUsedPercent);
    if (heapUsedPercent > 90) {
      warnings.push({
        type: 'memory',
        level: 'critical',
        message: `堆内存使用率过高: ${heapUsedPercent}%`
      });
    } else if (heapUsedPercent > 75) {
      warnings.push({
        type: 'memory',
        level: 'warning',
        message: `堆内存使用率较高: ${heapUsedPercent}%`
      });
    }

    // CPU警告
    const loadAvg = current.system.loadAverage[0];
    const cpuCount = current.system.cpuCount;
    if (loadAvg > cpuCount * 0.8) {
      warnings.push({
        type: 'cpu',
        level: 'warning',
        message: `CPU负载较高: ${loadAvg.toFixed(2)} (${cpuCount} cores)`
      });
    }

    return warnings;
  }

  /**
   * 打印性能报告
   */
  printReport() {
    const metrics = this.getCurrentMetrics();
    const stats = this.getStatistics();

    console.log('\n========================================');
    console.log('📊 性能监控报告');
    console.log('========================================');
    console.log(`⏰ 时间: ${metrics.timestamp}`);
    console.log(`\n💾 内存使用:`);
    console.log(`  - 堆内存: ${metrics.memory.heapUsed} / ${metrics.memory.heapTotal} (${metrics.memory.heapUsedPercent})`);
    console.log(`  - RSS: ${metrics.memory.rss}`);
    console.log(`  - 外部: ${metrics.memory.external}`);
    
    console.log(`\n🖥️  系统信息:`);
    console.log(`  - 总内存: ${metrics.system.totalMemory}`);
    console.log(`  - 可用内存: ${metrics.system.freeMemory}`);
    console.log(`  - CPU核心: ${metrics.system.cpuCount}`);
    console.log(`  - 负载: ${metrics.system.loadAverage.map(l => l.toFixed(2)).join(', ')}`);

    if (stats) {
      console.log(`\n📈 统计信息 (${stats.sampleCount} 个样本):`);
      console.log(`  - 平均堆内存: ${stats.memory.heapUsed.average}`);
      console.log(`  - 最小堆内存: ${stats.memory.heapUsed.min}`);
      console.log(`  - 最大堆内存: ${stats.memory.heapUsed.max}`);

      if (stats.warnings.length > 0) {
        console.log(`\n⚠️  警告:`);
        stats.warnings.forEach(w => {
          console.log(`  - [${w.level.toUpperCase()}] ${w.message}`);
        });
      }
    }

    console.log('========================================\n');
  }

  /**
   * 启动定期监控
   */
  startMonitoring(intervalSeconds = 30) {
    console.log(`🚀 启动性能监控 (每${intervalSeconds}秒)`);
    
    setInterval(() => {
      this.recordSample();
      this.printReport();
      
      // 如果内存使用过高，触发垃圾回收
      const metrics = this.getCurrentMetrics();
      const heapUsedPercent = parseFloat(metrics.memory.heapUsedPercent);
      
      if (heapUsedPercent > 80 && global.gc) {
        console.log('🗑️  触发垃圾回收...');
        global.gc();
      }
    }, intervalSeconds * 1000);
  }
}

export default new PerformanceMonitor();
