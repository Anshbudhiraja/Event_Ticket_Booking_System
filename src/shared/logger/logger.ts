import fs from 'node:fs';
import path from 'node:path';
import util from 'node:util';
import type { AppLogger, LogLevel } from './logger.types.js';

const logDir = path.join(process.cwd(), 'logs');
if (!fs.existsSync(logDir)) {
  fs.mkdirSync(logDir, { recursive: true });
}

const infoStream = fs.createWriteStream(path.join(logDir, 'app-info.log'), { flags: 'a' });
const errorStream = fs.createWriteStream(path.join(logDir, 'app-error.log'), { flags: 'a' });

const formatMessage = (level: LogLevel, args: unknown[]): string => {
  const timestamp = new Date().toISOString();
  const message = util.format(...args);
  return `[${timestamp}] [${level}] ${message}\n`;
};

export const logger: AppLogger = {
  info: (...args: unknown[]) => {
    infoStream.write(formatMessage('INFO', args));
  },
  warn: (...args: unknown[]) => {
    infoStream.write(formatMessage('WARN', args));
  },
  error: (...args: unknown[]) => {
    errorStream.write(formatMessage('ERROR', args));
  },
};
