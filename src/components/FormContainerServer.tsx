// components/FormContainerServer.tsx
import FormContainer from "./FormContainer";
import { db } from "@/lib/db";
import {
  assignments,
  classes,
  exams,
  grades,
  lessons,
  parents,
  students,
  subjects,
  teacherClasses,
  teacherSubjects,
  teachers,
} from "@/lib/schema";
import { auth } from "@clerk/nextjs/server";
import { eq, inArray, or } from "drizzle-orm";
import { getCurrentUserRole } from "@/lib/auth";

export type FormContainerProps = {
  table:
    | "teacher"
    | "student"
    | "parent"
    | "subject"
    | "class"
    | "lesson"
    | "exam"
    | "assignment"
    | "result"
    | "grade"
    | "attendance"
    | "event"
    | "announcement"
    | "message";
  type: "create" | "update" | "delete";
  data?: any;
  id?: number | string;
};

const FormContainerServer = async ({
  table,
  type,
  data,
  id,
}: FormContainerProps) => {
  let relatedData = {};

  const { userId } = auth();
  const role = await getCurrentUserRole();
  const currentUserId = userId;

  // Fetch related data based on the table type
  if (type !== "delete") {
    switch (table) {
      case "subject": {
        const subjectTeachers = await db
          .select({ id: teachers.id, name: teachers.name, surname: teachers.surname })
          .from(teachers);
        relatedData = { teachers: subjectTeachers };
        break;
      }

      case "class": {
        const classGrades = await db
          .select({ id: grades.id, level: grades.level })
          .from(grades);
        const classTeachers = await db
          .select({ id: teachers.id, name: teachers.name, surname: teachers.surname })
          .from(teachers);
        relatedData = { teachers: classTeachers, grades: classGrades };
        break;
      }
      case "teacher": {
        const teacherSubjects = await db
          .select({ id: subjects.id, name: subjects.name })
          .from(subjects);
        relatedData = { subjects: teacherSubjects };
        break;
      }
      case "student": {
        const studentGrades = await db
          .select({ id: grades.id, level: grades.level })
          .from(grades);
        const studentClasses = await db.query.classes.findMany({
          with: {
            students: { columns: { id: true } },
          },
        });
        const studentParents = await db
          .select({ id: parents.id, name: parents.name, surname: parents.surname })
          .from(parents);
        const classesWithCounts = studentClasses.map((classItem) => ({
          ...classItem,
          _count: { students: classItem.students?.length ?? 0 },
        }));

        relatedData = {
          classes: classesWithCounts,
          grades: studentGrades,
          parents: studentParents,
        };
        break;
      }
      case "exam": {
        const teacher =
          role === "teacher"
            ? await db.query.teachers.findFirst({
                where: eq(teachers.clerkId, currentUserId!),
              })
            : null;
        const lessonsQuery = db
          .select({ id: lessons.id, name: lessons.name })
          .from(lessons);
        const lessonsData = teacher
          ? await lessonsQuery.where(eq(lessons.teacherId, teacher.id))
          : await lessonsQuery;
        relatedData = { lessons: lessonsData };
        break;
      }
      case "assignment": {
        const teacher =
          role === "teacher"
            ? await db.query.teachers.findFirst({
                where: eq(teachers.clerkId, currentUserId!),
              })
            : null;
        const assignmentLessonsQuery = db
          .select({ id: lessons.id, name: lessons.name })
          .from(lessons);
        const assignmentLessons = teacher
          ? await assignmentLessonsQuery.where(eq(lessons.teacherId, teacher.id))
          : await assignmentLessonsQuery;
        relatedData = { lessons: assignmentLessons };
        break;
      }
      case "result": {
        const studentsData = await db
          .select({ id: students.id, name: students.name, surname: students.surname })
          .from(students);
        const examsData = await db
          .select({ id: exams.id, title: exams.title })
          .from(exams);
        const assignmentsData = await db
          .select({ id: assignments.id, title: assignments.title })
          .from(assignments);
        relatedData = { students: studentsData, exams: examsData, assignments: assignmentsData };
        break;
      }
      case "lesson": {
        const teacher =
          role === "teacher" && currentUserId
            ? await db.query.teachers.findFirst({
                where: eq(teachers.clerkId, currentUserId),
                columns: { id: true, name: true, surname: true },
              })
            : null;

        const lessonSubjects = teacher
          ? await db
              .select({ id: subjects.id, name: subjects.name })
              .from(subjects)
              .leftJoin(teacherSubjects, eq(teacherSubjects.subjectId, subjects.id))
              .where(eq(teacherSubjects.teacherId, teacher.id))
          : await db.select({ id: subjects.id, name: subjects.name }).from(subjects);

        const lessonClasses = teacher
          ? await db
              .select({ id: classes.id, name: classes.name })
              .from(classes)
              .leftJoin(teacherClasses, eq(teacherClasses.classId, classes.id))
              .where(
                or(
                  eq(classes.supervisorId, teacher.id),
                  eq(teacherClasses.teacherId, teacher.id)
                )
              )
          : await db.select({ id: classes.id, name: classes.name }).from(classes);

        const lessonTeachers = teacher
          ? [{ id: teacher.id, name: teacher.name, surname: teacher.surname }]
          : await db
              .select({
                id: teachers.id,
                name: teachers.name,
                surname: teachers.surname,
              })
              .from(teachers);
        relatedData = {
          subjects: lessonSubjects,
          classes: lessonClasses,
          teachers: lessonTeachers,
        };
        break;
      }
      case "attendance": {
        const teacher =
          role === "teacher"
            ? await db.query.teachers.findFirst({
                where: eq(teachers.clerkId, currentUserId!),
              })
            : null;
        const attendanceLessonsQuery = db
          .select({ id: lessons.id, name: lessons.name })
          .from(lessons);
        const attendanceLessons = teacher
          ? await attendanceLessonsQuery.where(
              eq(lessons.teacherId, teacher.id)
            )
          : await attendanceLessonsQuery;
        let allowedClassIds: string[] | null = null;
        if (teacher) {
          const supervised = await db
            .select({ id: classes.id })
            .from(classes)
            .where(eq(classes.supervisorId, teacher.id));
          const taught = await db
            .select({ classId: lessons.classId })
            .from(lessons)
            .where(eq(lessons.teacherId, teacher.id));
          const idSet = new Set<string>([
            ...supervised.map((r) => r.id),
            ...(taught.map((r) => r.classId).filter(Boolean) as string[]),
          ]);
          allowedClassIds = Array.from(idSet);
        }

        const attendanceStudents = teacher
          ? allowedClassIds && allowedClassIds.length > 0
            ? await db
                .select({
                  id: students.id,
                  name: students.name,
                  surname: students.surname,
                })
                .from(students)
                .where(inArray(students.classId, allowedClassIds))
            : []
          : await db
              .select({ id: students.id, name: students.name, surname: students.surname })
              .from(students);
        relatedData = {
          lessons: attendanceLessons,
          students: attendanceStudents,
        };
        break;
      }
      case "event": {
        const eventClasses = await db
          .select({ id: classes.id, name: classes.name })
          .from(classes);
        relatedData = { classes: eventClasses };
        break;
      }
      case "announcement": {
        const announcementClasses = await db
          .select({ id: classes.id, name: classes.name })
          .from(classes);
        relatedData = { classes: announcementClasses };
        break;
      }
      case "message": {
        const messageClasses = await db
          .select({ id: classes.id, name: classes.name })
          .from(classes);
        relatedData = { classes: messageClasses };
        break;
      }
      case "parent": {
        const allStudents = await db
          .select({ id: students.id, name: students.name, surname: students.surname })
          .from(students);
        if (type === "update" && id) {
          const parent = await db.query.parents.findFirst({
            where: eq(parents.id, String(id)),
            with: { students: true },
          });
          relatedData = { students: allStudents, parentData: parent };
        } else {
          relatedData = { students: allStudents };
        }
        break;
      }
    }
  }

  const serializedRelatedData = JSON.parse(
    JSON.stringify(relatedData, (key, value) => {
      if (typeof value === "bigint") return value.toString();
      if (value instanceof Date) return value.toISOString();
      return value;
    })
  );

  // console.log("FormContainerServer fetched relatedData:", relatedData);
  // console.log("SerializedRelatedData:", serializedRelatedData);

  return (
    <FormContainer
      table={table}
      type={type}
      data={data}
      id={id}
      relatedData={serializedRelatedData}
    />
  );
};

export default FormContainerServer;
