/**
 * 智能关系推断引擎
 * 自动检测表间关系并建立外键连接
 */

import { nanoid } from "nanoid";
import { Cardinality } from "../../data/constants";

/**
 * 基于规则的关系推断
 */
export class RelationshipInferenceEngine {
    /**
     * 推断表间关系
     * @param {Array} tables - 所有表
     * @param {Array} existingRelationships - 已有关系
     * @returns {Array} 推断出的关系建议
     */
    inferRelationships(tables, existingRelationships = []) {
        const suggestions = [];
        const processedPairs = new Set();

        // 检查每个表的每个字段
        for (const table of tables) {
            for (const field of table.fields) {
                // 跳过主键字段
                if (field.primary) continue;

                // 尝试匹配其他表
                const matches = this.findPotentialMatches(field, table, tables);

                for (const match of matches) {
                    const pairKey = `${table.id}-${field.id}-${match.targetTable.id}-${match.targetField.id}`;
                    const reversePairKey = `${match.targetTable.id}-${match.targetField.id}-${table.id}-${field.id}`;

                    // 避免重复
                    if (processedPairs.has(pairKey) || processedPairs.has(reversePairKey)) {
                        continue;
                    }

                    // 检查是否已存在
                    const exists = existingRelationships.some(rel =>
                        (rel.startTableId === table.id && rel.endTableId === match.targetTable.id &&
                            rel.startFieldId === field.id && rel.endFieldId === match.targetField.id) ||
                        (rel.startTableId === match.targetTable.id && rel.endTableId === table.id &&
                            rel.startFieldId === match.targetField.id && rel.endFieldId === field.id)
                    );

                    if (!exists) {
                        suggestions.push({
                            id: nanoid(),
                            sourceTable: table,
                            sourceField: field,
                            targetTable: match.targetTable,
                            targetField: match.targetField,
                            confidence: match.confidence,
                            reason: match.reason,
                            cardinality: this.inferCardinality(field, match.targetField)
                        });
                        processedPairs.add(pairKey);
                    }
                }
            }
        }

        // 按置信度排序
        return suggestions.sort((a, b) => b.confidence - a.confidence);
    }

    /**
     * 查找字段的潜在匹配
     */
    findPotentialMatches(field, sourceTable, allTables) {
        const matches = [];

        for (const targetTable of allTables) {
            // 不与自己匹配
            if (targetTable.id === sourceTable.id) continue;

            for (const targetField of targetTable.fields) {
                const matchResult = this.matchFields(field, sourceTable, targetField, targetTable);
                if (matchResult.score > 0) {
                    matches.push({
                        targetTable,
                        targetField,
                        confidence: matchResult.score,
                        reason: matchResult.reason
                    });
                }
            }
        }

        return matches.filter(m => m.confidence >= 60); // 只返回60%以上置信度
    }

    /**
     * 匹配两个字段
     */
    matchFields(field, sourceTable, targetField, targetTable) {
        let score = 0;
        const reasons = [];

        // 规则1: {table_name}_id -> table_name.id 模式
        const cleanSourceName = field.name.toLowerCase().replace(/_/g, '');
        const cleanTargetTableName = targetTable.name.toLowerCase().replace(/_/g, '').replace(/s$/, '');

        if (cleanSourceName === cleanTargetTableName + 'id' && targetField.primary) {
            score += 50;
            reasons.push(`字段名匹配表名模式`);
        }

        // 规则2: 完全匹配（如 user_id对应 user_id）
        if (field.name === targetField.name && targetField.primary) {
            score += 40;
            reasons.push(`字段名完全匹配`);
        }

        // 规则3: 类型必须兼容
        if (this.areTypesCompatible(field.type, targetField.type)) {
            score += 20;
            reasons.push(`数据类型兼容`);
        } else {
            return { score: 0, reason: '' }; // 类型不匹配，直接拒绝
        }

        // 规则4: 目标字段是主键或唯一键
        if (targetField.primary || targetField.unique) {
            score += 20;
            reasons.push(`目标是主键/唯一键`);
        }

        // 规则5: 语义相似度
        const semanticScore = this.calculateSemanticSimilarity(field.name, targetField.name);
        score += semanticScore;
        if (semanticScore > 10) {
            reasons.push(`语义相关性高`);
        }

        return {
            score: Math.min(score, 100),
            reason: reasons.join('; ')
        };
    }

    /**
     * 检查类型兼容性
     */
    areTypesCompatible(type1, type2) {
        const normalize = (t) => t.toLowerCase();
        const t1 = normalize(type1);
        const t2 = normalize(type2);

        // 精确匹配
        if (t1 === t2) return true;

        // 整数类型组
        const intTypes = ['int', 'integer', 'bigint', 'smallint', 'tinyint'];
        if (intTypes.includes(t1) && intTypes.includes(t2)) return true;

        // 字符串类型组
        const strTypes = ['varchar', 'char', 'text', 'string'];
        if (strTypes.includes(t1) && strTypes.includes(t2)) return true;

        return false;
    }

    /**
     * 计算语义相似度
     */
    calculateSemanticSimilarity(name1, name2) {
        const clean = (s) => s.toLowerCase().replace(/[_-]/g, '');
        const s1 = clean(name1);
        const s2 = clean(name2);

        // 包含关系
        if (s1.includes(s2) || s2.includes(s1)) {
            return 15;
        }

        // Levenshtein距离
        const distance = this.levenshteinDistance(s1, s2);
        const maxLen = Math.max(s1.length, s2.length);
        const similarity = (1 - distance / maxLen) * 20;

        return Math.max(0, Math.floor(similarity));
    }

    /**
     * Levenshtein距离算法
     */
    levenshteinDistance(str1, str2) {
        const matrix = [];

        for (let i = 0; i <= str2.length; i++) {
            matrix[i] = [i];
        }

        for (let j = 0; j <= str1.length; j++) {
            matrix[0][j] = j;
        }

        for (let i = 1; i <= str2.length; i++) {
            for (let j = 1; j <= str1.length; j++) {
                if (str2.charAt(i - 1) === str1.charAt(j - 1)) {
                    matrix[i][j] = matrix[i - 1][j - 1];
                } else {
                    matrix[i][j] = Math.min(
                        matrix[i - 1][j - 1] + 1,
                        matrix[i][j - 1] + 1,
                        matrix[i - 1][j] + 1
                    );
                }
            }
        }

        return matrix[str2.length][str1.length];
    }

    /**
     * 推断关系基数
     */
    inferCardinality(sourceField, targetField) {
        // 如果源字段有unique约束，可能是一对一
        if (sourceField.unique) {
            return Cardinality.ONE_TO_ONE;
        }

        // 目标是主键，默认多对一
        if (targetField.primary) {
            return Cardinality.MANY_TO_ONE;
        }

        return Cardinality.MANY_TO_ONE; // 默认
    }

    /**
     * 应用关系建议
     */
    applyRelationship(suggestion) {
        return {
            id: nanoid(),
            name: `${suggestion.sourceTable.name}_${suggestion.targetTable.name}`,
            startTableId: suggestion.sourceTable.id,
            endTableId: suggestion.targetTable.id,
            startFieldId: suggestion.sourceField.id,
            endFieldId: suggestion.targetField.id,
            cardinality: suggestion.cardinality,
            updateConstraint: "No action",
            deleteConstraint: "No action",
        };
    }
}

export default new RelationshipInferenceEngine();
