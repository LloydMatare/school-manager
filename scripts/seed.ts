import "dotenv/config";
import { db } from "../src/lib/db";
import {
  announcements,
  assignments,
  attendances,
  classes,
  exams,
  events,
  fees,
  grades,
  lessons,
  parents,
  results,
  students,
  subjects,
  teacherClasses,
  teacherSubjects,
  teachers,
  users,
} from "../src/lib/schema";
import { and, eq, inArray } from "drizzle-orm";

async function ensureGrade(level: number, description?: string) {
  const existing = await db.query.grades.findFirst({
    where: eq(grades.level, level),
  });
  if (existing) return existing;

  const [row] = await db
    .insert(grades)
    .values({ level, description: description ?? null })
    .returning();
  return row;
}

async function ensureSubject(name: string, description?: string) {
  const existing = await db.query.subjects.findFirst({
    where: eq(subjects.name, name),
  });
  if (existing) return existing;

  const [row] = await db
    .insert(subjects)
    .values({ name, description: description ?? null })
    .returning();
  return row;
}

async function ensureTeacher(opts: {
  clerkId: string;
  username: string;
  name: string;
  surname: string;
  email?: string;
  phone?: string;
  address: string;
  sex: "MALE" | "FEMALE";
}) {
  const existing = await db.query.teachers.findFirst({
    where: eq(teachers.username, opts.username),
  });
  if (existing) return existing;

  const [row] = await db
    .insert(teachers)
    .values({
      clerkId: opts.clerkId,
      username: opts.username,
      name: opts.name,
      surname: opts.surname,
      email: opts.email ?? null,
      phone: opts.phone ?? null,
      address: opts.address,
      sex: opts.sex,
      birthday: new Date("1990-01-01T00:00:00.000Z"),
    })
    .returning();
  return row;
}

async function ensureParent(opts: {
  clerkId: string;
  username: string;
  name: string;
  surname: string;
  email?: string;
  phone: string;
  address: string;
}) {
  const existing = await db.query.parents.findFirst({
    where: eq(parents.username, opts.username),
  });
  if (existing) return existing;

  const [row] = await db
    .insert(parents)
    .values({
      clerkId: opts.clerkId,
      username: opts.username,
      name: opts.name,
      surname: opts.surname,
      email: opts.email ?? null,
      phone: opts.phone,
      address: opts.address,
      bloodType: null,
    })
    .returning();
  return row;
}

async function ensureClass(opts: {
  name: string;
  capacity: number;
  gradeId: string;
  supervisorId?: string | null;
}) {
  const existing = await db.query.classes.findFirst({
    where: eq(classes.name, opts.name),
  });
  if (existing) return existing;

  const [row] = await db
    .insert(classes)
    .values({
      name: opts.name,
      capacity: opts.capacity,
      gradeId: opts.gradeId,
      supervisorId: opts.supervisorId ?? null,
      description: null,
    })
    .returning();
  return row;
}

async function ensureStudent(opts: {
  clerkId: string;
  username: string;
  name: string;
  surname: string;
  email?: string;
  phone?: string;
  address: string;
  sex: "MALE" | "FEMALE";
  parentId: string;
  classId: string;
  gradeId: string;
}) {
  const existing = await db.query.students.findFirst({
    where: eq(students.username, opts.username),
  });
  if (existing) return existing;

  const [row] = await db
    .insert(students)
    .values({
      clerkId: opts.clerkId,
      username: opts.username,
      name: opts.name,
      surname: opts.surname,
      email: opts.email ?? null,
      phone: opts.phone ?? null,
      address: opts.address,
      img: null,
      bloodType: null,
      sex: opts.sex,
      parentId: opts.parentId,
      classId: opts.classId,
      gradeId: opts.gradeId,
      birthday: new Date("2011-05-10T00:00:00.000Z"),
    })
    .returning();
  return row;
}

async function ensureUser(opts: {
  clerkId: string;
  username: string;
  name: string;
  surname: string;
  email?: string;
  role: "ADMIN" | "TEACHER" | "STUDENT" | "PARENT";
}) {
  const existing = await db.query.users.findFirst({
    where: eq(users.username, opts.username),
  });
  if (existing) return existing;

  const [row] = await db
    .insert(users)
    .values({
      clerkId: opts.clerkId,
      username: opts.username,
      name: opts.name,
      surname: opts.surname,
      email: opts.email ?? null,
      role: opts.role,
    })
    .returning();
  return row;
}

async function main() {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is required to run the seed.");
  }

  const scope = (process.env.SEED_SCOPE || "full").toLowerCase();
  // scope:
  // - "core": grades, classes, teachers, parents, students, lessons, subjects, teacher links
  // - "full": everything (core + exams/assignments/results/attendance/events/fees/announcements)

  const grade1 = await ensureGrade(1, "Primary grade 1");
  const grade2 = await ensureGrade(2, "Primary grade 2");

  const math = await ensureSubject("Mathematics", "Numbers and problem solving");
  const eng = await ensureSubject("English", "Reading and writing");

  const t1 = await ensureTeacher({
    clerkId: "seed_teacher_1",
    username: "t.jones",
    name: "Tom",
    surname: "Jones",
    email: "tom.jones@example.com",
    phone: "+15550000001",
    address: "1 School Road",
    sex: "MALE",
  });
  const t2 = await ensureTeacher({
    clerkId: "seed_teacher_2",
    username: "s.moyo",
    name: "Sarah",
    surname: "Moyo",
    email: "sarah.moyo@example.com",
    phone: "+15550000002",
    address: "2 School Road",
    sex: "FEMALE",
  });

  const c1 = await ensureClass({
    name: "Grade 1A",
    capacity: 30,
    gradeId: grade1.id,
    supervisorId: t1.id,
  });
  const c2 = await ensureClass({
    name: "Grade 2A",
    capacity: 30,
    gradeId: grade2.id,
    supervisorId: t2.id,
  });

  // Teacher-class and teacher-subject links (idempotent-ish by checking existing pairs)
  const existingTC = await db.query.teacherClasses.findMany({
    where: inArray(teacherClasses.teacherId, [t1.id, t2.id]),
  });
  const tcPairs = new Set(existingTC.map((r) => `${r.teacherId}:${r.classId}`));
  const tcToInsert = [
    { teacherId: t1.id, classId: c1.id },
    { teacherId: t2.id, classId: c2.id },
  ].filter((p) => !tcPairs.has(`${p.teacherId}:${p.classId}`));
  if (tcToInsert.length) await db.insert(teacherClasses).values(tcToInsert);

  const existingTS = await db.query.teacherSubjects.findMany({
    where: inArray(teacherSubjects.teacherId, [t1.id, t2.id]),
  });
  const tsPairs = new Set(existingTS.map((r) => `${r.teacherId}:${r.subjectId}`));
  const tsToInsert = [
    { teacherId: t1.id, subjectId: math.id },
    { teacherId: t1.id, subjectId: eng.id },
    { teacherId: t2.id, subjectId: math.id },
    { teacherId: t2.id, subjectId: eng.id },
  ].filter((p) => !tsPairs.has(`${p.teacherId}:${p.subjectId}`));
  if (tsToInsert.length) await db.insert(teacherSubjects).values(tsToInsert);

  const p1 = await ensureParent({
    clerkId: "seed_parent_1",
    username: "p.smith",
    name: "Pat",
    surname: "Smith",
    email: "pat.smith@example.com",
    phone: "+15550000010",
    address: "10 Parent Street",
  });

  const s1 = await ensureStudent({
    clerkId: "seed_student_1",
    username: "stu.alex",
    name: "Alex",
    surname: "Smith",
    email: "alex.smith@example.com",
    address: "10 Parent Street",
    sex: "MALE",
    parentId: p1.id,
    classId: c1.id,
    gradeId: grade1.id,
  });
  const s2 = await ensureStudent({
    clerkId: "seed_student_2",
    username: "stu.bella",
    name: "Bella",
    surname: "Smith",
    email: "bella.smith@example.com",
    address: "10 Parent Street",
    sex: "FEMALE",
    parentId: p1.id,
    classId: c2.id,
    gradeId: grade2.id,
  });

  // Lessons (create if missing by composite key: class+teacher+subject+day+startTime)
  const monday9 = new Date("2026-03-23T09:00:00.000Z");
  const monday10 = new Date("2026-03-23T10:00:00.000Z");
  const tuesday9 = new Date("2026-03-24T09:00:00.000Z");
  const tuesday10 = new Date("2026-03-24T10:00:00.000Z");

  async function ensureLesson(opts: {
    name: string;
    day: "MONDAY" | "TUESDAY" | "WEDNESDAY" | "THURSDAY" | "FRIDAY";
    startTime: Date;
    endTime: Date;
    classId: string;
    teacherId: string;
    subjectId: string;
  }) {
    const existing = await db.query.lessons.findFirst({
      where: and(
        eq(lessons.classId, opts.classId),
        eq(lessons.teacherId, opts.teacherId),
        eq(lessons.subjectId, opts.subjectId),
        eq(lessons.day, opts.day),
        eq(lessons.startTime, opts.startTime)
      ),
    });
    if (existing) return existing;
    const [row] = await db.insert(lessons).values(opts).returning();
    return row;
  }

  const l1 = await ensureLesson({
    name: "Math 1A",
    day: "MONDAY",
    startTime: monday9,
    endTime: monday10,
    classId: c1.id,
    teacherId: t1.id,
    subjectId: math.id,
  });
  const l2 = await ensureLesson({
    name: "English 1A",
    day: "TUESDAY",
    startTime: tuesday9,
    endTime: tuesday10,
    classId: c1.id,
    teacherId: t1.id,
    subjectId: eng.id,
  });
  const l3 = await ensureLesson({
    name: "Math 2A",
    day: "MONDAY",
    startTime: monday9,
    endTime: monday10,
    classId: c2.id,
    teacherId: t2.id,
    subjectId: math.id,
  });

  if (scope === "core") {
    console.log('Seed complete (core). Set SEED_SCOPE="full" for assessments/results/fees/etc.');
    return;
  }

  // Exams + Assignments
  const existingExam = await db.query.exams.findFirst({
    where: and(eq(exams.lessonId, l1.id), eq(exams.title, "Math Quiz 1")),
  });
  const exam1 =
    existingExam ??
    (
      await db
        .insert(exams)
        .values({
          title: "Math Quiz 1",
          startTime: new Date("2026-03-25T08:00:00.000Z"),
          endTime: new Date("2026-03-25T09:00:00.000Z"),
          lessonId: l1.id,
        })
        .returning()
    )[0];

  const existingAssignment = await db.query.assignments.findFirst({
    where: and(eq(assignments.lessonId, l2.id), eq(assignments.title, "Reading Worksheet")),
  });
  const asg1 =
    existingAssignment ??
    (
      await db
        .insert(assignments)
        .values({
          title: "Reading Worksheet",
          startDate: new Date("2026-03-24T00:00:00.000Z"),
          dueDate: new Date("2026-03-28T00:00:00.000Z"),
          lessonId: l2.id,
        })
        .returning()
    )[0];

  // Results
  const existingResultExam = await db.query.results.findFirst({
    where: and(eq(results.studentId, s1.id), eq(results.examId, exam1.id)),
  });
  if (!existingResultExam) {
    await db.insert(results).values({
      studentId: s1.id,
      examId: exam1.id,
      score: 78,
      feedback: "Good effort, keep practicing.",
      submittedAt: new Date("2026-03-25T09:05:00.000Z"),
    });
  }

  const existingResultAsg = await db.query.results.findFirst({
    where: and(eq(results.studentId, s1.id), eq(results.assignmentId, asg1.id)),
  });
  if (!existingResultAsg) {
    await db.insert(results).values({
      studentId: s1.id,
      assignmentId: asg1.id,
      score: 92,
      feedback: "Excellent work!",
      submittedAt: new Date("2026-03-27T12:00:00.000Z"),
    });
  }

  // Attendance
  const existingAttendance = await db.query.attendances.findFirst({
    where: and(eq(attendances.studentId, s1.id), eq(attendances.lessonId, l1.id)),
  });
  if (!existingAttendance) {
    await db.insert(attendances).values({
      studentId: s1.id,
      lessonId: l1.id,
      date: new Date("2026-03-23T09:00:00.000Z"),
      present: true,
    });
  }

  // Events
  const existingEvent = await db.query.events.findFirst({
    where: and(eq(events.title, "Parent Meeting"), eq(events.classId, c1.id)),
  });
  if (!existingEvent) {
    await db.insert(events).values({
      title: "Parent Meeting",
      description: "Class meeting with the supervisor.",
      startTime: new Date("2026-03-26T15:00:00.000Z"),
      endTime: new Date("2026-03-26T16:00:00.000Z"),
      classId: c1.id,
    });
  }

  // Fees: class-level and student-level
  const existingFeeClass = await db.query.fees.findFirst({
    where: and(eq(fees.title, "Term Fee"), eq(fees.classId, c1.id)),
  });
  if (!existingFeeClass) {
    await db.insert(fees).values({
      title: "Term Fee",
      amount: 200,
      dueDate: new Date("2026-04-05T00:00:00.000Z"),
      paid: false,
      description: "School term fee",
      paymentMethod: null,
      classId: c1.id,
      studentId: null,
    });
  }

  const existingFeeStudent = await db.query.fees.findFirst({
    where: and(eq(fees.title, "Book Fee"), eq(fees.studentId, s1.id)),
  });
  if (!existingFeeStudent) {
    await db.insert(fees).values({
      title: "Book Fee",
      amount: 25,
      dueDate: new Date("2026-03-30T00:00:00.000Z"),
      paid: false,
      description: "Workbook for English class",
      paymentMethod: null,
      classId: null,
      studentId: s1.id,
    });
  }

  // Announcements
  const adminUser = await ensureUser({
    clerkId: "seed_admin_1",
    username: "admin.seed",
    name: "Seed",
    surname: "Admin",
    email: "admin.seed@example.com",
    role: "ADMIN",
  });

  const existingAnnouncement = await db.query.announcements.findFirst({
    where: and(eq(announcements.title, "Welcome"), eq(announcements.classId, c1.id)),
  });
  if (!existingAnnouncement) {
    await db.insert(announcements).values({
      title: "Welcome",
      description: "Welcome to the new term. Check your lessons and assignments online.",
      date: new Date("2026-03-24T00:00:00.000Z"),
      classId: c1.id,
      priority: "normal",
      authorId: adminUser.id,
    });
  }

  console.log("Seed complete.");
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
