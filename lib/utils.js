import pino from 'pino';

// Configure logger based on environment
const logLevel = process.env.LOG_LEVEL || 'info';

// Create logger instance
export const logger = pino({
  level: logLevel,
  transport: process.env.NODE_ENV === 'development' ? {
    target: 'pino-pretty',
    options: {
      colorize: true,
      translateTime: 'SYS:standard',
      ignore: 'pid,hostname'
    }
  } : undefined
});

// Export logger as default for convenience
export default logger;
