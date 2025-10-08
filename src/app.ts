import 'reflect-metadata';
import { bootstrapMicroframework } from 'microframework-w3tec';

import { eventDispatchLoader } from 'loaders/event-dispatch.loader';
import { expressLoader } from 'loaders/express.loader';
import { homeLoader } from 'loaders/home.loader';
import { iocLoader } from 'loaders/ioc.loader';
import { mongooseLoader } from 'loaders/mongoose.loader';
import { monitorLoader } from 'loaders/monitor.loader';
import { notificationLoader } from 'loaders/notification.loader';
import { publicLoader } from 'loaders/public.loader';
import { swaggerLoader } from 'loaders/swagger.loader';
import { winstonLoader } from 'loaders/winston.loader';
import { banner } from 'utils/banner';
import { Logger } from 'utils/logger';

const log = new Logger(__filename);
bootstrapMicroframework({
  /**
   * Loader is a place where you can configure all your modules during microframework
   * bootstrap process. All loaders are executed one by one in a sequential order.
   */
  loaders: [
    winstonLoader,
    iocLoader,
    eventDispatchLoader,
    mongooseLoader,
    notificationLoader, // Initialize notification event listeners
    // socketLoader,
    expressLoader,
    // cronLoader,
    swaggerLoader,
    monitorLoader,
    homeLoader,
    publicLoader,
  ],
})
  .then(() => {
    banner(log);
  })
  .catch((error) => log.error('Application is crashed: ' + error));
