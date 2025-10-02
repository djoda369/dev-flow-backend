import { Model } from 'mongoose';
import { Inject, Service } from 'typedi';

import { WorkingHours } from 'api/models/working-hours.model';
import { CRUD } from 'utils/models/CRUD';

@Service()
export class WorkingHoursService extends CRUD<WorkingHours> {
  constructor(
    @Inject(WorkingHours.name)
    model: Model<WorkingHours>,
  ) {
    super(WorkingHours, model, {
      searchFields: [],
    });
  }

  // Ensure single document exists; create if missing
  public async getOrCreate(): Promise<WorkingHours> {
    const existing = await this.model.findOne().lean();
    if (existing) return existing as unknown as WorkingHours;

    const defaultWeek = [
      { day: 'monday', open: true, openMinutes: 9 * 60, closeMinutes: 17 * 60 },
      {
        day: 'tuesday',
        open: true,
        openMinutes: 9 * 60,
        closeMinutes: 17 * 60,
      },
      {
        day: 'wednesday',
        open: true,
        openMinutes: 9 * 60,
        closeMinutes: 17 * 60,
      },
      {
        day: 'thursday',
        open: true,
        openMinutes: 9 * 60,
        closeMinutes: 17 * 60,
      },
      { day: 'friday', open: true, openMinutes: 9 * 60, closeMinutes: 17 * 60 },
      { day: 'saturday', open: false },
      { day: 'sunday', open: false },
    ];

    const created = await this.model.create({
      week: defaultWeek,
      exceptions: [],
    });
    return created.toObject() as unknown as WorkingHours;
  }
}
