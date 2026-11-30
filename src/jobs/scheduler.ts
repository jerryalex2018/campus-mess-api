import { notificationRetryJob } from "./notification-retry.job";
import { overdueSignupsJob } from "./overdue-signups.job";

function every(ms: number, fn: () => Promise<void>, name: string) {
  const run = async () => {
    try {
      await fn();
    } catch (err) {
      console.error(`[job:${name}] failed`, err);
    }
  };
  setInterval(run, ms);
}

export function startJobs() {
  every(15 * 60_000, overdueSignupsJob, "overdue-signups");
  every(2 * 60_000, notificationRetryJob, "notification-retry");
}
