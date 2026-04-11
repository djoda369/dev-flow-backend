import { Ref } from '@typegoose/typegoose';
import {
  Authorized,
  CurrentUser,
  Get,
  JsonController,
  Param,
  Put,
  QueryParam,
} from 'routing-controllers';
import { OpenAPI, ResponseSchema } from 'routing-controllers-openapi';

import { Notification } from 'api/models/notification.model';
import { Roles, User } from 'api/models/user.model';
import { NotificationService } from 'api/services/notification.service';
import {
  FilterNotificationListResponse,
  FilterSingleNotificationResponse,
} from 'api/types/notification.types';

@JsonController('/notification')
export class NotificationController {
  constructor(private notificationService: NotificationService) {}

  /**
   * Dohvata notifikacije za trenutno ulogovanog korisnika
   * Query param: onlyUnread (optional) - vraća samo nepročitane notifikacije
   */
  @OpenAPI({
    summary: 'Get notifications for current user',
    security: [{ bearerAuth: [] }],
  })
  @Authorized([Roles.ADMIN, Roles.EMPLOYEE])
  @Get('/')
  @ResponseSchema(FilterNotificationListResponse)
  public async getNotifications(
    @CurrentUser() user: User,
    @QueryParam('onlyUnread') onlyUnread?: string,
    @QueryParam('page') page = 1,
    @QueryParam('limit') limit = 15,
  ) {
    const onlyUnreadBool = onlyUnread === 'true' || onlyUnread === '1';
    const { data, meta } = await this.notificationService.getUserNotifications(
      user._id,
      onlyUnreadBool,
      page,
      limit,
    );

    return { data, meta };
  }

  /**
   * Obeležava pojedinačnu notifikaciju kao pročitanu
   */
  @OpenAPI({
    summary: 'Mark notification as read',
    security: [{ bearerAuth: [] }],
  })
  @Authorized([Roles.ADMIN, Roles.EMPLOYEE])
  @Put('/:id/read')
  @ResponseSchema(FilterSingleNotificationResponse)
  public async markAsRead(
    @CurrentUser() user: User,
    @Param('id') id: Ref<Notification>,
  ) {
    // Prvo proveravamo da li notifikacija pripada trenutnom korisniku
    const notification = await this.notificationService.findOne({
      filter: { _id: id, recipient: user._id },
    });

    if (!notification) {
      throw new Error('Notification not found or does not belong to you');
    }

    // Obeležavamo kao pročitano
    await this.notificationService.markAsRead(id);

    // Vraćamo ažuriranu notifikaciju
    const updatedNotification = await this.notificationService.findOne({
      filter: { _id: id },
      populate: 'reservation',
    });

    return { data: updatedNotification };
  }

  /**
   * Obeležava sve notifikacije korisnika kao pročitane
   */
  @OpenAPI({
    summary: 'Mark all notifications as read',
    security: [{ bearerAuth: [] }],
  })
  @Authorized([Roles.ADMIN, Roles.EMPLOYEE])
  @Put('/read-all')
  public async markAllAsRead(@CurrentUser() user: User) {
    await this.notificationService.markAllAsRead(user._id);

    return { message: 'All notifications marked as read' };
  }

  /**
   * Dohvata pojedinačnu notifikaciju
   */
  @OpenAPI({
    summary: 'Get single notification',
    security: [{ bearerAuth: [] }],
  })
  @Authorized([Roles.ADMIN, Roles.EMPLOYEE])
  @Get('/:id')
  @ResponseSchema(FilterSingleNotificationResponse)
  public async getSingleNotification(
    @CurrentUser() user: User,
    @Param('id') id: Ref<Notification>,
  ) {
    const notification = await this.notificationService.findOne({
      filter: { _id: id, recipient: user._id },
      populate: 'reservation',
    });

    if (!notification) {
      throw new Error('Notification not found or does not belong to you');
    }

    return { data: notification };
  }
}
