import { Ref } from '@typegoose/typegoose';
import bcrypt from 'bcryptjs';
import { plainToInstance } from 'class-transformer';
import { Model } from 'mongoose';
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
import { Inject } from 'typedi';

import { BookedTime } from 'api/models/booked-time.model';
import { Reservation } from 'api/models/reservation.modal';
import { Roles, User } from 'api/models/user.model';
import { EmployeeConfigService } from 'api/services/employee-config.service';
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
  // PutUserStatus,
  // SetUserPasswordBody,
  UpdateUserBody,
  UpdateUserPublicBody,
} from 'api/types/user.types';

@JsonController('/user')
export class UserController {
  constructor(
    private userService: UserService,
    private mailService: MailSerivce,
    private employeeConfigService: EmployeeConfigService,
    @Inject(Reservation.name)
    private reservationModel: Model<Reservation>,
    @Inject(BookedTime.name)
    private bookedTimeModel: Model<BookedTime>,
  ) {}

  @OpenAPI({ security: [{ bearerAuth: [] }] })
  @Authorized(Roles.ADMIN)
  @Post('/')
  public async createUser(@Body() body: CreateUserBody) {
    const { name, email, password, role, profileImage, phone } = body;
    const checkUser = await this.userService.findOne({ filter: { email } });

    if (checkUser) throw new Error('User with email already exists');

    const hashedPassword = await bcrypt.hash(password, 12);
    const userId = await this.userService.create({
      name,
      email,
      role,
      password: hashedPassword,
      profileImage,
      phone,
    });

    // If the user is an employee, automatically create employee config
    if (role === Roles.EMPLOYEE) {
      try {
        await this.employeeConfigService.createForEmployee(userId.toString());
      } catch (error) {
        // Log the error but don't fail user creation
        console.error('Failed to create employee config:', error);
      }
    }

    return { message: `User created successfully` };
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

    return { message: `User created successfully` };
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

  @OpenAPI({})
  @Get('/employees')
  @ResponseSchema(FilterUserResponse)
  public async getAllEmployees(
    @QueryParams() queryParams: FilterQueryParams<User>,
  ) {
    const { limit, page, sort, filter, q } = plainToInstance(
      FilterQueryParams,
      queryParams,
    );

    const { data: employees, meta } = await this.userService.filter({
      limit,
      page,
      sort,
      filter,
      q,
      defaultFilter: { role: Roles.EMPLOYEE },
    });

    return { data: employees, meta };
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

  @OpenAPI({})
  @Get('/employees/:id')
  @ResponseSchema(FilterSingleUserResponse)
  public async getSingleEmployee(@Param('id') id: Ref<User>) {
    const employee = await this.userService.findOne({
      filter: {
        _id: id,
        role: Roles.EMPLOYEE,
      },
    });

    if (!employee) {
      throw new Error('Employee not found');
    }

    return { data: employee };
  }

  @OpenAPI({ summary: 'Update user publicly (no admin required)' })
  @Put('/public/:id')
  @ResponseSchema(FilterSingleUserResponse)
  public async updateUserPublic(
    @Param('id') id: Ref<User>,
    @Body() body: UpdateUserPublicBody,
  ) {
    const { name, email, profileImage, phone } = body;

    // Check if user exists and is of type USER (not admin or employee)
    const existingUser = await this.userService.findOne({
      filter: { _id: id },
    });
    if (!existingUser) {
      throw new Error('User not found');
    }

    if (existingUser.role !== Roles.USER) {
      throw new Error(
        'Only regular users can be updated through this endpoint',
      );
    }

    // Check if email is being changed and if new email already exists
    if (email && email !== existingUser.email) {
      const emailExists = await this.userService.findOne({ filter: { email } });
      if (emailExists) {
        throw new Error('User with this email already exists');
      }
    }

    const user = await this.userService.updateOneById(id, {
      name,
      email,
      profileImage,
      phone,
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
    const user = await this.userService.updateOneById(id, {
      name,
      role,
      profileImage,
      phone,
    });

    return { data: user };
  }

  @OpenAPI({ security: [{ bearerAuth: [] }] })
  @Authorized(Roles.ADMIN)
  @Delete('/:id')
  @ResponseSchema(FilterSingleUserResponse)
  public async deleteUser(@Param('id') id: Ref<User>) {
    // First, get the user to check their role
    const user = await this.userService.findOne({ filter: { _id: id } });

    if (!user) {
      throw new Error('User not found');
    }

    // If the user is an employee, check for future reservations and booked times
    if (user.role === Roles.EMPLOYEE) {
      const employeeIdStr = String(id);
      const now = new Date();

      // Proveri da li postoje buduće rezervacije sa ovim employee ID-jem
      const futureReservations = await this.reservationModel.countDocuments({
        employee: employeeIdStr,
        startDateTime: { $gt: now },
      });

      if (futureReservations > 0) {
        throw new Error(
          `Cannot delete employee: ${futureReservations} future reservation(s) exist with this employee ID`,
        );
      }

      // Proveri da li postoje budući booked-times sa ovim employee ID-jem
      const futureBookedTimes = await this.bookedTimeModel.countDocuments({
        employee: employeeIdStr,
        startDateTime: { $gt: now },
      });

      if (futureBookedTimes > 0) {
        throw new Error(
          `Cannot delete employee: ${futureBookedTimes} future booked time(s) exist with this employee ID`,
        );
      }

      // Ako nema budućih rezervacija ili booked-times, obriši employee config
      try {
        await this.employeeConfigService.deleteByEmployeeId(employeeIdStr);
      } catch (error) {
        // Log the error but don't fail user deletion if employee config doesn't exist
        console.warn('Employee config not found or already deleted:', error);
      }
    }

    // Delete the user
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

    // Check if user exists
    const user = await this.userService.findOne({ filter: { _id: userId } });
    if (!user) throw new Error('User not found');

    // Hash the new password
    const hashedPassword = await bcrypt.hash(newPassword, 12);

    // Update the password
    await this.userService.updateOneById(user._id, {
      password: hashedPassword,
    });

    return { message: 'Password updated successfully' };
  }
}
