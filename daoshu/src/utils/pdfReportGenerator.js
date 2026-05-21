/**
 * 前端PDF报告生成工具
 * 使用html2canvas + jsPDF生成PDF，完美支持中文和样式
 */

import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';

class PDFReportGenerator {
  /**
   * 生成AI洞察PDF报告
   */
  async generateReport(insights, metadata = {}) {
    try {
      console.log('📄 开始生成PDF报告...');
      console.log('📊 Insights数据:', insights);
      
      // 🔥 检测数据结构 - 支持iterations格式
      let layers = {};
      
      if (insights.iterations && Array.isArray(insights.iterations)) {
        // 从iterations中提取完整的JSON数据
        console.log('📋 使用iterations格式数据');
        insights.iterations.forEach((iteration, index) => {
          const layerNames = ['descriptive', 'diagnostic', 'predictive', 'prescriptive'];
          const layerName = layerNames[index];
          if (layerName && iteration.result) {
            // 🔥 直接使用result对象，不做任何截断
            layers[layerName] = iteration.result;
          }
        });
      } else {
        // 兼容旧格式
        layers = insights.finalInsights?.layers || {
          descriptive: insights.layer1,
          diagnostic: insights.layer2,
          predictive: insights.layer3,
          prescriptive: insights.layer4
        };
      }
      
      console.log('📋 检测到的层数据:', {
        descriptive: !!layers.descriptive,
        diagnostic: !!layers.diagnostic,
        predictive: !!layers.predictive,
        prescriptive: !!layers.prescriptive
      });
      
      console.log('🔍 完整层数据:', layers);

      // 创建HTML容器
      const container = document.createElement('div');
      container.style.position = 'absolute';
      container.style.left = '-9999px';
      container.style.width = '1200px';
      container.style.padding = '60px';
      container.style.backgroundColor = '#0A0A1B';
      container.style.color = '#ffffff';
      container.style.fontFamily = '"Microsoft YaHei", "SimSun", Arial, sans-serif';
      document.body.appendChild(container);

      // 生成HTML内容
      container.innerHTML = this.generateHTML(layers, metadata, insights.domain);

      // 等待渲染
      await new Promise(resolve => setTimeout(resolve, 500));

      // 使用html2canvas转换为图片
      console.log('🖼️ 正在转换为图片...');
      const canvas = await html2canvas(container, {
        scale: 3, // 提高到3倍，提升清晰度
        useCORS: true,
        backgroundColor: '#0A0A1B',
        logging: false,
        letterRendering: true, // 改善文字渲染
        allowTaint: false,
        foreignObjectRendering: false, // 禁用foreignObject，避免文字问题
        ignoreElements: (element) => {
          // 忽略可能导致问题的元素
          return element.tagName === 'SCRIPT' || element.tagName === 'STYLE';
        },
        onclone: (clonedDoc) => {
          // 在克隆的文档中优化样式
          const allElements = clonedDoc.querySelectorAll('*');
          allElements.forEach(el => {
            const style = el.style;
            // 移除不支持的CSS属性
            if (style.color && style.color.includes('oklch')) {
              style.color = '#ffffff';
            }
            if (style.backgroundColor && style.backgroundColor.includes('oklch')) {
              style.backgroundColor = 'transparent';
            }
            // 确保文字可见
            if (el.tagName === 'P' || el.tagName === 'DIV' || el.tagName === 'SPAN') {
              style.webkitFontSmoothing = 'antialiased';
              style.mozOsxFontSmoothing = 'grayscale';
            }
          });
        }
      });

      // 清理容器
      document.body.removeChild(container);

      // 创建PDF
      console.log('📄 正在生成PDF...');
      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4'
      });

      const imgWidth = 210; // A4宽度
      const imgHeight = (canvas.height * imgWidth) / canvas.width;
      const pageHeight = 297; // A4高度
      let heightLeft = imgHeight;
      let position = 0;

      // 添加第一页
      pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
      heightLeft -= pageHeight;

      // 如果内容超过一页，添加更多页
      while (heightLeft > 0) {
        position = heightLeft - imgHeight;
        pdf.addPage();
        pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
        heightLeft -= pageHeight;
      }

      // 下载PDF
      const filename = `AI洞察报告_${metadata.projectName || '未命名'}_${new Date().toISOString().slice(0,10)}.pdf`;
      pdf.save(filename);
      
      console.log('✅ PDF生成完成:', filename);
    } catch (error) {
      console.error('❌ PDF生成失败:', error);
      throw error;
    }
  }

  /**
   * 生成HTML内容
   */
  generateHTML(layers, metadata, domain) {
    return `
      <div style="font-family: 'Microsoft YaHei', 'SimSun', Arial, sans-serif;">
        ${this.generateCover(metadata, domain)}
        ${this.generateExecutiveSummary()}
        ${layers.descriptive ? this.generateDescriptiveLayer(layers.descriptive) : ''}
        ${layers.diagnostic ? this.generateDiagnosticLayer(layers.diagnostic) : ''}
        ${layers.predictive ? this.generatePredictiveLayer(layers.predictive) : ''}
        ${layers.prescriptive ? this.generatePrescriptiveLayer(layers.prescriptive) : ''}
      </div>
    `;
  }

  /**
   * 生成封面
   */
  generateCover(metadata, domain) {
    return `
      <div style="text-align: center; padding: 100px 0; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); border-radius: 20px; margin-bottom: 60px;">
        <h1 style="color: #ffffff; font-size: 48px; margin-bottom: 20px; font-weight: bold; text-shadow: 2px 2px 4px rgba(0,0,0,0.3);">
          AI数据洞察报告
        </h1>
        <h2 style="color: #e0e7ff; font-size: 28px; margin-bottom: 60px; font-weight: normal;">
          道术科技 DaoShu AI
        </h2>
        <div style="color: #ffffff; font-size: 18px; line-height: 2.5; background: rgba(255,255,255,0.1); padding: 30px; border-radius: 15px; display: inline-block;">
          <p style="margin: 10px 0;">📅 生成时间: ${metadata.generatedAt || new Date().toLocaleString('zh-CN')}</p>
          <p style="margin: 10px 0;">📊 项目名称: ${metadata.projectName || '未命名项目'}</p>
          <p style="margin: 10px 0;">💾 数据库: ${metadata.database || 'N/A'}</p>
          ${domain ? `<p style="margin: 10px 0;">🏢 业务领域: ${domain}</p>` : ''}
        </div>
      </div>
    `;
  }

  /**
   * 生成执行摘要
   */
  generateExecutiveSummary() {
    return `
      <div style="margin-bottom: 60px; background: rgba(59, 130, 246, 0.1); padding: 40px; border-radius: 15px; border-left: 5px solid #3B82F6;">
        <h2 style="color: #3B82F6; font-size: 32px; margin-bottom: 25px; font-weight: bold;">
          📋 执行摘要
        </h2>
        <p style="color: #e0e7ff; font-size: 18px; line-height: 2; margin-bottom: 30px;">
          本报告通过4层迭代分析，深入挖掘数据价值，为业务决策提供全方位支持：
        </p>
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 20px;">
          <div style="background: rgba(59, 130, 246, 0.15); padding: 25px; border-radius: 12px; border-left: 4px solid #3B82F6;">
            <div style="font-size: 24px; margin-bottom: 10px;">📊</div>
            <div style="color: #60A5FA; font-size: 20px; font-weight: bold; margin-bottom: 8px;">第1层：描述性分析</div>
            <div style="color: #94A3B8; font-size: 16px;">发生了什么？</div>
          </div>
          <div style="background: rgba(245, 158, 11, 0.15); padding: 25px; border-radius: 12px; border-left: 4px solid #F59E0B;">
            <div style="font-size: 24px; margin-bottom: 10px;">🔍</div>
            <div style="color: #FBBF24; font-size: 20px; font-weight: bold; margin-bottom: 8px;">第2层：诊断性分析</div>
            <div style="color: #94A3B8; font-size: 16px;">为什么发生？</div>
          </div>
          <div style="background: rgba(168, 85, 247, 0.15); padding: 25px; border-radius: 12px; border-left: 4px solid #A855F7;">
            <div style="font-size: 24px; margin-bottom: 10px;">🔮</div>
            <div style="color: #C084FC; font-size: 20px; font-weight: bold; margin-bottom: 8px;">第3层：预测性分析</div>
            <div style="color: #94A3B8; font-size: 16px;">将会发生什么？</div>
          </div>
          <div style="background: rgba(16, 185, 129, 0.15); padding: 25px; border-radius: 12px; border-left: 4px solid #10B981;">
            <div style="font-size: 24px; margin-bottom: 10px;">🎯</div>
            <div style="color: #34D399; font-size: 20px; font-weight: bold; margin-bottom: 8px;">第4层：指导性分析</div>
            <div style="color: #94A3B8; font-size: 16px;">应该做什么？</div>
          </div>
        </div>
      </div>
    `;
  }

  /**
   * 生成第1层：描述性分析
   */
  generateDescriptiveLayer(data) {
    // 🔥 如果是Markdown格式，直接渲染
    if (data._raw_markdown || data.details) {
      const content = data._raw_markdown || data.details || data.summary || '';
      return `
        <div style="margin-bottom: 60px; page-break-inside: avoid;">
          <h2 style="color: #3B82F6; font-size: 32px; margin-bottom: 30px; font-weight: bold; border-bottom: 3px solid #3B82F6; padding-bottom: 15px;">
            📊 第1层：描述性分析（发生了什么？）
          </h2>
          <div style="background: rgba(59, 130, 246, 0.1); padding: 30px; border-radius: 12px; border-left: 4px solid #3B82F6;">
            <pre style="color: #e0e7ff; font-size: 16px; line-height: 1.8; white-space: pre-wrap; font-family: 'Microsoft YaHei', 'SimSun', Arial, sans-serif; margin: 0;">${this.escapeHtml(content)}</pre>
          </div>
        </div>
      `;
    }
    
    // 原有的结构化数据渲染
    return `
      <div style="margin-bottom: 60px; page-break-inside: avoid;">
        <h2 style="color: #3B82F6; font-size: 32px; margin-bottom: 30px; font-weight: bold; border-bottom: 3px solid #3B82F6; padding-bottom: 15px;">
          📊 第1层：描述性分析（发生了什么？）
        </h2>
        
        ${data.current_state ? `
          <div style="background: rgba(59, 130, 246, 0.1); padding: 30px; border-radius: 12px; margin-bottom: 25px; border-left: 4px solid #3B82F6;">
            <h3 style="color: #60A5FA; font-size: 22px; margin-bottom: 15px; font-weight: bold;">业务当前状态</h3>
            <p style="color: #e0e7ff; font-size: 17px; line-height: 2;">${data.current_state}</p>
          </div>
        ` : ''}
        
        ${data.key_metrics && data.key_metrics.length > 0 ? `
          <div style="margin-bottom: 25px;">
            <h3 style="color: #60A5FA; font-size: 22px; margin-bottom: 20px; font-weight: bold;">关键指标</h3>
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 20px;">
              ${data.key_metrics.map(metric => `
                <div style="background: rgba(59, 130, 246, 0.08); padding: 20px; border-radius: 10px; border-left: 4px solid #3B82F6;">
                  <div style="color: #60A5FA; font-size: 18px; font-weight: bold; margin-bottom: 10px;">📈 ${metric.name}</div>
                  <div style="color: #ffffff; font-size: 24px; font-weight: bold; margin-bottom: 8px;">${metric.value}</div>
                  <div style="color: #94A3B8; font-size: 15px; line-height: 1.6;">${metric.significance}</div>
                </div>
              `).join('')}
            </div>
          </div>
        ` : ''}
        
        ${data.anomalies && data.anomalies.length > 0 ? `
          <div>
            <h3 style="color: #EF4444; font-size: 22px; margin-bottom: 20px; font-weight: bold;">⚠️ 异常现象</h3>
            ${data.anomalies.map(anomaly => {
              const color = anomaly.severity === 'high' ? '#EF4444' : 
                           anomaly.severity === 'medium' ? '#F59E0B' : '#10B981';
              return `
                <div style="background: rgba(239, 68, 68, 0.1); padding: 20px; border-radius: 10px; margin-bottom: 15px; border-left: 4px solid ${color};">
                  <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px;">
                    <span style="color: ${color}; font-size: 18px; font-weight: bold;">${anomaly.type}</span>
                    <span style="background: ${color}; color: #ffffff; padding: 4px 12px; border-radius: 12px; font-size: 14px;">${anomaly.severity}</span>
                  </div>
                  <div style="color: #94A3B8; font-size: 15px; line-height: 1.6;">${anomaly.description}</div>
                </div>
              `;
            }).join('')}
          </div>
        ` : ''}
      </div>
    `;
  }

  /**
   * 生成第2层：诊断性分析
   */
  generateDiagnosticLayer(data) {
    // 🔥 如果是Markdown格式，直接渲染
    if (data._raw_markdown || data.details) {
      const content = data._raw_markdown || data.details || data.summary || '';
      return `
        <div style="margin-bottom: 60px; page-break-inside: avoid;">
          <h2 style="color: #F59E0B; font-size: 32px; margin-bottom: 30px; font-weight: bold; border-bottom: 3px solid #F59E0B; padding-bottom: 15px;">
            🔍 第2层：诊断性分析（为什么发生？）
          </h2>
          <div style="background: rgba(245, 158, 11, 0.1); padding: 30px; border-radius: 12px; border-left: 4px solid #F59E0B;">
            <pre style="color: #e0e7ff; font-size: 16px; line-height: 1.8; white-space: pre-wrap; font-family: 'Microsoft YaHei', 'SimSun', Arial, sans-serif; margin: 0;">${this.escapeHtml(content)}</pre>
          </div>
        </div>
      `;
    }
    
    // 原有的结构化数据渲染
    return `
      <div style="margin-bottom: 60px; page-break-inside: avoid;">
        <h2 style="color: #F59E0B; font-size: 32px; margin-bottom: 30px; font-weight: bold; border-bottom: 3px solid #F59E0B; padding-bottom: 15px;">
          🔍 第2层：诊断性分析（为什么发生？）
        </h2>
        
        ${data.root_causes && data.root_causes.length > 0 ? `
          <div style="margin-bottom: 25px;">
            <h3 style="color: #FBBF24; font-size: 22px; margin-bottom: 20px; font-weight: bold;">根本原因</h3>
            ${data.root_causes.map((cause, i) => `
              <div style="background: rgba(245, 158, 11, 0.1); padding: 25px; border-radius: 10px; margin-bottom: 20px; border-left: 4px solid #F59E0B;">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 15px;">
                  <span style="color: #FBBF24; font-size: 20px; font-weight: bold;">${i+1}. ${cause.phenomenon}</span>
                  <span style="background: #F59E0B; color: #ffffff; padding: 4px 12px; border-radius: 12px; font-size: 14px;">${cause.confidence}</span>
                </div>
                <div style="margin-bottom: 12px;">
                  <span style="color: #FBBF24; font-weight: bold;">根因：</span>
                  <span style="color: #e0e7ff; font-size: 16px;">${cause.root_cause}</span>
                </div>
                <div>
                  <span style="color: #FBBF24; font-weight: bold;">证据：</span>
                  <span style="color: #94A3B8; font-size: 15px;">${cause.evidence}</span>
                </div>
              </div>
            `).join('')}
          </div>
        ` : ''}
        
        ${data.bottlenecks && data.bottlenecks.length > 0 ? `
          <div>
            <h3 style="color: #FBBF24; font-size: 22px; margin-bottom: 20px; font-weight: bold;">系统瓶颈</h3>
            ${data.bottlenecks.map(bottleneck => {
              const color = bottleneck.priority === 'high' ? '#EF4444' : 
                           bottleneck.priority === 'medium' ? '#F59E0B' : '#10B981';
              return `
                <div style="background: rgba(245, 158, 11, 0.1); padding: 20px; border-radius: 10px; margin-bottom: 15px; border-left: 4px solid ${color};">
                  <div style="color: ${color}; font-size: 18px; font-weight: bold; margin-bottom: 10px;">🔴 ${bottleneck.location}</div>
                  <div style="color: #e0e7ff; font-size: 16px; margin-bottom: 8px;">${bottleneck.description}</div>
                  <div style="color: #94A3B8; font-size: 15px;">影响: ${bottleneck.impact}</div>
                </div>
              `;
            }).join('')}
          </div>
        ` : ''}
      </div>
    `;
  }

  /**
   * 生成第3层：预测性分析
   */
  generatePredictiveLayer(data) {
    // 🔥 如果是Markdown格式，直接渲染
    if (data._raw_markdown || data.details) {
      const content = data._raw_markdown || data.details || data.summary || '';
      return `
        <div style="margin-bottom: 60px; page-break-inside: avoid;">
          <h2 style="color: #A855F7; font-size: 32px; margin-bottom: 30px; font-weight: bold; border-bottom: 3px solid #A855F7; padding-bottom: 15px;">
            🔮 第3层：预测性分析（将会发生什么？）
          </h2>
          <div style="background: rgba(168, 85, 247, 0.1); padding: 30px; border-radius: 12px; border-left: 4px solid #A855F7;">
            <pre style="color: #e0e7ff; font-size: 16px; line-height: 1.8; white-space: pre-wrap; font-family: 'Microsoft YaHei', 'SimSun', Arial, sans-serif; margin: 0;">${this.escapeHtml(content)}</pre>
          </div>
        </div>
      `;
    }
    
    // 原有的结构化数据渲染
    return `
      <div style="margin-bottom: 60px; page-break-inside: avoid;">
        <h2 style="color: #A855F7; font-size: 32px; margin-bottom: 30px; font-weight: bold; border-bottom: 3px solid #A855F7; padding-bottom: 15px;">
          🔮 第3层：预测性分析（将会发生什么？）
        </h2>
        
        ${data.trends && data.trends.length > 0 ? `
          <div style="margin-bottom: 25px;">
            <h3 style="color: #C084FC; font-size: 22px; margin-bottom: 20px; font-weight: bold;">趋势预测</h3>
            ${data.trends.map(trend => {
              const arrow = trend.predicted_direction === '上升' ? '📈' :
                           trend.predicted_direction === '下降' ? '📉' : '➡️';
              return `
                <div style="background: rgba(168, 85, 247, 0.1); padding: 25px; border-radius: 10px; margin-bottom: 20px; border-left: 4px solid #A855F7;">
                  <div style="color: #C084FC; font-size: 20px; font-weight: bold; margin-bottom: 15px;">${arrow} ${trend.metric}</div>
                  <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 15px; margin-bottom: 12px;">
                    <div>
                      <span style="color: #C084FC; font-weight: bold;">当前值：</span>
                      <span style="color: #e0e7ff; font-size: 16px;">${trend.current_value}</span>
                    </div>
                    <div>
                      <span style="color: #C084FC; font-weight: bold;">预测方向：</span>
                      <span style="color: #e0e7ff; font-size: 16px;">${trend.predicted_direction}</span>
                    </div>
                  </div>
                  <div style="margin-bottom: 10px;">
                    <span style="color: #C084FC; font-weight: bold;">时间范围：</span>
                    <span style="color: #94A3B8; font-size: 15px;">${trend.timeframe}</span>
                  </div>
                  <div>
                    <span style="color: #C084FC; font-weight: bold;">依据：</span>
                    <span style="color: #94A3B8; font-size: 15px;">${trend.reasoning}</span>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        ` : ''}
        
        ${data.risks && data.risks.length > 0 ? `
          <div>
            <h3 style="color: #EF4444; font-size: 22px; margin-bottom: 20px; font-weight: bold;">⚠️ 风险预警</h3>
            ${data.risks.map(risk => {
              const color = risk.impact === 'high' ? '#EF4444' : 
                           risk.impact === 'medium' ? '#F59E0B' : '#10B981';
              return `
                <div style="background: rgba(239, 68, 68, 0.1); padding: 20px; border-radius: 10px; margin-bottom: 15px; border-left: 4px solid ${color};">
                  <div style="color: ${color}; font-size: 18px; font-weight: bold; margin-bottom: 10px;">⚠️ ${risk.risk}</div>
                  <div style="color: #e0e7ff; font-size: 16px; margin-bottom: 8px;">
                    概率: ${risk.probability} | 影响: ${risk.impact}
                  </div>
                  <div style="color: #94A3B8; font-size: 15px;">触发条件: ${risk.trigger_conditions}</div>
                </div>
              `;
            }).join('')}
          </div>
        ` : ''}
      </div>
    `;
  }

  /**
   * 生成第4层：指导性分析
   */
  generatePrescriptiveLayer(data) {
    // 🔥 如果是Markdown格式，直接渲染
    if (data._raw_markdown || data.details) {
      const content = data._raw_markdown || data.details || data.summary || '';
      return `
        <div style="margin-bottom: 60px; page-break-inside: avoid;">
          <h2 style="color: #10B981; font-size: 32px; margin-bottom: 30px; font-weight: bold; border-bottom: 3px solid #10B981; padding-bottom: 15px;">
            🎯 第4层：指导性分析（应该做什么？）
          </h2>
          <div style="background: rgba(16, 185, 129, 0.1); padding: 30px; border-radius: 12px; border-left: 4px solid #10B981;">
            <pre style="color: #e0e7ff; font-size: 16px; line-height: 1.8; white-space: pre-wrap; font-family: 'Microsoft YaHei', 'SimSun', Arial, sans-serif; margin: 0;">${this.escapeHtml(content)}</pre>
          </div>
          <div style="text-align: center; margin-top: 80px; padding-top: 30px; border-top: 2px solid rgba(255,255,255,0.1); color: #64748B; font-size: 14px;">
            <p>© 2026 道术科技 DaoShu AI - 保密文档</p>
          </div>
        </div>
      `;
    }
    
    // 原有的结构化数据渲染
    return `
      <div style="margin-bottom: 60px; page-break-inside: avoid;">
        <h2 style="color: #10B981; font-size: 32px; margin-bottom: 30px; font-weight: bold; border-bottom: 3px solid #10B981; padding-bottom: 15px;">
          🎯 第4层：指导性分析（应该做什么？）
        </h2>
        
        ${data.immediate_actions && data.immediate_actions.length > 0 ? `
          <div style="margin-bottom: 25px;">
            <h3 style="color: #34D399; font-size: 22px; margin-bottom: 20px; font-weight: bold;">优先行动</h3>
            ${data.immediate_actions.map((action, i) => {
              const color = action.priority === 'critical' ? '#EF4444' : 
                           action.priority === 'high' ? '#F59E0B' : '#10B981';
              return `
                <div style="background: rgba(16, 185, 129, 0.1); padding: 25px; border-radius: 10px; margin-bottom: 20px; border-left: 4px solid ${color};">
                  <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 15px;">
                    <span style="color: #34D399; font-size: 20px; font-weight: bold;">${i+1}. ${action.action}</span>
                    <span style="background: ${color}; color: #ffffff; padding: 4px 12px; border-radius: 12px; font-size: 14px;">${action.priority}</span>
                  </div>
                  <div style="margin-bottom: 10px;">
                    <span style="color: #34D399; font-weight: bold;">原因：</span>
                    <span style="color: #e0e7ff; font-size: 16px;">${action.reason}</span>
                  </div>
                  <div style="margin-bottom: 10px;">
                    <span style="color: #34D399; font-weight: bold;">预期收益：</span>
                    <span style="color: #e0e7ff; font-size: 16px;">${action.expected_benefit}</span>
                  </div>
                  <div style="margin-bottom: 10px;">
                    <span style="color: #34D399; font-weight: bold;">实施方法：</span>
                    <span style="color: #94A3B8; font-size: 15px;">${action.implementation}</span>
                  </div>
                  <div>
                    <span style="color: #34D399; font-weight: bold;">时间要求：</span>
                    <span style="color: #94A3B8; font-size: 15px;">${action.timeline}</span>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        ` : ''}
        
        ${data.optimization_strategies && data.optimization_strategies.length > 0 ? `
          <div>
            <h3 style="color: #34D399; font-size: 22px; margin-bottom: 20px; font-weight: bold;">优化策略</h3>
            ${data.optimization_strategies.map((strategy, i) => `
              <div style="background: rgba(16, 185, 129, 0.1); padding: 25px; border-radius: 10px; margin-bottom: 20px; border-left: 4px solid #10B981;">
                <div style="color: #34D399; font-size: 20px; font-weight: bold; margin-bottom: 15px;">${i+1}. ${strategy.strategy}</div>
                <div style="margin-bottom: 10px;">
                  <span style="color: #34D399; font-weight: bold;">当前问题：</span>
                  <span style="color: #e0e7ff; font-size: 16px;">${strategy.current_problem}</span>
                </div>
                <div style="margin-bottom: 10px;">
                  <span style="color: #34D399; font-weight: bold;">解决方案：</span>
                  <span style="color: #e0e7ff; font-size: 16px;">${strategy.solution}</span>
                </div>
                <div>
                  <span style="color: #34D399; font-weight: bold;">预期改进：</span>
                  <span style="color: #94A3B8; font-size: 15px;">${strategy.expected_improvement}</span>
                </div>
              </div>
            `).join('')}
          </div>
        ` : ''}
        
        <div style="text-align: center; margin-top: 80px; padding-top: 30px; border-top: 2px solid rgba(255,255,255,0.1); color: #64748B; font-size: 14px;">
          <p>© 2026 道术科技 DaoShu AI - 保密文档</p>
        </div>
      </div>
    `;
}

/**
 * HTML转义函数
 */
escapeHtml(text) {
  if (!text) return '';
  const map = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;'
  };
  return text.replace(/[&<>"']/g, m => map[m]);
}
}

export default new PDFReportGenerator();
