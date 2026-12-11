// @ts-ignore Node.js types are required for built-in module imports
import fs from 'node:fs';
// @ts-ignore Node.js types are required for built-in module imports
import path from 'node:path';
// @ts-ignore Node.js types are required for built-in module imports
import { fileURLToPath } from 'node:url';

// Get the directory of the current file (the logs folder)
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const logFiles = ['seed-error.log', 'seed-info.log'];

console.log('🧹 Clearing log files...');

logFiles.forEach((file) => {
    const filePath = path.join(__dirname, '..', 'logs', file);
    
    if (fs.existsSync(filePath)) {
        fs.writeFileSync(filePath, '');
        console.log(`✅ Cleared: ${file}`);
    } else {
        console.log(`ℹ️ Skipped: ${file} (File does not exist yet)`);
    }
});

console.log('✨ Done.');