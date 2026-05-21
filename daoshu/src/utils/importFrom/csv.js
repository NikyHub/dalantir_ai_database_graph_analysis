import { nanoid } from "nanoid";

/**
 * Parse CSV data and convert it to a table structure
 * @param {string} csvText - The CSV file content
 * @param {string} tableName - Optional table name (defaults to filename or "imported_table")
 * @returns {object} - Diagram data with table structure
 */
export function fromCSV(csvText, tableName = "imported_table") {
    try {
        const lines = csvText.trim().split(/\r?\n/);

        if (lines.length < 2) {
            throw new Error("CSV must have at least a header row and one data row");
        }

        // Parse headers (first line)
        const headers = parseCSVLine(lines[0]);

        // Sample data rows for type inference (max 100 rows)
        const sampleSize = Math.min(100, lines.length - 1);
        const dataRows = [];

        for (let i = 1; i <= sampleSize; i++) {
            if (lines[i] && lines[i].trim()) {
                dataRows.push(parseCSVLine(lines[i]));
            }
        }

        // Infer field types
        const fields = headers.map((header, index) => {
            const columnData = dataRows.map(row => row[index]).filter(val => val != null && val !== '');
            const inferredType = inferFieldType(columnData);

            return {
                id: nanoid(),
                name: header || `column_${index + 1}`,
                type: inferredType,
                notNull: false,
                unique: false,
                primary: index === 0, // First column as primary key by default
                default: "",
                check: "",
                comment: "",
            };
        });

        // Generate table structure
        const table = {
            id: nanoid(),
            name: tableName.replace(/[^a-zA-Z0-9_]/g, '_'), // Sanitize table name
            x: 100,
            y: 100,
            fields: fields,
            comment: `Imported from CSV - ${dataRows.length} rows sampled`,
            indices: [],
            color: "#175e7a",
        };

        return {
            tables: [table],
            relationships: [],
            notes: [],
            subjectAreas: [],
            types: [],
        };
    } catch (error) {
        throw new Error(`CSV parsing failed: ${error.message}`);
    }
}

/**
 * Parse a single CSV line handling quotes and commas
 */
function parseCSVLine(line) {
    const result = [];
    let current = '';
    let inQuotes = false;

    for (let i = 0; i < line.length; i++) {
        const char = line[i];
        const nextChar = line[i + 1];

        if (char === '"') {
            if (inQuotes && nextChar === '"') {
                // Escaped quote
                current += '"';
                i++;
            } else {
                // Toggle quote mode
                inQuotes = !inQuotes;
            }
        } else if (char === ',' && !inQuotes) {
            // End of field
            result.push(current.trim());
            current = '';
        } else {
            current += char;
        }
    }

    // Add last field
    result.push(current.trim());

    return result;
}

/**
 * Infer field type from sample data
 */
function inferFieldType(data) {
    if (data.length === 0) return "varchar";

    let allIntegers = true;
    let allNumbers = true;
    let allBooleans = true;
    let allDates = true;
    let maxLength = 0;

    for (const value of data) {
        const str = String(value).trim();
        maxLength = Math.max(maxLength, str.length);

        // Check integer
        if (!/^-?\d+$/.test(str)) {
            allIntegers = false;
        }

        // Check number (int or float)
        if (!/^-?\d+\.?\d*$/.test(str)) {
            allNumbers = false;
        }

        // Check boolean
        if (!['true', 'false', '1', '0', 'yes', 'no', 't', 'f'].includes(str.toLowerCase())) {
            allBooleans = false;
        }

        // Check date
        if (!isValidDate(str)) {
            allDates = false;
        }
    }

    // Determine type based on checks
    if (allBooleans) return "boolean";
    if (allIntegers) return maxLength > 10 ? "bigint" : "int";
    if (allNumbers) return "decimal";
    if (allDates) return "date";

    // Default to varchar with appropriate length
    if (maxLength <= 50) return "varchar";
    if (maxLength <= 255) return "varchar";
    return "text";
}

/**
 * Check if string is a valid date
 */
function isValidDate(str) {
    // Common date formats: YYYY-MM-DD, MM/DD/YYYY, DD-MM-YYYY
    const datePatterns = [
        /^\d{4}-\d{2}-\d{2}$/,
        /^\d{2}\/\d{2}\/\d{4}$/,
        /^\d{2}-\d{2}-\d{4}$/,
    ];

    if (!datePatterns.some(pattern => pattern.test(str))) {
        return false;
    }

    const date = new Date(str);
    return date instanceof Date && !isNaN(date.getTime());
}
