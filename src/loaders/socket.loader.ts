import {
  MicroframeworkLoader,
  MicroframeworkSettings,
} from 'microframework-w3tec';
import { SocketControllers } from 'socket-controllers';
import { Server } from 'socket.io';
import Container from 'typedi';

export const socketLoader: MicroframeworkLoader = async (
  settings: MicroframeworkSettings | undefined,
) => {
  if (settings) {
    // const expressApp = settings.getData('express_app');
    // const server = http.createServer(expressApp);
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    // const io = require('socket.io')(server, {
    //   cors: {
    //     origin: '*',
    //   },
    // });

    const socketServer = new SocketControllers({
      io: new Server(3800, {
        cors: {
          origin: '*',
        },
      }),
      port: 3800,
      container: Container,
      controllers: [__dirname + '/../api/sockets/*.socket.ts'],
      middlewares: [
        __dirname + '/../api/sockets-middlewares/*.socket-middleware.ts',
      ],
    });
    global.io = socketServer.io;
  }
};
