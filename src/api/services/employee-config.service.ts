import { Model } from 'mongoose';
import { HttpError } from 'routing-controllers';
import { Inject, Service } from 'typedi';

import { EmployeeConfig } from 'api/models/employee-config.model';
import { Roles, User } from 'api/models/user.model';
import { WorkingHours } from 'api/models/working-hours.model';
import { CRUD } from 'utils/models/CRUD';

@Service()
export class EmployeeConfigService extends CRUD<EmployeeConfig> {
  constructor(
    @Inject(EmployeeConfig.name)
    model: Model<EmployeeConfig>,
    @Inject(User.name)
    private userModel: Model<User>,
    @Inject(WorkingHours.name)
    private workingHoursModel: Model<WorkingHours>,
  ) {
    super(EmployeeConfig, model, {
      searchFields: [],
    });
  }

  /**
   * Create employee config when a new employee user is created
   */
  public async createForEmployee(
    employeeId: string,
    customSchedule?: any[],
    customExceptions?: any[],
    customFollowsSalonHours?: boolean,
  ): Promise<EmployeeConfig> {
    // Verify the user exists and is an employee
    const user = await this.userModel.findById(employeeId).lean();
    if (!user) {
      throw new HttpError(404, 'User not found');
    }
    if (user.role !== Roles.EMPLOYEE) {
      throw new HttpError(
        400,
        'User must have employee role to create employee config',
      );
    }

    // Check if config already exists
    const existing = await this.model.findOne({ employee: employeeId }).lean();
    if (existing) {
      throw new HttpError(400, 'Employee config already exists for this user');
    }

    // Get salon working hours for reference
    const salonHours = await this.workingHoursModel.findOne().lean();
    const salonHoursId = salonHours?._id;

    // Use custom schedule if provided, otherwise create default weekly schedule (5 days, 9-17)
    const weeklySchedule = customSchedule || [
      {
        day: 'monday',
        available: true,
        startMinutes: 9 * 60,
        endMinutes: 17 * 60,
      },
      {
        day: 'tuesday',
        available: true,
        startMinutes: 9 * 60,
        endMinutes: 17 * 60,
      },
      {
        day: 'wednesday',
        available: true,
        startMinutes: 9 * 60,
        endMinutes: 17 * 60,
      },
      {
        day: 'thursday',
        available: true,
        startMinutes: 9 * 60,
        endMinutes: 17 * 60,
      },
      {
        day: 'friday',
        available: true,
        startMinutes: 9 * 60,
        endMinutes: 17 * 60,
      },
      { day: 'saturday', available: false },
      { day: 'sunday', available: false },
    ];

    const config = await this.model.create({
      employee: employeeId,
      weeklySchedule,
      dateExceptions: customExceptions || [],
      salonWorkingHours: salonHoursId,
      followsSalonHours:
        customFollowsSalonHours !== undefined ? customFollowsSalonHours : true,
      employeeColor: '#5d4037', // Default brown color
      employeeColorForBlockedTime: '#7d6d5f', // Default mix between brown and gray
    });

    return config.toObject() as EmployeeConfig;
  }

  /**
   * Get employee config by employee user ID
   */
  public async getByEmployeeId(
    employeeId: string,
  ): Promise<EmployeeConfig | null> {
    // Ensure employeeId is properly converted to string
    const employeeIdStr = String(employeeId);

    return this.findOne({
      filter: { employee: employeeIdStr },
      populate: 'employee',
    });
  }

  /**
   * Update employee weekly schedule
   */
  public async updateSchedule(
    employeeId: string,
    weeklySchedule: any[],
  ): Promise<EmployeeConfig> {
    // Ensure employeeId is properly converted to string
    const employeeIdStr = String(employeeId);

    const config = await this.model
      .findOneAndUpdate(
        { employee: employeeIdStr },
        { weeklySchedule },
        { new: true, lean: true },
      )
      .orFail(new HttpError(404, 'Employee config not found'));

    return config as EmployeeConfig;
  }

  /**
   * Add date exception for employee
   */
  public async addDateException(
    employeeId: string,
    exception: any,
  ): Promise<EmployeeConfig> {
    // Ensure employeeId is properly converted to string
    const employeeIdStr = String(employeeId);

    const config = await this.model.findOne({ employee: employeeIdStr }).lean();
    if (!config) {
      throw new HttpError(404, 'Employee config not found');
    }

    const updated = await this.model.findByIdAndUpdate(
      config._id,
      { $push: { dateExceptions: exception } },
      { new: true, lean: true },
    );

    return updated as EmployeeConfig;
  }

  /**
   * Update date exception for employee
   */
  public async updateDateException(
    employeeId: string,
    date: string,
    exception: any,
  ): Promise<EmployeeConfig> {
    // Ensure employeeId is properly converted to string
    const employeeIdStr = String(employeeId);

    const targetDate = new Date(date);
    const config = await this.model.findOne({ employee: employeeIdStr }).lean();
    if (!config) {
      throw new HttpError(404, 'Employee config not found');
    }

    // Remove existing exception for this date and add new one
    const others = config.dateExceptions.filter(
      (e) => new Date(e.date).toDateString() !== targetDate.toDateString(),
    );

    const updated = await this.model.findByIdAndUpdate(
      config._id,
      { dateExceptions: [...others, exception] },
      { new: true, lean: true },
    );

    return updated as EmployeeConfig;
  }

  /**
   * Remove date exception for employee
   */
  public async removeDateException(
    employeeId: string,
    date: string,
  ): Promise<EmployeeConfig> {
    // Ensure employeeId is properly converted to string
    const employeeIdStr = String(employeeId);

    const targetDate = new Date(date);
    const config = await this.model.findOne({ employee: employeeIdStr }).lean();
    if (!config) {
      throw new HttpError(404, 'Employee config not found');
    }

    const filtered = config.dateExceptions.filter(
      (e) => new Date(e.date).toDateString() !== targetDate.toDateString(),
    );

    const updated = await this.model.findByIdAndUpdate(
      config._id,
      { dateExceptions: filtered },
      { new: true, lean: true },
    );

    return updated as EmployeeConfig;
  }

  /**
   * Get all employee configs with populated employee data
   */
  public async getAllWithEmployees(): Promise<EmployeeConfig[]> {
    return this.find({
      populate: 'employee',
    });
  }

  /**
   * Delete employee config by employee user ID
   */
  public async deleteByEmployeeId(employeeId: string): Promise<void> {
    // Ensure employeeId is properly converted to string
    const employeeIdStr = String(employeeId);

    const result = await this.model.deleteOne({ employee: employeeIdStr });

    if (result.deletedCount === 0) {
      throw new HttpError(404, 'Employee config not found');
    }
  }
}
