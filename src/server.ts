import { createApp } from "./app";
import { env } from "./config/env";
import { startJobs } from "./jobs/scheduler";

createApp().listen(env.PORT, () => {
  console.log(`API listening on http://localhost:${env.PORT}`);
  startJobs();
});
