import { deliverPending } from "../services/notification.service";

export async function notificationRetryJob() {
  const { sent, failed } = await deliverPending();
  if (sent || failed)
    console.log(`[notifications] sent ${sent}, failed ${failed}`);
}
