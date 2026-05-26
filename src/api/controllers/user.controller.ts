import { Ref } from '@typegoose/typegoose';
import bcrypt from 'bcryptjs';
import { plainToInstance } from 'class-transformer';
import {
  Authorized,
  Body,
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
import { MailSerivce } from 'api/services/mail.service';
import { UserService } from 'api/services/user.service';
import { FilterQueryParams } from 'api/types/filter.types';
import {
  CreatePublicUserBody,
  CreateUserBody,
  FilterSingleUserResponse,
  FilterUserResponse,
  LoginUserBody,
  LoginUserResponse,
  PostForgotPassword,
  SetNewPasswordBody,
  UpdateUserBody,
} from 'api/types/user.types';

@JsonController('/user')
export class UserController {
  constructor(
    private userService: UserService,
    private mailService: MailSerivce,
  ) {}

  @OpenAPI({ security: [{ bearerAuth: [] }] })
  @Authorized(Roles.ADMIN)
  @Post('/')
  public async createUser(@Body() body: CreateUserBody) {
    const { name, email, password, role, profileImage, phone } = body;
    const checkUser = await this.userService.findOne({ filter: { email } });

    if (checkUser) throw new Error('User with email already exists');

    const hashedPassword = await bcrypt.hash(password, 12);
    await this.userService.create({
      name,
      email,
      role,
      password: hashedPassword,
      profileImage,
      phone,
    });

    return { message: 'User created successfully' };
  }

  @OpenAPI({})
  @Post('/public')
  public async createPublicUser(@Body() body: CreatePublicUserBody) {
    const { name, email, password, profileImage, phone } = body;
    const checkUser = await this.userService.findOne({ filter: { email } });

    if (checkUser) throw new Error('User with email already exists');

    const hashedPassword = await bcrypt.hash(password, 12);
    await this.userService.create({
      name,
      email,
      role: Roles.USER,
      password: hashedPassword,
      profileImage,
      phone,
    });

    return { message: 'User created successfully' };
  }

  @OpenAPI({ security: [{ bearerAuth: [] }] })
  @Authorized(Roles.ADMIN)
  @Get('/')
  @ResponseSchema(FilterUserResponse)
  public async getUsers(@QueryParams() queryParams: FilterQueryParams<User>) {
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
    const { name, role, profileImage, phone } = body;
    await this.userService.updateOneById(id, {
      name,
      role,
      profileImage,
      phone,
    });

    const user = await this.userService.findOneById(id);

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

  @Post('/login')
  @ResponseSchema(LoginUserResponse)
  public async login(@Body() body: LoginUserBody) {
    const { email, password } = body;

    const { token } = await this.userService.login(email, password);

    return {
      token,
    };
  }

  @Post('/forgot-password')
  @ResponseSchema(null)
  public async postForgotPassword(@Body() body: PostForgotPassword) {
    const { email } = body;
    const user = await this.userService.findOne({ filter: { email } });
    if (!user) throw new Error('User with email does not exists');
    await this.mailService.sendForgotPasswordEmail(email, user._id);

    return {};
  }

  @Post('/set-new-password')
  @ResponseSchema(null)
  public async setNewPassword(@Body() body: SetNewPasswordBody) {
    const { userId, newPassword } = body;

    const user = await this.userService.findOne({ filter: { _id: userId } });
    if (!user) throw new Error('User not found');

    const hashedPassword = await bcrypt.hash(newPassword, 12);

    await this.userService.updateOneById(user._id, {
      password: hashedPassword,
    });

    return { message: 'Password updated successfully' };
  }
}
