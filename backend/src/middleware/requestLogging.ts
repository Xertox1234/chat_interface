import { Request, Response, NextFunction } from 'express';
import { requestLogger } from '../config/logger';

export const requestLoggingMiddleware = (req: Request, res: Response, next: NextFunction): void => {
  const startTime = Date.now();
  const { method, url, headers, body } = req;
  const userAgent = headers['user-agent'];
  const ip = req.ip || req.connection.remoteAddress;

  const originalSend = res.send;
  res.send = function(data) {
    const duration = Date.now() - startTime;
    const { statusCode } = res;

    requestLogger.info('HTTP Request', {
      requestId: req.requestId,
      method,
      url,
      statusCode,
      duration,
      ip,
      userAgent,
      bodySize: JSON.stringify(body || {}).length,
      responseSize: data ? data.length : 0
    });

    return originalSend.call(this, data);
  };

  next();
};

export default requestLoggingMiddleware;