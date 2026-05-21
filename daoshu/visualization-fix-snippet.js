// 修复第715-718行和第721-724行的代码
// 在 link.source 和 link.target 使用前添加空值检查

// 原代码（第712-738行）：
ontology.links.forEach(link => {
    // 🔥 添加空值检查
    if (!link || !link.source || !link.target) {
        console.warn('⚠️ 跳过无效连接:', link);
        return;
    }
    
    // 尝试多种方式匹配节点
    const sourceNode = nodes.find(n =>
        n.name === link.source ||
        n.id === link.source ||
        (n.name && link.source && n.name.toLowerCase().includes(link.source.toLowerCase())) ||
        (link.source && n.name && link.source.toLowerCase().includes(n.name.toLowerCase()))
    );
    const targetNode = nodes.find(n =>
        n.name === link.target ||
        n.id === link.target ||
        (n.name && link.target && n.name.toLowerCase().includes(link.target.toLowerCase())) ||
        (link.target && n.name && link.target.toLowerCase().includes(n.name.toLowerCase()))
    );
    
    if (sourceNode && targetNode) {
        links.push({
            source: sourceNode.id,
            target: targetNode.id,
            type: link.type || 'related_to',
            cardinality: link.cardinality || '1:N',
            label: link.semanticLabel || ''
        });
        console.log('✅ 添加连线:', sourceNode.name, '->', targetNode.name);
    } else {
        console.warn('⚠️ 无法匹配节点:', link.source, '->', link.target);
    }
});
