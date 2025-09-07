import { Model } from 'mongoose';
import { Inject, Service } from 'typedi';

import { CRUD } from 'utils/models/CRUD';
import { WorkingHoursConfig } from 'api/models/workingHoursConfig.model';

@Service()
export class WorkingHoursConfigService extends CRUD<WorkingHoursConfig> {
  constructor(
    @Inject(WorkingHoursConfig.name) // token = naziv modela
    workingHoursModal: Model<WorkingHoursConfig>,
  ) {
    super(WorkingHoursConfig, workingHoursModal, {
      searchFields: ['workingDays', 'exceptions'],
    });
  }
}
