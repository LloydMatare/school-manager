import { db } from "@/lib/db";
import { lessons } from "@/lib/schema";
import BigCalendar from "./BigCalender";
import { adjustScheduleToCurrentWeek } from "@/lib/utils";
import { eq } from "drizzle-orm";

const BigCalendarContainer = async ({
  type,
  id,
}: {
  type: "teacherId" | "classId";
  id: string | number;
}) => {
  const dataRes = await db
    .select({
      name: lessons.name,
      startTime: lessons.startTime,
      endTime: lessons.endTime,
    })
    .from(lessons)
    .where(
      type === "teacherId"
        ? eq(lessons.teacherId, String(id))
        : eq(lessons.classId, String(id))
    );

  const data = dataRes.map((lesson) => ({
    title: lesson.name,
    start: new Date(lesson.startTime),
    end: new Date(lesson.endTime),
  }));

  const schedule = adjustScheduleToCurrentWeek(data);

  return (
    <div className="">
      <BigCalendar data={schedule} />
    </div>
  );
};

export default BigCalendarContainer;
