import { Ref } from '@typegoose/typegoose';
import bcrypt from 'bcryptjs';
import { plainToInstance } from 'class-transformer';
import {
  Authorized,
  Body,
  CurrentUser,
  Delete,
  Get,
  JsonController,
  Param,
  Post,
  Put,
  QueryParams,
} from 'routing-controllers';
import { OpenAPI, ResponseSchema } from 'routing-controllers-openapi';

import { Roles, User } from 'api/models/user.model';
import { UserService } from 'api/services/user.service';
import { FilterQueryParams } from 'api/types/filter.types';
import {
  CreateUserBody,
  FilterSingleUserResponse,
  FilterUserResponse,
  LoginUserBody,
  LoginUserResponse,
  // PostForgotPassword,
  PutUserStatus,
  // SetUserPasswordBody,
  UpdateUserBody,
} from 'api/types/user.types';

@JsonController('/user')
export class UserController {
  constructor(private userService: UserService) {}

  @OpenAPI({ security: [{ bearerAuth: [] }] })
  @Authorized(Roles.ADMIN)
  @Post('/')
  public async createUser(@Body() body: CreateUserBody) {
    const { name, email, password, role, profileImage } = body;
    const checkUser = await this.userService.findOne({ filter: { email } });
    if (checkUser) throw new Error('User with email already exists');
    const hashedPassword = await bcrypt.hash(password, 12);
    await this.userService.create({
      name,
      email,
      role,
      password: hashedPassword,
      profileImage,
    });

    return { message: `User created successfully` };
  }

  @OpenAPI({ security: [{ bearerAuth: [] }] })
  @Authorized(Roles.ADMIN)
  @Get('/')
  @ResponseSchema(FilterUserResponse)
  public async getUsers(
    @QueryParams() queryParams: FilterQueryParams<User>,
    @CurrentUser() user: User,
  ) {
    const { limit, page, sort, filter, q } = plainToInstance(
      FilterQueryParams,
      queryParams,
    );
    const { data: users, meta } = await this.userService.filter({
      limit,
      page,
      sort,
      filter,
      q,
      defaultFilter: { _id: { $ne: user._id } },
    });

    return { data: users, meta };
  }

  @OpenAPI({ security: [{ bearerAuth: [] }] })
  @Authorized(Roles.ADMIN)
  @Get('/:id')
  @ResponseSchema(FilterSingleUserResponse)
  public async getSingleUser(@Param('id') id: Ref<User>) {
    const user = await this.userService.findOne({
      filter: {
        _id: id,
      },
    });

    return { data: user };
  }

  @OpenAPI({ security: [{ bearerAuth: [] }] })
  @Authorized(Roles.ADMIN)
  @Put('/:id')
  @ResponseSchema(FilterSingleUserResponse)
  public async putUser(
    @Param('id') id: Ref<User>,
    @Body() body: UpdateUserBody,
  ) {
    const { name, active, role, profileImage } = body;
    const user = await this.userService.updateOneById(id, {
      name,
      role,
      active,
      profileImage,
    });

    return { data: user };
  }

  @OpenAPI({ security: [{ bearerAuth: [] }] })
  @Authorized(Roles.ADMIN)
  @Delete('/:id')
  @ResponseSchema(FilterSingleUserResponse)
  public async deleteUser(@Param('id') id: Ref<User>) {
    await this.userService.delete(id);

    return { message: 'User deleted successfully' };
  }

  // @Put('/set-password/:id')
  // @ResponseSchema(FilterSingleUserResponse)
  // public async setUserPassword(
  //   @Param('id') id: Ref<User>,
  //   @Body() body: SetUserPasswordBody,
  // ) {
  //   const { password } = body;
  //   const hashedPassword = await bcrypt.hash(password, 12);
  //   await this.userService.updateOneById(id, {
  //     password: hashedPassword,
  //     active: true,
  //   });

  //   return { message: 'Password set successfully' };
  // }

  @Post('/login')
  @ResponseSchema(LoginUserResponse)
  public async login(@Body() body: LoginUserBody) {
    const { email, password } = body;

    const { token } = await this.userService.login(email, password);

    return {
      token,
    };
  }

  @Put('/status/:id')
  @ResponseSchema(null)
  public async putUserStatus(
    @Body() body: PutUserStatus,
    @Param('id') id: Ref<User>,
  ) {
    const { active } = body;

    await this.userService.updateOneById(id, {
      active,
    });

    return { message: 'User updated successfully' };
  }

  // @Post('/forgot-password')
  // @ResponseSchema(null)
  // public async postForgotPassword(@Body() body: PostForgotPassword) {
  //   const { email } = body;
  //   const user = await this.userService.findOne({ filter: { email } });
  //   if (!user) throw new Error('User with email does not exists');
  //   await this.mailService.sendForgotPasswordEmail(email, user._id);

  //   return {};
  // }
}
