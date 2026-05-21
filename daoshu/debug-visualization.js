/**
 * 可视化数据调试脚本
 * 检查传递给可视化组件的数据结构
 */

// 在浏览器控制台中运行此脚本来调试可视化问题

console.log('🔍 可视化数据调试');
console.log('==================');

// 1. 检查insights数据
console.log('\n1️⃣ Insights数据:');
if (window.insights) {
    console.log('✅ insights存在');
    console.log('- domain:', window.insights.domain);
    console.log('- finalInsights:', window.insights.finalInsights ? '存在' : '不存在');
    if (window.insights.finalInsights) {
        console.log('  - layers:', window.insights.finalInsights.layers ? '存在' : '不存在');
        if (window.insights.finalInsights.layers) {
            console.log('    - descriptive:', window.insights.finalInsights.layers.descriptive ? '存在' : '不存在');
            console.log('    - predictive:', window.insights.finalInsights.layers.predictive ? '存在' : '不存在');
            console.log('    - prescriptive:', window.insights.finalInsights.layers.prescriptive ? '存在' : '不存在');
        }
    }
    console.log('完整数据:', JSON.stringify(window.insights, null, 2));
} else {
    console.log('❌ insights不存在');
}

// 2. 检查ontology数据
console.log('\n2️⃣ Ontology数据:');
if (window.ontology) {
    console.log('✅ ontology存在');
    console.log('- summary:', window.ontology.summary ? '存在' : '不存在');
    if (window.ontology.summary) {
        console.log('  - coreEntities:', window.ontology.summary.coreEntities);
        console.log('  - totalRelationships:', window.ontology.summary.totalRelationships);
    }
    console.log('- coreEntities:', window.ontology.coreEntities ? `${window.ontology.coreEntities.length}个` : '不存在');
    console.log('- entities:', window.ontology.entities ? `${window.ontology.entities.length}个` : '不存在');
    console.log('- links:', window.ontology.links ? `${window.ontology.links.length}条` : '不存在');
    console.log('- relationships:', window.ontology.relationships ? `${window.ontology.relationships.length}条` : '不存在');
    console.log('- dataQuality:', window.ontology.dataQuality ? '存在' : '不存在');
    console.log('- graphAnalysis:', window.ontology.graphAnalysis ? '存在' : '不存在');
    console.log('完整数据:', JSON.stringify(window.ontology, null, 2));
} else {
    console.log('❌ ontology不存在');
}

// 3. 检查sampledData数据
console.log('\n3️⃣ SampledData数据:');
if (window.sampledData) {
    console.log('✅ sampledData存在');
    console.log('- 表数量:', Object.keys(window.sampledData).length);
    console.log('- 表名:', Object.keys(window.sampledData).join(', '));
    console.log('完整数据:', JSON.stringify(window.sampledData, null, 2));
} else {
    console.log('❌ sampledData不存在');
}

// 4. 检查React组件状态
console.log('\n4️⃣ React组件状态:');
console.log('检查方法：在React DevTools中查看AIAnalystPanel组件的state');
console.log('需要检查的状态：');
console.log('- insights');
console.log('- ontology');
console.log('- sampledData');
console.log('- showVisualization');

// 5. 检查控制台错误
console.log('\n5️⃣ 检查控制台错误:');
console.log('请查看浏览器控制台是否有红色错误信息');

console.log('\n==================');
console.log('调试完成！');
