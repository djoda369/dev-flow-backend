import { Request } from 'express';
import jwt, { JwtPayload } from 'jsonwebtoken';
import { Service } from 'typedi';

import { env } from 'env';

@Service()
export class AuthService {
  // eslint-disable-next-line @typescript-eslint/no-empty-function
  constructor() {}

  async parseTokenFromRequest(req: Request) {
    const authorization = req.header('authorization');
    if (authorization && authorization.split(' ')[0] === 'Bearer') {
      const token = authorization.split(' ')[1];
      try {
        const decoded = jwt.verify(token, env.app.decodeKey) as JwtPayload & {
          id?: string;
        };

        return { id: decoded.id ?? null };
      } catch {
        return { id: null };
      }
    }

    return {
      id: null,
    };
  }
}
