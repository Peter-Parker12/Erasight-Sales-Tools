// Run manually or from cron on the VPS: `npm run sync:courses`
import { syncCourses } from "../lib/twenty";
import { db } from "../lib/db";

syncCourses()
  .then((count) => console.log(`Synced ${count} course(s) from Twenty`))
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
