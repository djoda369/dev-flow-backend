import * as express from 'express';
import {
  ExpressErrorMiddlewareInterface,
  HttpError,
  Middleware,
} from 'routing-controllers';

import { Logger, LoggerInterface } from 'decorators/logger.decorator';
import { env } from 'env';

@Middleware({ type: 'after' })
export class ErrorHandlerMiddleware implements ExpressErrorMiddlewareInterface {
  public isProduction = env.isProduction;

  constructor(@Logger(__filename) private log: LoggerInterface) {}

  public error(
    error: HttpError,
    req: express.Request,
    res: express.Response,
  ): void {
    res.status(error.httpCode || 500);
    res.json({
      name: error.name,
      message: error.message,
      errors: error[`errors`] || [],
    });

    // Logujemo detaljne informacije o grešci
    this.log.error('Error details:', {
      name: error.name,
      message: error.message,
      httpCode: error.httpCode,
      errors: error[`errors`],
      stack: error.stack,
      requestBody: req.body,
      requestUrl: req.url,
      requestMethod: req.method,
    });

    if (this.isProduction) {
      this.log.error(error.name, error.message);
    } else {
      this.log.error(error.name, error.stack);
    }
  }
}
