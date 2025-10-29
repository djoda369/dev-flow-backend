import express, { Application } from 'express';
import {
  MicroframeworkLoader,
  MicroframeworkSettings,
} from 'microframework-w3tec';
import { useExpressServer } from 'routing-controllers';

import { authorizationChecker } from 'auth/authorization-checker.auth';
import { currentUserChecker } from 'auth/current-user-checker.auth';
import { env } from 'env';

export const expressLoader: MicroframeworkLoader = (
  settings: MicroframeworkSettings | undefined,
) => {
  if (settings) {
    /**
     * We create a new express server instance.
     * We could have also use useExpressServer here to attach controllers to an existing express instance.
     */
    // Create Express app with body parser configuration
    const expressApp: Application = express();

    // Configure body parser with increased limits for large payloads
    expressApp.use(express.json({ limit: '50mb' }));
    expressApp.use(express.urlencoded({ limit: '50mb', extended: true }));

    // Configure routing-controllers
    useExpressServer(expressApp, {
      cors: true,
      classTransformer: true,
      routePrefix: env.app.routePrefix,
      defaultErrorHandler: false,
      /**
       * We can add options about how routing-controllers should configure itself.
       * Here we specify what controllers should be registered in our express server.
       */
      controllers: env.app.dirs.controllers,
      middlewares: env.app.dirs.middlewares,
      interceptors: env.app.dirs.interceptors,

      /**
       * Authorization features
       */
      authorizationChecker: authorizationChecker(),
      currentUserChecker: currentUserChecker(),
    });

    // Run application to listen on given port
    if (!env.isTest) {
      const server = expressApp.listen(env.app.port);
      // ['SIGINT', 'SIGTERM'].forEach((signal) => {
      //   server.on(signal, onShutdown);
      // });

      settings.setData('express_server', server);
    }

    // Here we can set the data for other loaders
    settings.setData('express_app', expressApp);
  }
};
