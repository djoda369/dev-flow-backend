import { readFileSync } from 'fs';
import * as path from 'path';

import * as dotenv from 'dotenv';

import {
  getOsEnv,
  getOsEnvOptional,
  getOsPaths,
  normalizePort,
  toBool,
} from './utils/env';

/**
 * Load .env file or for test the .env.test file.
 */
dotenv.config({
  path: path.join(
    process.cwd(),
    `.env${process.env.NODE_ENV ? `.${process.env.NODE_ENV}` : ''}`,
  ),
});

const pkg = JSON.parse(readFileSync('./package.json', 'utf-8'));

/**
 * Environment variables
 */
export const env = {
  node: process.env.NODE_ENV || 'development',
  isProduction: process.env.NODE_ENV === 'production',
  isTest: process.env.NODE_ENV === 'test',
  isDevelopment: process.env.NODE_ENV === 'development',
  app: {
    name: getOsEnv('APP_NAME'),
    version: (pkg as any).version,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    description: (pkg as any).description,
    host: getOsEnv('APP_HOST'),
    schema: getOsEnv('APP_SCHEMA'),
    routePrefix: getOsEnv('APP_ROUTE_PREFIX'),
    port: normalizePort(process.env.PORT || getOsEnv('APP_PORT')),
    banner: toBool(getOsEnv('APP_BANNER')),
    decodeKey: getOsEnv('APP_DECODE_KEY'),
    dirs: {
      controllers: getOsPaths('CONTROLLERS'),
      middlewares: getOsPaths('MIDDLEWARES'),
      interceptors: getOsPaths('INTERCEPTORS'),
    },
  },
  log: {
    level: getOsEnv('LOG_LEVEL'),
    json: toBool(getOsEnvOptional('LOG_JSON')),
    output: getOsEnv('LOG_OUTPUT'),
  },
  db: {
    uri: getOsEnv('MONGODB_URI'),
    // logging: toBool(getOsEnv('MONGODB_LOGGING')),
  },
  swagger: {
    enabled: toBool(getOsEnv('SWAGGER_ENABLED')),
    route: getOsEnv('SWAGGER_ROUTE'),
  },
  monitor: {
    enabled: toBool(getOsEnv('MONITOR_ENABLED')),
    route: getOsEnv('MONITOR_ROUTE'),
  },
  // jwt: {
  //   secret: getOsEnv('JWT_SECRET'),
  //   expires: getOsEnv('JWT_EXPIRES'),
  // },
  mailjet: {
    apiKey: getOsEnv('MAILJET_API_KEY'),
    apiSecret: getOsEnv('MAILJET_SECERT'),
    fromEmail: getOsEnvOptional('MAIL_FROM_EMAIL') || 'noreply@example.com',
    fromName: getOsEnvOptional('MAIL_FROM_NAME') || envFriendlyAppName(),
    replyToEmail: getOsEnvOptional('MAIL_REPLY_TO_EMAIL'),
    replyToName: getOsEnvOptional('MAIL_REPLY_TO_NAME') || 'Support',
  },
};

function envFriendlyAppName() {
  return process.env.APP_NAME || 'Template App';
}
