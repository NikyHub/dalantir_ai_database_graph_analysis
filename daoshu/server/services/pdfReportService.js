/**
 * PDF报告生成服务
 * 将AI洞察内容导出为格式化的PDF报告
 */

import PDFDocument from 'pdfkit';
import fs from 'fs';
import path from 'path';

class PDFReportService {
  constructor() {
    this.colors = {
      primary: '#3B82F6',
      success: '#10B981',
      warning: '#F59E0B',
      danger: '#EF4444',
      dark: '#1F2937',
      light: '#F3F4F6'
    };
  }

  /**
   * 生成AI洞察PDF报告
   */
  async generateInsightReport(insights, metadata = {}) {
    return new Promise((resolve, reject) => {
      try {
        const doc = new PDFDocument({
          size: 'A4',
          margins: { top: 50, bottom: 50, left: 50, right: 50 }
        });

        const chunks = [];
        doc.on('data', chunk => chunks.push(chunk));
        doc.on('end', () => resolve(Buffer.concat(chunks)));
        doc.on('error', reject);

        // 生成报告内容
        this.addCover(doc, metadata);
        this.addExecutiveSummary(doc, insights);
        
        if (insights.layer1) {
          this.addDescriptiveAnalysis(doc, insights.layer1);
        }
        
        if (insights.layer2) {
          this.addDiagnosticAnalysis(doc, insights.layer2);
        }
        
        if (insights.layer3) {
          this.addPredictiveAnalysis(doc, insights.layer3);
        }
        
        if (insights.layer4) {
          this.addPrescriptiveAnalysis(doc, insights.layer4);
        }

        this.addFooter(doc);
        
        doc.end();
      } catch (error) {
        reject(error);
      }
    });
  }

  /**
   * 添加封面
   */
  addCover(doc, metadata) {
    doc.fontSize(32)
       .fillColor(this.colors.primary)
       .text('AI数据洞察报告', { align: 'center' });
    
    doc.moveDown(2);
    
    doc.fontSize(16)
       .fillColor(this.colors.dark)
       .text('道术科技 DaoShu AI', { align: 'center' });
    
    doc.moveDown(4);
    
    doc.fontSize(12)
       .fillColor('#666')
       .text(`生成时间: ${metadata.generatedAt || new Date().toLocaleString('zh-CN')}`, { align: 'center' })
       .text(`项目名称: ${metadata.projectName || '未命名项目'}`, { align: 'center' })
       .text(`数据库: ${metadata.database || 'N/A'}`, { align: 'center' });
    
    doc.addPage();
  }

  /**
   * 添加执行摘要
   */
  addExecutiveSummary(doc, insights) {
    this.addSectionTitle(doc, '执行摘要');
    
    doc.fontSize(11)
       .fillColor(this.colors.dark)
       .text('本报告通过4层迭代分析，深入挖掘数据价值：', { indent: 20 });
    
    doc.moveDown(0.5);
    
    const layers = [
      { name: '描述性分析', desc: '发生了什么？', icon: '📊' },
      { name: '诊断性分析', desc: '为什么发生？', icon: '🔍' },
      { name: '预测性分析', desc: '将会发生什么？', icon: '🔮' },
      { name: '指导性分析', desc: '应该做什么？', icon: '🎯' }
    ];
    
    layers.forEach((layer, i) => {
      doc.fontSize(10)
         .fillColor(this.colors.primary)
         .text(`${layer.icon} 第${i+1}层：${layer.name}`, { indent: 30 })
         .fillColor('#666')
         .text(`   ${layer.desc}`, { indent: 30 });
      doc.moveDown(0.3);
    });
    
    doc.addPage();
  }

  /**
   * 添加描述性分析
   */
  addDescriptiveAnalysis(doc, data) {
    this.addSectionTitle(doc, '第1层：描述性分析（发生了什么？）');
    
    // 当前状态
    if (data.current_state) {
      this.addSubTitle(doc, '业务当前状态');
      doc.fontSize(10)
         .fillColor(this.colors.dark)
         .text(data.current_state, { indent: 20, align: 'justify' });
      doc.moveDown();
    }
    
    // 关键指标
    if (data.key_metrics && data.key_metrics.length > 0) {
      this.addSubTitle(doc, '关键指标');
      data.key_metrics.forEach(metric => {
        doc.fontSize(10)
           .fillColor(this.colors.primary)
           .text(`• ${metric.name}`, { indent: 20 })
           .fillColor(this.colors.dark)
           .text(`  值: ${metric.value}`, { indent: 30 })
           .fillColor('#666')
           .text(`  意义: ${metric.significance}`, { indent: 30 });
        doc.moveDown(0.5);
      });
    }
    
    // 异常现象
    if (data.anomalies && data.anomalies.length > 0) {
      this.addSubTitle(doc, '异常现象');
      data.anomalies.forEach(anomaly => {
        const color = anomaly.severity === 'high' ? this.colors.danger :
                     anomaly.severity === 'medium' ? this.colors.warning :
                     this.colors.success;
        
        doc.fontSize(10)
           .fillColor(color)
           .text(`⚠️ ${anomaly.type}`, { indent: 20 })
           .fillColor(this.colors.dark)
           .text(`  ${anomaly.description}`, { indent: 30 });
        doc.moveDown(0.5);
      });
    }
    
    doc.addPage();
  }

  /**
   * 添加诊断性分析
   */
  addDiagnosticAnalysis(doc, data) {
    this.addSectionTitle(doc, '第2层：诊断性分析（为什么发生？）');
    
    // 根因分析
    if (data.root_causes && data.root_causes.length > 0) {
      this.addSubTitle(doc, '根本原因');
      data.root_causes.forEach((cause, i) => {
        doc.fontSize(10)
           .fillColor(this.colors.primary)
           .text(`${i+1}. ${cause.phenomenon}`, { indent: 20 })
           .fillColor(this.colors.dark)
           .text(`   根因: ${cause.root_cause}`, { indent: 30 })
           .fillColor('#666')
           .text(`   证据: ${cause.evidence}`, { indent: 30 })
           .text(`   置信度: ${cause.confidence}`, { indent: 30 });
        doc.moveDown(0.5);
      });
    }
    
    // 瓶颈识别
    if (data.bottlenecks && data.bottlenecks.length > 0) {
      this.addSubTitle(doc, '系统瓶颈');
      data.bottlenecks.forEach(bottleneck => {
        const color = bottleneck.priority === 'high' ? this.colors.danger :
                     bottleneck.priority === 'medium' ? this.colors.warning :
                     this.colors.success;
        
        doc.fontSize(10)
           .fillColor(color)
           .text(`🔴 ${bottleneck.location}`, { indent: 20 })
           .fillColor(this.colors.dark)
           .text(`   ${bottleneck.description}`, { indent: 30 })
           .fillColor('#666')
           .text(`   影响: ${bottleneck.impact}`, { indent: 30 });
        doc.moveDown(0.5);
      });
    }
    
    doc.addPage();
  }

  /**
   * 添加预测性分析
   */
  addPredictiveAnalysis(doc, data) {
    this.addSectionTitle(doc, '第3层：预测性分析（将会发生什么？）');
    
    // 趋势预测
    if (data.trends && data.trends.length > 0) {
      this.addSubTitle(doc, '趋势预测');
      data.trends.forEach(trend => {
        const arrow = trend.predicted_direction === '上升' ? '📈' :
                     trend.predicted_direction === '下降' ? '📉' : '➡️';
        
        doc.fontSize(10)
           .fillColor(this.colors.primary)
           .text(`${arrow} ${trend.metric}`, { indent: 20 })
           .fillColor(this.colors.dark)
           .text(`   当前值: ${trend.current_value}`, { indent: 30 })
           .text(`   预测方向: ${trend.predicted_direction}`, { indent: 30 })
           .fillColor('#666')
           .text(`   时间范围: ${trend.timeframe}`, { indent: 30 })
           .text(`   依据: ${trend.reasoning}`, { indent: 30 });
        doc.moveDown(0.5);
      });
    }
    
    // 风险预警
    if (data.risks && data.risks.length > 0) {
      this.addSubTitle(doc, '风险预警');
      data.risks.forEach(risk => {
        const color = risk.impact === 'high' ? this.colors.danger :
                     risk.impact === 'medium' ? this.colors.warning :
                     this.colors.success;
        
        doc.fontSize(10)
           .fillColor(color)
           .text(`⚠️ ${risk.risk}`, { indent: 20 })
           .fillColor(this.colors.dark)
           .text(`   概率: ${risk.probability} | 影响: ${risk.impact}`, { indent: 30 })
           .fillColor('#666')
           .text(`   触发条件: ${risk.trigger_conditions}`, { indent: 30 });
        doc.moveDown(0.5);
      });
    }
    
    doc.addPage();
  }

  /**
   * 添加指导性分析
   */
  addPrescriptiveAnalysis(doc, data) {
    this.addSectionTitle(doc, '第4层：指导性分析（应该做什么？）');
    
    // 优先行动
    if (data.immediate_actions && data.immediate_actions.length > 0) {
      this.addSubTitle(doc, '优先行动');
      data.immediate_actions.forEach((action, i) => {
        const color = action.priority === 'critical' ? this.colors.danger :
                     action.priority === 'high' ? this.colors.warning :
                     this.colors.success;
        
        doc.fontSize(10)
           .fillColor(color)
           .text(`${i+1}. ${action.action}`, { indent: 20 })
           .fillColor(this.colors.dark)
           .text(`   原因: ${action.reason}`, { indent: 30 })
           .text(`   预期收益: ${action.expected_benefit}`, { indent: 30 })
           .fillColor('#666')
           .text(`   实施方法: ${action.implementation}`, { indent: 30 })
           .text(`   时间要求: ${action.timeline}`, { indent: 30 });
        doc.moveDown(0.5);
      });
    }
    
    // 优化策略
    if (data.optimization_strategies && data.optimization_strategies.length > 0) {
      this.addSubTitle(doc, '优化策略');
      data.optimization_strategies.forEach((strategy, i) => {
        doc.fontSize(10)
           .fillColor(this.colors.primary)
           .text(`${i+1}. ${strategy.strategy}`, { indent: 20 })
           .fillColor(this.colors.dark)
           .text(`   当前问题: ${strategy.current_problem}`, { indent: 30 })
           .text(`   解决方案: ${strategy.solution}`, { indent: 30 })
           .fillColor('#666')
           .text(`   预期改进: ${strategy.expected_improvement}`, { indent: 30 });
        doc.moveDown(0.5);
      });
    }
  }

  /**
   * 添加页脚
   */
  addFooter(doc) {
    const pages = doc.bufferedPageRange();
    for (let i = 0; i < pages.count; i++) {
      doc.switchToPage(i);
      
      doc.fontSize(8)
         .fillColor('#999')
         .text(
           `第 ${i + 1} 页 / 共 ${pages.count} 页`,
           50,
           doc.page.height - 50,
           { align: 'center' }
         );
      
      doc.text(
        '© 2026 道术科技 DaoShu AI - 保密文档',
        50,
        doc.page.height - 35,
        { align: 'center' }
      );
    }
  }

  /**
   * 添加章节标题
   */
  addSectionTitle(doc, title) {
    doc.fontSize(16)
       .fillColor(this.colors.primary)
       .text(title, { underline: true });
    doc.moveDown();
  }

  /**
   * 添加子标题
   */
  addSubTitle(doc, title) {
    doc.fontSize(12)
       .fillColor(this.colors.dark)
       .text(title, { bold: true });
    doc.moveDown(0.5);
  }
}

export default new PDFReportService();
