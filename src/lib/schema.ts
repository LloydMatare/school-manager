import {
  boolean,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

export const feeStatusEnum = pgEnum("fee_status", [
  "PENDING",
  "PAID",
  "PARTIAL",
]);
export const senderTypeEnum = pgEnum("sender_type", [
  "TEACHER",
  "STUDENT",
  "PARENT",
  "ADMIN",
]);
export const receiverTypeEnum = pgEnum("receiver_type", [
  "TEACHER",
  "STUDENT",
  "PARENT",
  "ADMIN",
]);
export const userRoleEnum = pgEnum("user_role", [
  "ADMIN",
  "TEACHER",
  "STUDENT",
  "PARENT",
]);
export const userSexEnum = pgEnum("user_sex", ["MALE", "FEMALE"]);
export const dayEnum = pgEnum("day", [
  "MONDAY",
  "TUESDAY",
  "WEDNESDAY",
  "THURSDAY",
  "FRIDAY",
]);

export const admins = pgTable("admins", {
  id: uuid("id").primaryKey().defaultRandom(),
  username: text("username").notNull().unique(),
});

export const parents = pgTable("parents", {
  id: uuid("id").primaryKey().defaultRandom(),
  clerkId: text("clerk_id").notNull().unique(),
  username: text("username").notNull().unique(),
  name: text("name").notNull(),
  surname: text("surname").notNull(),
  email: text("email").unique(),
  phone: text("phone").notNull().unique(),
  address: text("address").notNull(),
  bloodType: text("blood_type"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const grades = pgTable("grades", {
  id: uuid("id").primaryKey().defaultRandom(),
  level: integer("level").notNull().unique(),
  description: text("description"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const teachers = pgTable("teachers", {
  id: uuid("id").primaryKey().defaultRandom(),
  clerkId: text("clerk_id").notNull().unique(),
  username: text("username").notNull().unique(),
  name: text("name").notNull(),
  surname: text("surname").notNull(),
  email: text("email").unique(),
  phone: text("phone").unique(),
  address: text("address").notNull(),
  img: text("img"),
  description: text("description"),
  bloodType: text("blood_type"),
  sex: userSexEnum("sex").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  birthday: timestamp("birthday", { withTimezone: true }).notNull(),
});

export const classes = pgTable("classes", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull().unique(),
  capacity: integer("capacity").notNull(),
  description: text("description"),
  supervisorId: uuid("supervisor_id").references(() => teachers.id),
  gradeId: uuid("grade_id")
    .notNull()
    .references(() => grades.id),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const students = pgTable("students", {
  id: uuid("id").primaryKey().defaultRandom(),
  clerkId: text("clerk_id").notNull().unique(),
  username: text("username").notNull().unique(),
  name: text("name").notNull(),
  surname: text("surname").notNull(),
  email: text("email").unique(),
  phone: text("phone").unique(),
  address: text("address").notNull(),
  img: text("img"),
  bloodType: text("blood_type"),
  sex: userSexEnum("sex").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  parentId: uuid("parent_id")
    .notNull()
    .references(() => parents.id),
  classId: uuid("class_id")
    .notNull()
    .references(() => classes.id),
  gradeId: uuid("grade_id")
    .notNull()
    .references(() => grades.id),
  birthday: timestamp("birthday", { withTimezone: true }).notNull(),
});

export const subjects = pgTable("subjects", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull().unique(),
  description: text("description"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const teacherSubjects = pgTable(
  "teacher_subjects",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    teacherId: uuid("teacher_id")
      .notNull()
      .references(() => teachers.id),
    subjectId: uuid("subject_id")
      .notNull()
      .references(() => subjects.id),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    teacherSubjectUnique: uniqueIndex("teacher_subject_unique").on(
      table.teacherId,
      table.subjectId
    ),
  })
);

export const teacherClasses = pgTable(
  "teacher_classes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    teacherId: uuid("teacher_id")
      .notNull()
      .references(() => teachers.id),
    classId: uuid("class_id")
      .notNull()
      .references(() => classes.id),
  },
  (table) => ({
    teacherClassUnique: uniqueIndex("teacher_class_unique").on(
      table.teacherId,
      table.classId
    ),
  })
);

export const lessons = pgTable("lessons", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  day: dayEnum("day").notNull(),
  startTime: timestamp("start_time", { withTimezone: true }).notNull(),
  endTime: timestamp("end_time", { withTimezone: true }).notNull(),
  description: text("description"),
  subjectId: uuid("subject_id")
    .notNull()
    .references(() => subjects.id),
  classId: uuid("class_id")
    .notNull()
    .references(() => classes.id),
  teacherId: uuid("teacher_id")
    .notNull()
    .references(() => teachers.id),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const exams = pgTable("exams", {
  id: uuid("id").primaryKey().defaultRandom(),
  title: text("title").notNull(),
  startTime: timestamp("start_time", { withTimezone: true }).notNull(),
  endTime: timestamp("end_time", { withTimezone: true }).notNull(),
  lessonId: uuid("lesson_id")
    .notNull()
    .references(() => lessons.id),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const assignments = pgTable("assignments", {
  id: uuid("id").primaryKey().defaultRandom(),
  title: text("title").notNull(),
  startDate: timestamp("start_date", { withTimezone: true }),
  dueDate: timestamp("due_date", { withTimezone: true }),
  lessonId: uuid("lesson_id")
    .notNull()
    .references(() => lessons.id),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const results = pgTable("results", {
  id: uuid("id").primaryKey().defaultRandom(),
  score: integer("score").notNull(),
  feedback: text("feedback").notNull(),
  submittedAt: timestamp("submitted_at", { withTimezone: true }),
  examId: uuid("exam_id").references(() => exams.id),
  assignmentId: uuid("assignment_id").references(() => assignments.id),
  studentId: uuid("student_id")
    .notNull()
    .references(() => students.id),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const attendances = pgTable("attendances", {
  id: uuid("id").primaryKey().defaultRandom(),
  date: timestamp("date", { withTimezone: true }).notNull(),
  present: boolean("present").notNull(),
  studentId: uuid("student_id")
    .notNull()
    .references(() => students.id),
  lessonId: uuid("lesson_id")
    .notNull()
    .references(() => lessons.id),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const events = pgTable("events", {
  id: uuid("id").primaryKey().defaultRandom(),
  title: text("title").notNull(),
  description: text("description"),
  startTime: timestamp("start_time", { withTimezone: true }),
  endTime: timestamp("end_time", { withTimezone: true }),
  classId: uuid("class_id").references(() => classes.id),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  clerkId: text("clerk_id").notNull().unique(),
  username: text("username").notNull().unique(),
  name: text("name").notNull(),
  surname: text("surname").notNull(),
  email: text("email").unique(),
  role: userRoleEnum("role").notNull().default("STUDENT"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const announcements = pgTable("announcements", {
  id: uuid("id").primaryKey().defaultRandom(),
  title: text("title").notNull(),
  description: text("description"),
  date: timestamp("date", { withTimezone: true }).notNull(),
  classId: uuid("class_id").references(() => classes.id),
  priority: text("priority").notNull().default("normal"),
  authorId: uuid("author_id").references(() => users.id),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const messages = pgTable("messages", {
  id: uuid("id").primaryKey().defaultRandom(),
  title: text("title").notNull(),
  senderId: text("sender_id").notNull(),
  senderType: senderTypeEnum("sender_type").notNull(),
  receiverId: text("receiver_id").notNull(),
  receiverType: receiverTypeEnum("receiver_type").notNull(),
  content: text("content").notNull(),
  isRead: boolean("is_read").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  studentId: uuid("student_id").references(() => students.id),
  teacherId: uuid("teacher_id").references(() => teachers.id),
  parentId: uuid("parent_id").references(() => parents.id),
});

export const fees = pgTable("fees", {
  id: uuid("id").primaryKey().defaultRandom(),
  title: text("title").notNull(),
  amount: integer("amount").notNull(),
  dueDate: timestamp("due_date", { withTimezone: true }).notNull(),
  paid: boolean("paid"),
  description: text("description"),
  paymentMethod: text("payment_method"),
  status: feeStatusEnum("status").notNull().default("PENDING"),
  classId: uuid("class_id").references(() => classes.id),
  studentId: uuid("student_id").references(() => students.id),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const adminRelations = relations(admins, ({}) => ({}));

export const parentRelations = relations(parents, ({ many }) => ({
  students: many(students),
  messages: many(messages),
}));

export const gradeRelations = relations(grades, ({ many }) => ({
  students: many(students),
  classes: many(classes),
}));

export const teacherRelations = relations(teachers, ({ many }) => ({
  subjects: many(teacherSubjects),
  lessons: many(lessons),
  classes: many(teacherClasses),
  messages: many(messages),
}));

export const classRelations = relations(classes, ({ one, many }) => ({
  supervisor: one(teachers, {
    fields: [classes.supervisorId],
    references: [teachers.id],
  }),
  lessons: many(lessons),
  students: many(students),
  grade: one(grades, { fields: [classes.gradeId], references: [grades.id] }),
  events: many(events),
  announcements: many(announcements),
  teacherClasses: many(teacherClasses),
  fees: many(fees),
}));

export const studentRelations = relations(students, ({ one, many }) => ({
  parent: one(parents, { fields: [students.parentId], references: [parents.id] }),
  class: one(classes, { fields: [students.classId], references: [classes.id] }),
  grade: one(grades, { fields: [students.gradeId], references: [grades.id] }),
  attendances: many(attendances),
  results: many(results),
  fees: many(fees),
  messages: many(messages),
}));

export const subjectRelations = relations(subjects, ({ many }) => ({
  teachers: many(teacherSubjects),
  lessons: many(lessons),
}));

export const teacherSubjectRelations = relations(
  teacherSubjects,
  ({ one }) => ({
    teacher: one(teachers, {
      fields: [teacherSubjects.teacherId],
      references: [teachers.id],
    }),
    subject: one(subjects, {
      fields: [teacherSubjects.subjectId],
      references: [subjects.id],
    }),
  })
);

export const teacherClassRelations = relations(teacherClasses, ({ one }) => ({
  teacher: one(teachers, {
    fields: [teacherClasses.teacherId],
    references: [teachers.id],
  }),
  class: one(classes, {
    fields: [teacherClasses.classId],
    references: [classes.id],
  }),
}));

export const lessonRelations = relations(lessons, ({ one, many }) => ({
  subject: one(subjects, { fields: [lessons.subjectId], references: [subjects.id] }),
  class: one(classes, { fields: [lessons.classId], references: [classes.id] }),
  teacher: one(teachers, { fields: [lessons.teacherId], references: [teachers.id] }),
  exams: many(exams),
  assignments: many(assignments),
  attendances: many(attendances),
}));

export const examRelations = relations(exams, ({ one, many }) => ({
  lesson: one(lessons, { fields: [exams.lessonId], references: [lessons.id] }),
  results: many(results),
}));

export const assignmentRelations = relations(assignments, ({ one, many }) => ({
  lesson: one(lessons, {
    fields: [assignments.lessonId],
    references: [lessons.id],
  }),
  results: many(results),
}));

export const resultRelations = relations(results, ({ one }) => ({
  exam: one(exams, { fields: [results.examId], references: [exams.id] }),
  assignment: one(assignments, {
    fields: [results.assignmentId],
    references: [assignments.id],
  }),
  student: one(students, { fields: [results.studentId], references: [students.id] }),
}));

export const attendanceRelations = relations(attendances, ({ one }) => ({
  student: one(students, {
    fields: [attendances.studentId],
    references: [students.id],
  }),
  lesson: one(lessons, {
    fields: [attendances.lessonId],
    references: [lessons.id],
  }),
}));

export const eventRelations = relations(events, ({ one }) => ({
  class: one(classes, { fields: [events.classId], references: [classes.id] }),
}));

export const announcementRelations = relations(announcements, ({ one }) => ({
  class: one(classes, {
    fields: [announcements.classId],
    references: [classes.id],
  }),
  author: one(users, { fields: [announcements.authorId], references: [users.id] }),
}));

export const messageRelations = relations(messages, ({ one }) => ({
  student: one(students, { fields: [messages.studentId], references: [students.id] }),
  teacher: one(teachers, { fields: [messages.teacherId], references: [teachers.id] }),
  parent: one(parents, { fields: [messages.parentId], references: [parents.id] }),
}));

export const feeRelations = relations(fees, ({ one }) => ({
  class: one(classes, { fields: [fees.classId], references: [classes.id] }),
  student: one(students, { fields: [fees.studentId], references: [students.id] }),
}));

export const userRelations = relations(users, ({ many }) => ({
  announcements: many(announcements),
}));

export type Admin = typeof admins.$inferSelect;
export type Student = typeof students.$inferSelect;
export type Teacher = typeof teachers.$inferSelect;
export type Parent = typeof parents.$inferSelect;
export type Grade = typeof grades.$inferSelect;
export type Class = typeof classes.$inferSelect;
export type Subject = typeof subjects.$inferSelect;
export type TeacherSubject = typeof teacherSubjects.$inferSelect;
export type TeacherClass = typeof teacherClasses.$inferSelect;
export type Lesson = typeof lessons.$inferSelect;
export type Exam = typeof exams.$inferSelect;
export type Assignment = typeof assignments.$inferSelect;
export type Result = typeof results.$inferSelect;
export type Attendance = typeof attendances.$inferSelect;
export type Event = typeof events.$inferSelect;
export type Announcement = typeof announcements.$inferSelect;
export type Message = typeof messages.$inferSelect;
export type Fee = typeof fees.$inferSelect;
export type User = typeof users.$inferSelect;

export type FeeStatus = (typeof feeStatusEnum.enumValues)[number];
export type SenderType = (typeof senderTypeEnum.enumValues)[number];
export type ReceiverType = (typeof receiverTypeEnum.enumValues)[number];
export type UserRole = (typeof userRoleEnum.enumValues)[number];
export type UserSex = (typeof userSexEnum.enumValues)[number];
export type Day = (typeof dayEnum.enumValues)[number];
