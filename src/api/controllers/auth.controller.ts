import {
  Authorized,
  Body,
  CurrentUser,
  Get,
  JsonController,
  Put,
} from 'routing-controllers';
import { OpenAPI, ResponseSchema } from 'routing-controllers-openapi';

import { Roles, User } from 'api/models/user.model';
import { UserService } from 'api/services/user.service';
import { FilterSingleUserResponse, PutMeBody } from 'api/types/user.types';

@JsonController('/auth')
export class AuthController {
  constructor(private userService: UserService) {}

  @OpenAPI({ security: [{ bearerAuth: [] }] })
  @Authorized(Object.values(Roles))
  @ResponseSchema(FilterSingleUserResponse)
  @Get('/me')
  public async getMe(@CurrentUser() loggedUser: User) {
    const user = await this.userService.findOneById(loggedUser._id);

    return { data: user };
  }

  @OpenAPI({ security: [{ bearerAuth: [] }] })
  @Authorized(Object.values(Roles))
  @ResponseSchema(null)
  @Put('/me')
  public async putMe(@CurrentUser() user: User, @Body() body: PutMeBody) {
    const { name, profileImage, phone } = body;
    await this.userService.updateOneById(user._id, {
      name,
      profileImage,
      phone,
    });

    return { message: 'User updated successfully' };
  }
}
