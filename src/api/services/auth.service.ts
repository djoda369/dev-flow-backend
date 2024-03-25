import { Request } from 'express';
import jwt from 'jsonwebtoken';
import { Service } from 'typedi';

@Service()
export class AuthService {
  // eslint-disable-next-line @typescript-eslint/no-empty-function
  constructor() {}

  async parseTokenFromRequest(req: Request) {
    const authorization = req.header('authorization');
    if (authorization && authorization.split(' ')[0] === 'Bearer') {
      const authorization = req.header('authorization').split(' ')[1];
      const decoded: any = jwt.decode(authorization);

      const { id } = decoded as { id: string };

      return { id };
    }

    return {
      email: null,
    };
  }
}
