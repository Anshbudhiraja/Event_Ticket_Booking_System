export type LogLevel = 'INFO' | 'WARN' | 'ERROR';

export interface AppLogger {
  info: (...args: unknown[]) => void;
  warn: (...args: unknown[]) => void;
  error: (...args: unknown[]) => void;
}
