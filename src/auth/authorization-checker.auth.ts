import { Action } from 'routing-controllers';
import Container from 'typedi';

import { Roles, User } from 'api/models/user.model';
import { AuthService } from 'api/services/auth.service';
import { UserService } from 'api/services/user.service';
import { Logger } from 'utils/logger';

export function authorizationChecker(): (
  action: Action,
  roles: Roles[],
) => Promise<boolean> | boolean {
  const log = new Logger(__filename);

  const authService = Container.get<AuthService>(AuthService);
  const userService = Container.get<UserService>(UserService);

  return async function innerAuthorizationChecker(
    action: Action,
    roles: Roles[],
  ): Promise<boolean> {
    const { id } = await authService.parseTokenFromRequest(action.request);

    if (!id) {
      log.warn('No credentials given');
      return false;
    }

    const user = await userService.findOne({
      filter: { _id: id },
      Model: User,
    });

    if (!user) {
      log.warn('User not found');
      return false;
    }

    if (!roles.includes(user.role)) {
      log.warn('Wrong type of user');
      return false;
    }

    action.request.user = user;
    action.request.role = user.role;

    log.info('Successfully checked credentials');
    return true;
  };
}
