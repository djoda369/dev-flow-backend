import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { Model } from 'mongoose';
import { HttpError } from 'routing-controllers';
import { Inject } from 'typedi';

import { User } from 'api/models/user.model';
import { env } from 'env';
import { CRUD } from 'utils/models/CRUD';

export class UserService extends CRUD<User> {
  constructor(
    @Inject(User.name)
    private readonly userModel: Model<User>,
  ) {
    super(User, userModel, {
      searchFields: ['email', 'name'],
    });
  }

  public async login(email: string, password: string) {
    const user = await this.userModel
      .findOne({ email })
      .select('+password')
      .lean()
      .orFail(new HttpError(404, 'User not found'));

    const isValidPassword = await bcrypt.compare(
      password,
      user?.password || '',
    );
    if (!isValidPassword) {
      if (!isValidPassword) {
        throw new Error('Invalid password');
      }
    }

    const token = jwt.sign(
      { id: user._id, role: user.role },
      env.app.decodeKey,
      {
        // expiresIn: "1h",
      },
    );
    await this.userModel.findByIdAndUpdate(user._id, {
      lastLogin: new Date(),
    });

    return {
      token,
    };
  }
}
