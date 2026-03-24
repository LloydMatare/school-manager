import { db } from "@/lib/db";
import { attendances } from "@/lib/schema";
import { and, eq, gte } from "drizzle-orm";

const StudentAttendanceCard = async ({ id }: { id: string }) => {
  const attendance = await db
    .select()
    .from(attendances)
    .where(
      and(
        eq(attendances.studentId, id),
        gte(attendances.date, new Date(new Date().getFullYear(), 0, 1))
      )
    );

  const totalDays = attendance.length;
  const presentDays = attendance.filter((day) => day.present).length;
  const percentage = (presentDays / totalDays) * 100;
  return (
    <div className="">
      <h1 className="text-xl font-semibold">{percentage || "-"}%</h1>
      <span className="text-sm text-gray-400">Attendance</span>
    </div>
  );
};

export default StudentAttendanceCard;
