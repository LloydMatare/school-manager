//@ts-nocheck
"use server";

import { revalidatePath } from "next/cache";
import {
  ClassSchema,
  ExamSchema,
  StudentSchema,
  SubjectSchema,
  TeacherSchema,
  AssignmentSchema,
  type ResultSchema,
  type LessonSchema,
  type AttendanceSchema,
  type EventSchema, 
  type AnnouncementSchema,// Import EventSchema
  type MessageSchema,
  type MessageSchema,
  type ParentSchema,
  messageSchema, // Add this line
  subjectSchema,
  classSchema,
  teacherSchema,
  studentSchema,
  examSchema,
  assignmentSchema,
  resultSchema,
  lessonSchema,
  attendanceSchema,
  eventSchema,
  announcementSchema,
  parentSchema,
} from "./formValidationSchemas";
import { db } from "./db";
import {
  announcements,
  assignments,
  attendances,
  classes,
  exams,
  fees,
  grades,
  lessons,
  messages,
  parents,
  results,
  students,
  subjects,
  teacherClasses,
  teacherSubjects,
  teachers,
  users,
} from "./schema";
import { and, eq, inArray, ilike, or, sql, ne } from "drizzle-orm";
import { clerkClient, auth } from "@clerk/nextjs/server";
import { gradeSchema, GradeSchema } from "../../lib/formValidationSchemas";
import { getCurrentUserRole } from "./auth";

type CurrentState = { success: boolean; error: boolean };

async function requireTeacherOrAdmin() {
  const { userId } = auth();
  const role = await getCurrentUserRole();
  if (!userId) return { ok: false as const, error: "Not authenticated" };
  if (role !== "admin" && role !== "teacher")
    return { ok: false as const, error: "Not authorized" };
  return { ok: true as const, userId, role };
}

async function getTeacherByClerkId(clerkId: string) {
  return db.query.teachers.findFirst({
    where: eq(teachers.clerkId, clerkId),
  });
}

// Create Subject - FIXED for MongoDB
export const createSubject = async (data: SubjectSchema) => {
  try {
    console.log("📌 Creating subject with data:", data);
    
    // First create the subject
    const [subject] = await db
      .insert(subjects)
      .values({ name: data.name })
      .returning({ id: subjects.id });

    // Then create the teacher-subject relationships
    if (data.teachers && data.teachers.length > 0) {
      await db.insert(teacherSubjects).values(
        data.teachers.map((teacherId) => ({
          teacherId,
          subjectId: subject.id,
        }))
      );
    }

    revalidatePath("/list/subjects");
    return { success: true, error: false };
  } catch (err) {
    console.error("❌ Error creating subject:", err);
    return { success: false, error: true };
  }
};

// Update Subject - FIXED for MongoDB
export const updateSubject = async (data: SubjectSchema) => {
  console.log("🛠️ Backend: updateSubject called with:", data);

  try {
    // First update the subject name
    await db
      .update(subjects)
      .set({ name: data.name })
      .where(eq(subjects.id, data.id));

    // Then update the teacher relationships
    if (data.teachers) {
      // First, remove all existing teacher relationships for this subject
      await db
        .delete(teacherSubjects)
        .where(eq(teacherSubjects.subjectId, data.id));

      // Then add the new relationships
      if (data.teachers.length > 0) {
        await db.insert(teacherSubjects).values(
          data.teachers.map((teacherId) => ({
            teacherId,
            subjectId: data.id,
          }))
        );
      }
    }

    console.log("✅ Backend: Subject updated successfully");
    return { success: true, error: false };
  } catch (err) {
    console.error("❌ Backend: Error updating subject:", err);
    return { success: false, error: true };
  }
};

// Delete Subject - FIXED for MongoDB
export const deleteSubject = async (data: { id: string }) => {
  const id = data.id;

  if (!id) {
    console.warn("⚠️ Invalid subject ID:", id);
    return { success: false, error: true };
  }

  try {
    console.log("🗑️ Deleting subject with ID:", id);

    await db
      .delete(teacherSubjects)
      .where(eq(teacherSubjects.subjectId, id));
    await db.delete(subjects).where(eq(subjects.id, id));

    revalidatePath("/list/subjects");
    return { success: true, error: false };
  } catch (err) {
    console.error("❌ Error deleting subject:", err);
    return { success: false, error: true };
  }
};


// In lib/actions.ts
export const createClass = async (
  // _currentState: CurrentState,
  data: ClassSchema
) => {
  try {
    await db.insert(classes).values({
      name: data.name,
      capacity: data.capacity,
      supervisorId: data.supervisorId || null,
      gradeId: data.gradeId,
    });

    revalidatePath("/list/classes");
    return { success: true, error: false };
  } catch (err) {
    console.error("Error creating class:", err);
    return { success: false, error: true };
  }
};

export const updateClass = async (
  // _currentState: CurrentState,
  data: ClassSchema
) => {
  try {
    await db
      .update(classes)
      .set({
        name: data.name,
        capacity: data.capacity,
        supervisorId: data.supervisorId || null,
        gradeId: data.gradeId,
      })
      .where(eq(classes.id, data.id));

    revalidatePath("/list/classes");
    return { success: true, error: false };
  } catch (err) {
    console.error("Error updating class:", err);
    return { success: false, error: true };
  }
};

// Delete Class
export const deleteClass = async (
  // currentState: CurrentState,
  data: FormData
) => {
  const id = data.get("id") as string;
  try {
    await db.delete(classes).where(eq(classes.id, id));

    revalidatePath("/list/class");
    return { success: true, error: false };
  } catch (err) {
    console.error("Error deleting class:", err);
    return { success: false, error: true };
  }
};

// Create Teacher
// lib/actions.ts
export const createTeacher = async (
  // currentState: CurrentState,
  data: TeacherSchema
) => {
  try {
    const user = await clerkClient.users.createUser({
      username: data.username,
      password: data.password,
      emailAddress: [data.email],
      firstName: data.name,
      lastName: data.surname,
      publicMetadata: { role: "teacher" },
    });

    const [teacher] = await db
      .insert(teachers)
      .values({
        clerkId: user.id,
        username: data.username,
        name: data.name,
        surname: data.surname,
        email: data.email || null,
        phone: data.phone || null,
        address: data.address,
        img: data.img || null,
        bloodType: data.bloodType,
        sex: data.sex,
        birthday: data.birthday,
      })
      .returning({ id: teachers.id });

    if (data.subjects && data.subjects.length > 0) {
      await db.insert(teacherSubjects).values(
        data.subjects.map((subjectId: string) => ({
          teacherId: teacher.id,
          subjectId,
        }))
      );
    }

    revalidatePath("/list/teachers");
    return { success: true, error: false, errorMessage: null };
  } catch (err: any) {
    console.error("Error creating teacher:", err);
    
    // Handle specific Prisma errors
    if (err.code === 'P2002') {
      if (err.meta?.target?.includes('phone')) {
        return { 
          success: false, 
          error: true, 
          errorMessage: 'Phone number already exists. Please use a different phone number.' 
        };
      }
      if (err.meta?.target?.includes('email')) {
        return { 
          success: false, 
          error: true, 
          errorMessage: 'Email already exists. Please use a different email.' 
        };
      }
      if (err.meta?.target?.includes('username')) {
        return { 
          success: false, 
          error: true, 
          errorMessage: 'Username already exists. Please use a different username.' 
        };
      }
    }
    
    return { 
      success: false, 
      error: true, 
      errorMessage: 'An unexpected error occurred. Please try again.' 
    };
  }
};

// Update Teacher
export const updateTeacher = async (
  // currentState: CurrentState,
  data: TeacherSchema
) => {
  if (!data.id) {
    return { success: false, error: true };
  }
  try {
    const existingTeacher = await db.query.teachers.findFirst({
      where: eq(teachers.id, data.id),
    });

    if (!existingTeacher) {
      return { success: false, error: true };
    }

    const user = await clerkClient.users.updateUser(existingTeacher.clerkId, {
      username: data.username,
      ...(data.password !== "" && { password: data.password }),
      emailAddress: [data.email],
      firstName: data.name,
      lastName: data.surname,
    });

    await db
      .update(teachers)
      .set({
        username: data.username,
        name: data.name,
        surname: data.surname,
        email: data.email || null,
        phone: data.phone || null,
        address: data.address,
        img: data.img || null,
        bloodType: data.bloodType,
        sex: data.sex,
        birthday: data.birthday,
      })
      .where(eq(teachers.id, existingTeacher.id));

    await db
      .delete(teacherSubjects)
      .where(eq(teacherSubjects.teacherId, existingTeacher.id));

    if (data.subjects && data.subjects.length > 0) {
      await db.insert(teacherSubjects).values(
        data.subjects.map((subjectId: string) => ({
          teacherId: existingTeacher.id,
          subjectId,
        }))
      );
    }
    revalidatePath("/list/teachers");
    return { success: true, error: false };
  } catch (err) {
    console.error("Error updating teacher:", err);
    return { success: false, error: true };
  }
};

// Delete Teacher
export const deleteTeacher = async (
  // currentState: CurrentState,
  data: FormData
) => {
  const id = data.get("id") as string;
  try {
    const existingTeacher = await db.query.teachers.findFirst({
      where: eq(teachers.id, id),
    });

    if (!existingTeacher) {
      return { success: false, error: true };
    }

    await clerkClient.users.deleteUser(existingTeacher.clerkId);

    await db
      .delete(teacherSubjects)
      .where(eq(teacherSubjects.teacherId, existingTeacher.id));
    await db
      .delete(teacherClasses)
      .where(eq(teacherClasses.teacherId, existingTeacher.id));
    await db.delete(teachers).where(eq(teachers.id, existingTeacher.id));

    revalidatePath("/list/teachers");
    return { success: true, error: false };
  } catch (err) {
    console.error("Error deleting teacher:", err);
    return { success: false, error: true };
  }
};

// Create Student
export const createStudent = async (
  // currentState: CurrentState,
  data: StudentSchema
) => {
  console.log(data);
  try {
    const classItem = await db.query.classes.findFirst({
      where: eq(classes.id, data.classId),
    });
    const [classCount] = await db
      .select({ count: sql<number>`count(*)` })
      .from(students)
      .where(eq(students.classId, data.classId));

    if (classItem && classItem.capacity === Number(classCount?.count ?? 0)) {
      return { success: false, error: true };
    }

    const user = await clerkClient.users.createUser({
      username: data.username,
      password: data.password,
      firstName: data.name,
      lastName: data.surname,
      emailAddress: [data.email], // Change this line
      publicMetadata: { role: "student" },
    });

    await db.insert(students).values({
      clerkId: user.id,
      username: data.username,
      name: data.name,
      surname: data.surname,
      email: data.email || null,
      phone: data.phone || null,
      address: data.address,
      img: data.img || null,
      bloodType: data.bloodType,
      sex: data.sex,
      birthday: data.birthday,
      gradeId: data.gradeId,
      classId: data.classId,
      parentId: data.parentId,
    });

    revalidatePath("/list/students");
    return { success: true, error: false };
  } catch (err) {
    console.error("Error creating student:", err);
    return { success: false, error: true };
  }
};

// Update Student
export const updateStudent = async (
  // currentState: CurrentState,
  data: StudentSchema
) => {
  if (!data.id) {
    return { success: false, error: true };
  }
  try {
    const existingStudent = await db.query.students.findFirst({
      where: eq(students.id, data.id),
    });

    if (!existingStudent) {
      return { success: false, error: true };
    }

    const user = await clerkClient.users.updateUser(existingStudent.clerkId, {
      username: data.username,
      ...(data.password !== "" && { password: data.password }),
      firstName: data.name,
      lastName: data.surname,
      emailAddress: [data.email], // Add this line
    });

    await db
      .update(students)
      .set({
        username: data.username,
        name: data.name,
        surname: data.surname,
        email: data.email || null,
        phone: data.phone || null,
        address: data.address,
        img: data.img || null,
        bloodType: data.bloodType,
        sex: data.sex,
        birthday: data.birthday,
        gradeId: data.gradeId,
        classId: data.classId,
        parentId: data.parentId,
      })
      .where(eq(students.id, existingStudent.id));
    revalidatePath("/list/students");
    return { success: true, error: false };
  } catch (err) {
    console.error("Error updating student:", err);
    return { success: false, error: true };
  }
};

// Delete Student
export const deleteStudent = async (
  // currentState: CurrentState,
  data: FormData
) => {
  const id = data.get("id") as string;
  try {
    const existingStudent = await db.query.students.findFirst({
      where: eq(students.id, id),
    });

    if (!existingStudent) {
      return { success: false, error: true };
    }

    await clerkClient.users.deleteUser(existingStudent.clerkId);

    await db.delete(students).where(eq(students.id, existingStudent.id));

    revalidatePath("/list/students");
    return { success: true, error: false };
  } catch (err) {
    console.error("Error deleting student:", err);
    return { success: false, error: true };
  }
};
//create exam
export const createExam = async (data: ExamSchema) => {
  try {
    const authz = await requireTeacherOrAdmin();
    if (!authz.ok) return { success: false, error: authz.error };

    if (authz.role === "teacher") {
      const teacher = await getTeacherByClerkId(authz.userId);
      if (!teacher) return { success: false, error: "Teacher record not found" };

      const lesson = await db.query.lessons.findFirst({
        where: eq(lessons.id, data.lessonId),
        columns: { teacherId: true },
      });
      if (!lesson || lesson.teacherId !== teacher.id) {
        return { success: false, error: "You can only create exams for your lessons" };
      }
    }

    await db.insert(exams).values({
      title: data.title,
      startTime: data.startTime,
      endTime: data.endTime,
      lessonId: data.lessonId,
    });

    revalidatePath("/list/exams");
    return { success: true, error: false };
  } catch (err) {
    console.error("Error creating exam:", err);
    return { success: false, error: "Failed to create exam" };
  }
};
// update exam
export const updateExam = async (data: ExamSchema) => {
  console.log("🔄 Attempting to update exam with data:", data);

  if (data.id === undefined) {
    console.warn("⚠️ No exam ID provided for update.");
    return { success: false, error: true };
  }

  try {
    const authz = await requireTeacherOrAdmin();
    if (!authz.ok) return { success: false, error: authz.error };

    if (authz.role === "teacher") {
      const teacher = await getTeacherByClerkId(authz.userId);
      if (!teacher) return { success: false, error: "Teacher record not found" };

      const existing = await db.query.exams.findFirst({
        where: eq(exams.id, data.id),
        columns: { lessonId: true },
      });
      if (!existing) return { success: false, error: "Exam not found" };

      const lesson = await db.query.lessons.findFirst({
        where: eq(lessons.id, existing.lessonId),
        columns: { teacherId: true },
      });
      if (!lesson || lesson.teacherId !== teacher.id) {
        return { success: false, error: "You can only update your exams" };
      }
    }

    console.log("📦 Calling db.exam.update...");
    await db
      .update(exams)
      .set({
        title: data.title,
        startTime: data.startTime,
        endTime: data.endTime,
        lessonId: data.lessonId,
      })
      .where(eq(exams.id, data.id));

    console.log("✅ Update successful, revalidating path...");
    revalidatePath("/list/exams");

    console.log("🚀 Revalidation done, returning success.");
    return { success: true, error: false };
  } catch (err) {
    console.error("❌ Error updating exam:", err);
    return { success: false, error: "Failed to update exam" };
  }
};
//delete exam
export const deleteExam = async (form: FormData) => {

  const id = form.get("id");

  if (typeof id !== "string" || id.length === 0) {
    console.warn("❌ [deleteExam] Invalid exam ID received for deletion:", id);
    return { success: false, error: true };
  }

  console.log("🧹 [deleteExam] Attempting to delete exam with ID:", id);

  try {
    const authz = await requireTeacherOrAdmin();
    if (!authz.ok) return { success: false, error: authz.error };

    if (authz.role === "teacher") {
      const teacher = await getTeacherByClerkId(authz.userId);
      if (!teacher) return { success: false, error: "Teacher record not found" };

      const existing = await db.query.exams.findFirst({
        where: eq(exams.id, id as string),
        columns: { lessonId: true },
      });
      if (!existing) return { success: false, error: "Exam not found" };

      const lesson = await db.query.lessons.findFirst({
        where: eq(lessons.id, existing.lessonId),
        columns: { teacherId: true },
      });
      if (!lesson || lesson.teacherId !== teacher.id) {
        return { success: false, error: "You can only delete your exams" };
      }
    }

    await db.delete(exams).where(eq(exams.id, id as string));

    console.log("✅ [deleteExam] Deleted exam with ID:", id);
    revalidatePath("/list/exams");
    return { success: true, error: false };
  } catch (err) {
    console.error("❌ [deleteExam] Failed to delete exam:", err);
    return { success: false, error: "Failed to delete exam" };
  }
};

//create assignment
export const createAssignment = async (data: {
  title: string;
  startDate: Date;
  dueDate: Date;
  lessonId: string;
}) => {
  try {
    const authz = await requireTeacherOrAdmin();
    if (!authz.ok) return { success: false, message: authz.error };

    if (authz.role === "teacher") {
      const teacher = await getTeacherByClerkId(authz.userId);
      if (!teacher) return { success: false, message: "Teacher record not found" };

      const lesson = await db.query.lessons.findFirst({
        where: eq(lessons.id, data.lessonId),
        columns: { teacherId: true },
      });
      if (!lesson || lesson.teacherId !== teacher.id) {
        return { success: false, message: "You can only create assignments for your lessons" };
      }
    }

    await db.insert(assignments).values({
      title: data.title,
      startDate: data.startDate,
      dueDate: data.dueDate,
      lessonId: data.lessonId,
    });

    revalidatePath("/list/assignments");
    return { success: true, message: "Assignment created successfully." };
  } catch (err) {
    console.error("Error creating assignment:", err);
    return { success: false, message: "Failed to create assignment." };
  }
};
//update assignment
export const updateAssignment = async (data: {
  id: string;
  title: string;
  startDate: Date;
  dueDate: Date;
  lessonId: string;
}) => {
  try {
    const authz = await requireTeacherOrAdmin();
    if (!authz.ok) return { success: false, message: authz.error };

    if (authz.role === "teacher") {
      const teacher = await getTeacherByClerkId(authz.userId);
      if (!teacher) return { success: false, message: "Teacher record not found" };

      const existing = await db.query.assignments.findFirst({
        where: eq(assignments.id, data.id),
        columns: { lessonId: true },
      });
      if (!existing) return { success: false, message: "Assignment not found" };

      const lesson = await db.query.lessons.findFirst({
        where: eq(lessons.id, existing.lessonId),
        columns: { teacherId: true },
      });
      if (!lesson || lesson.teacherId !== teacher.id) {
        return { success: false, message: "You can only update your assignments" };
      }
    }

    await db
      .update(assignments)
      .set({
        title: data.title,
        startDate: data.startDate,
        dueDate: data.dueDate,
        lessonId: data.lessonId,
      })
      .where(eq(assignments.id, data.id));

    revalidatePath("/list/assignments");
    return { success: true, message: "Assignment updated successfully." };
  } catch (err) {
    console.error("Error updating assignment:", err);
    return { success: false, message: "Failed to update assignment." };
  }
};

//delete assignment
export const deleteAssignment = async (
  _: any,
  data: FormData
): Promise<{ success: boolean; error: boolean }> => {
  console.log("🧾 [deleteAssignment] Invoked.");

  const id = data.get("id");

  console.log("📦 [deleteAssignment] FormData received:", Object.fromEntries(data.entries()));
  console.log("🔍 [deleteAssignment] Extracted ID:", id);

  if (!id) {
    console.warn("⚠️ [deleteAssignment] No ID found in FormData.");
    return { success: false, error: true };
  }

  try {
    console.log("🗑️ [deleteAssignment] Attempting to delete assignment with ID:", id);

    const authz = await requireTeacherOrAdmin();
    if (!authz.ok) return { success: false, error: true };

    if (authz.role === "teacher") {
      const teacher = await getTeacherByClerkId(authz.userId);
      if (!teacher) return { success: false, error: true };

      const existing = await db.query.assignments.findFirst({
        where: eq(assignments.id, id as string),
        columns: { lessonId: true },
      });
      if (!existing) return { success: false, error: true };

      const lesson = await db.query.lessons.findFirst({
        where: eq(lessons.id, existing.lessonId),
        columns: { teacherId: true },
      });
      if (!lesson || lesson.teacherId !== teacher.id) {
        return { success: false, error: true };
      }
    }

    await db.delete(assignments).where(eq(assignments.id, id as string));

    console.log("✅ [deleteAssignment] Deletion successful. Revalidating path...");

    revalidatePath("/list/assignments");

    console.log("🔄 [deleteAssignment] Path revalidated: /list/assignments");

    return { success: true, error: false };
  } catch (err) {
    console.error("❌ [deleteAssignment] Error during deletion:", err);
    return { success: false, error: true };
  }
};

// Delete Event
export const deleteEvent = async (
  // currentState: CurrentState,
  data: FormData
) => {
  const id = data.get("id") as string;
  try {
    await db.delete(events).where(eq(events.id, id));

    revalidatePath("/list/events"); // Adjust the path as needed
    return { success: true, error: false };
  } catch (err) {
    console.error("Error deleting event:", err);
    return { success: false, error: true };
  }
};

// Delete Announcement
export const deleteAnnouncement = async (
  // currentState: CurrentState,
  data: FormData
) => {
  const id = data.get("id") as string;
  try {
    await db.delete(announcements).where(eq(announcements.id, id));

    revalidatePath("/list/announcements"); // Adjust the path as needed
    return { success: true, error: false };
  } catch (err) {
    console.error("Error deleting announcement:", err);
    return { success: false, error: true };
  }
};

// Update Result
export const updateResult = async (
  // _currentState: CurrentState, // not used, but required by useFormState
  data: ResultSchema
): Promise<{ success: boolean; error: boolean }> => {
  try {
    // Log input to confirm correct structure
    console.log("📨 updateResult received:", data);

    // Validate required fields
    if (!data.id || data.score == null) {
      console.warn("⚠️ Invalid data for result update:", data);
      return { success: false, error: true };
    }

    // Perform update
    await db
      .update(results)
      .set({ score: data.score })
      .where(eq(results.id, data.id));

    console.log("✅ Result updated");
    return { success: true, error: false };
  } catch (err) {
    console.error("❌ Error updating result:", err);
    return { success: false, error: true };
  }
};


// Delete Result (if needed)
export const deleteResult = async (
  // currentState: CurrentState,
  data: FormData
) => {
  const id = data.get("id") as string;

  try {
    await db.delete(results).where(eq(results.id, id));

    revalidatePath("/list/results");
    return { success: true, error: false };
  } catch (err) {
    console.error("Error deleting result:", err);
    return { success: false, error: true };
  }
};
// Create Lesson
export const createLesson = async (
  // _currentState: CurrentState,
  data: LessonSchema
) => {
  try {
    const authz = await requireTeacherOrAdmin();
    if (!authz.ok) return { success: false, error: true };

    let teacherId = data.teacherId;
    if (authz.role === "teacher") {
      const teacher = await getTeacherByClerkId(authz.userId);
      if (!teacher) return { success: false, error: true };
      teacherId = teacher.id; // force ownership

      // Ensure teacher is allowed to create lessons for this class.
      const allowedClass =
        (await db.query.classes.findFirst({
          where: and(
            eq(classes.id, data.classId),
            eq(classes.supervisorId, teacher.id)
          ),
          columns: { id: true },
        })) ??
        (await db.query.teacherClasses.findFirst({
          where: and(
            eq(teacherClasses.teacherId, teacher.id),
            eq(teacherClasses.classId, data.classId)
          ),
          columns: { id: true },
        }));
      if (!allowedClass) return { success: false, error: true };

      // Ensure subject is one of teacher's subjects (if configured).
      const allowedSubject = await db.query.teacherSubjects.findFirst({
        where: and(
          eq(teacherSubjects.teacherId, teacher.id),
          eq(teacherSubjects.subjectId, data.subjectId)
        ),
        columns: { id: true },
      });
      if (!allowedSubject) return { success: false, error: true };
    }

    await db.insert(lessons).values({
      name: data.name,
      day: data.day,
      startTime: data.startTime,
      endTime: data.endTime,
      subjectId: data.subjectId,
      classId: data.classId,
      teacherId,
    });

    revalidatePath("/list/lessons");
    return { success: true, error: false };
  } catch (err) {
    console.error("Error creating lesson:", err);
    return { success: false, error: true };
  }
};

// Update Lesson
export const updateLesson = async (
  // _currentState: CurrentState,
  data: LessonSchema
): Promise<{ success: boolean; error: boolean }> => { 
  try {
    const authz = await requireTeacherOrAdmin();
    if (!authz.ok) return { success: false, error: true };

    let teacherId = data.teacherId;
    if (authz.role === "teacher") {
      const teacher = await getTeacherByClerkId(authz.userId);
      if (!teacher) return { success: false, error: true };

      const existing = await db.query.lessons.findFirst({
        where: eq(lessons.id, data.id),
        columns: { teacherId: true },
      });
      if (!existing || existing.teacherId !== teacher.id)
        return { success: false, error: true };

      teacherId = teacher.id; // don't allow changing owner
    }

    await db
      .update(lessons)
      .set({
        name: data.name,
        day: data.day,
        startTime: data.startTime,
        endTime: data.endTime,
        subjectId: data.subjectId,
        classId: data.classId,
        teacherId,
      })
      .where(eq(lessons.id, data.id));

    revalidatePath("/list/lessons");
    return { success: true, error: false };
  } catch (err) {
    console.error("Error updating lesson:", err);
    return { success: false, error: true };
  }
};

// Delete Lesson
export const deleteLesson = async (
  // currentState: CurrentState,
  data: FormData
) => {
  const id = data.get("id") as string;
  try {
    const authz = await requireTeacherOrAdmin();
    if (!authz.ok) return { success: false, error: true };

    if (authz.role === "teacher") {
      const teacher = await getTeacherByClerkId(authz.userId);
      if (!teacher) return { success: false, error: true };
      const existing = await db.query.lessons.findFirst({
        where: eq(lessons.id, id),
        columns: { teacherId: true },
      });
      if (!existing || existing.teacherId !== teacher.id)
        return { success: false, error: true };
    }

    await db.delete(lessons).where(eq(lessons.id, id));

    revalidatePath("/list/lessons");
    return { success: true, error: false };
  } catch (err) {
    console.error("Error deleting lesson:", err);
    return { success: false, error: true };
  }
};

// Create Attendance
export const createAttendance = async (
  // currentState: CurrentState, // If not used, consider removing this parameter
  data: AttendanceSchema
): Promise<{ success: boolean; error: boolean }> => { // Specify return type
  try {
    const authz = await requireTeacherOrAdmin();
    if (!authz.ok) return { success: false, error: true };

    if (authz.role === "teacher") {
      const teacher = await getTeacherByClerkId(authz.userId);
      if (!teacher) return { success: false, error: true };

      const lesson = await db.query.lessons.findFirst({
        where: eq(lessons.id, data.lessonId),
        columns: { teacherId: true, classId: true },
      });
      if (!lesson || lesson.teacherId !== teacher.id) {
        return { success: false, error: true };
      }

      const student = await db.query.students.findFirst({
        where: eq(students.id, data.studentId),
        columns: { classId: true },
      });
      if (!student || student.classId !== lesson.classId) {
        return { success: false, error: true };
      }
    }

    await db.insert(attendances).values({
      studentId: data.studentId,
      lessonId: data.lessonId,
      date: data.date,
      present: data.present,
    });

    revalidatePath("/list/attendance");
    return { success: true, error: false }; // Ensure to return the correct structure
  } catch (err) {
    console.error("Error creating attendance:", err);
    return { success: false, error: true }; // Return error structure
  }
};

// Update Attendance
export const updateAttendance = async (
  // currentState: CurrentState, // If not used, consider removing
  data: AttendanceSchema
): Promise<{ success: boolean; error: boolean }> => { // Specify return type
  try {
    const authz = await requireTeacherOrAdmin();
    if (!authz.ok) return { success: false, error: true };

    if (authz.role === "teacher") {
      const teacher = await getTeacherByClerkId(authz.userId);
      if (!teacher) return { success: false, error: true };

      const existing = await db.query.attendances.findFirst({
        where: eq(attendances.id, data.id),
        columns: { lessonId: true },
      });
      if (!existing) return { success: false, error: true };

      const lesson = await db.query.lessons.findFirst({
        where: eq(lessons.id, existing.lessonId),
        columns: { teacherId: true, classId: true },
      });
      if (!lesson || lesson.teacherId !== teacher.id) return { success: false, error: true };
    }

    await db
      .update(attendances)
      .set({
        studentId: data.studentId,
        lessonId: data.lessonId,
        date: data.date,
        present: data.present,
      })
      .where(eq(attendances.id, data.id));

    return { success: true, error: false }; // Ensure to return the correct structure
  } catch (err) {
    console.error("Error updating attendance:", err);
    return { success: false, error: true }; // Return error structure
  }
};

// Delete Attendance
export const deleteAttendance = async (
  // currentState: CurrentState,
  data: FormData
) => {
  const id = data.get("id") as string;
  try {
    const authz = await requireTeacherOrAdmin();
    if (!authz.ok) return { success: false, error: true };

    if (authz.role === "teacher") {
      const teacher = await getTeacherByClerkId(authz.userId);
      if (!teacher) return { success: false, error: true };

      const existing = await db.query.attendances.findFirst({
        where: eq(attendances.id, id),
        columns: { lessonId: true },
      });
      if (!existing) return { success: false, error: true };

      const lesson = await db.query.lessons.findFirst({
        where: eq(lessons.id, existing.lessonId),
        columns: { teacherId: true },
      });
      if (!lesson || lesson.teacherId !== teacher.id) return { success: false, error: true };
    }

    await db.delete(attendances).where(eq(attendances.id, id));

    revalidatePath("/list/attendance");
    return { success: true, error: false };
  } catch (err) {
    console.error("Error deleting attendance:", err);
    return { success: false, error: true };
  }
};

// Create Event
export const createEvent = async (
  // currentState: CurrentState,
  data: EventSchema
) => {
  try {
    await db.insert(events).values({
      title: data.title,
      description: data.description,
      startTime: data.startTime,
      endTime: data.endTime,
      classId: data.classId ?? null,
    });

    revalidatePath("/list/events");
    return { success: true, error: false };
  } catch (err) {
    console.error("Error creating event:", err);
    return { success: false, error: true };
  }
};

// Update Event
export const updateEvent = async (
  // currentState: CurrentState,
  data: EventSchema
) => {
  try {
    await db
      .update(events)
      .set({
        title: data.title,
        description: data.description,
        startTime: data.startTime,
        endTime: data.endTime,
        classId: data.classId ?? null,
      })
      .where(eq(events.id, data.id));

    revalidatePath("/list/events");
    return { success: true, error: false };
  } catch (err) {
    console.error("Error updating event:", err);
    console.log("errrttt")
    return { success: false, error: true };
  }
};

export const createAnnouncement = async (data: AnnouncementSchema) => {
  try {
    await db.insert(announcements).values({
      title: data.title,
      description: data.description,
      date: data.date,
      classId: data.classId ?? null,
    });

    revalidatePath("/list/announcements");
    return { success: true, error: false };
  } catch (err) {
    console.error("Error creating announcement:", err);
    return { success: false, error: true };
  }
};

// Similarly, update your updateAnnouncement function
export const updateAnnouncement = async (data: AnnouncementSchema) => {
  try {
    await db
      .update(announcements)
      .set({
        title: data.title,
        description: data.description,
        date: data.date,
        classId: data.classId ?? null,
      })
      .where(eq(announcements.id, data.id));

    revalidatePath("/list/announcements");
    return { success: true, error: false };
  } catch (err) {
    console.error("Error updating announcement:", err);
    return { success: false, error: true };
  }
};

// Create message action with enhanced error handling and logging

// Create Message
export const createMessage = async (
  data: messageSchema
): Promise<{ success: boolean; error?: string }> => {
  try {
    console.log("🔍 createMessage called with data:", data);
    
    // Get authentication - with error handling
    let userId: string | null = null;
    try {
      const authResult = auth();
      userId = authResult.userId;
      console.log("🔍 Authenticated user ID:", userId);
    } catch (authError) {
      console.error("❌ Auth error:", authError);
      return { success: false, error: "Authentication service unavailable" };
    }

    if (!userId) {
      console.error("❌ Unauthorized: No user ID");
      return { success: false, error: "Unauthorized - Please log in again" };
    }

    // Validate the incoming data
    const validatedData = messageSchema.parse(data);
    console.log("✅ Data validated successfully");

    // Verify sender matches authenticated user
    if (validatedData.senderId !== userId) {
      console.error("❌ Sender ID mismatch:", {
        senderId: validatedData.senderId,
        authenticatedUserId: userId
      });
      return { success: false, error: "Sender ID does not match authenticated user" };
    }

    // Verify receiver exists based on receiver type
    console.log("🔍 Verifying receiver exists...");
    let receiverExists = false;
    
    if (validatedData.receiverType === "TEACHER") {
      const teacher = await db.query.teachers.findFirst({
        where: eq(teachers.clerkId, validatedData.receiverId),
      });
      receiverExists = !!teacher;
      console.log("👨‍🏫 Teacher receiver found:", teacher);
    } else if (validatedData.receiverType === "STUDENT") {
      const student = await db.query.students.findFirst({
        where: eq(students.clerkId, validatedData.receiverId),
      });
      receiverExists = !!student;
      console.log("👨‍🎓 Student receiver found:", student);
    } else if (validatedData.receiverType === "PARENT") {
      const parent = await db.query.parents.findFirst({
        where: eq(parents.clerkId, validatedData.receiverId),
      });
      receiverExists = !!parent;
      console.log("👨‍👩‍👧‍👦 Parent receiver found:", parent);
    } else if (validatedData.receiverType === "ADMIN") {
      // For admin, check if user exists with admin role
      const adminUser = await db.query.users.findFirst({
        where: and(
          eq(users.clerkId, validatedData.receiverId),
          eq(users.role, "ADMIN")
        ),
      });
      receiverExists = !!adminUser;
      console.log("👨‍💼 Admin receiver found:", adminUser);
    }

    if (!receiverExists) {
      console.error("❌ Receiver not found:", {
        receiverId: validatedData.receiverId,
        receiverType: validatedData.receiverType
      });
      return { success: false, error: "Receiver not found" };
    }

    // Create the message
    console.log("📝 Creating message in database...");
    const [message] = await db
      .insert(messages)
      .values({
        title: validatedData.title,
        content: validatedData.content,
        senderId: validatedData.senderId,
        senderType: validatedData.senderType,
        receiverId: validatedData.receiverId,
        receiverType: validatedData.receiverType,
        isRead: false,
      })
      .returning({ id: messages.id });

    console.log("✅ Message created successfully:", message.id);

    // Revalidate relevant paths
    revalidatePath("/list/messages");
    revalidatePath("/dashboard");
    revalidatePath("/api/messages");

    return { success: true };
  } catch (err) {
    console.error("❌ Error creating message:", err);
    
    if (err instanceof Error) {
      return { success: false, error: err.message };
    }
    
    return { success: false, error: "Failed to create message due to database error" };
  }
};

// Update Message
export const updateMessage = async (
  data: messageSchema
): Promise<{ success: boolean; error?: string }> => {
  try {
    let userId: string | null = null;
    try {
      const authResult = auth();
      userId = authResult.userId;
    } catch (authError) {
      console.error("❌ Auth error:", authError);
      return { success: false, error: "Authentication service unavailable" };
    }
    
    console.log("🔍 updateMessage called with data:", data);

    if (!userId) {
      return { success: false, error: "Unauthorized" };
    }

    if (!data.id) {
      return { success: false, error: "Message ID is required for update" };
    }

    // Validate the data
    const validatedData = messageSchema.parse(data);

    // Check if message exists and user has permission
    const existingMessage = await db.query.messages.findFirst({
      where: eq(messages.id, validatedData.id),
    });

    if (!existingMessage) {
      return { success: false, error: "Message not found" };
    }

    // Only allow sender to update their own messages
    if (existingMessage.senderId !== userId) {
      return { success: false, error: "You can only update your own messages" };
    }

    // Update the message
    await db
      .update(messages)
      .set({
        title: validatedData.title,
        content: validatedData.content,
      })
      .where(eq(messages.id, validatedData.id));

    console.log("✅ Message updated successfully:", validatedData.id);

    revalidatePath("/list/messages");
    revalidatePath("/dashboard");

    return { success: true };
  } catch (err) {
    console.error("❌ Error updating message:", err);
    
    if (err instanceof Error) {
      return { success: false, error: err.message };
    }
    
    return { success: false, error: "Failed to update message" };
  }
};

// Delete Message
export const deleteMessage = async (
  data: FormData
): Promise<{ success: boolean; error?: string }> => {
  try {
    let userId: string | null = null;
    try {
      const authResult = auth();
      userId = authResult.userId;
    } catch (authError) {
      console.error("❌ Auth error:", authError);
      return { success: false, error: "Authentication service unavailable" };
    }
    
    if (!userId) {
      return { success: false, error: "Unauthorized" };
    }

    const id = data.get("id") as string;
    
    if (!id) {
      return { success: false, error: "Message ID is required" };
    }

    console.log("🔍 deleteMessage called for ID:", id);

    // Check if message exists and user has permission
    const existingMessage = await db.query.messages.findFirst({
      where: eq(messages.id, id),
    });

    if (!existingMessage) {
      return { success: false, error: "Message not found" };
    }

    // Only allow sender to delete their own messages
    if (existingMessage.senderId !== userId) {
      return { success: false, error: "You can only delete your own messages" };
    }

    await db.delete(messages).where(eq(messages.id, id));

    console.log("✅ Message deleted successfully:", id);

    revalidatePath("/list/messages");
    revalidatePath("/dashboard");

    return { success: true };
  } catch (err) {
    console.error("❌ Error deleting message:", err);
    
    if (err instanceof Error) {
      return { success: false, error: err.message };
    }
    
    return { success: false, error: "Failed to delete message" };
  }
};

// Create Parent
export const createParent = async (
  // currentState: CurrentState,
  data: ParentSchema
) => {
  try {
    // 1. Create a user in Clerk
    const user = await clerkClient.users.createUser({
      username: data.username,
      password: data.password,
      firstName: data.name,
      lastName: data.surname,
      emailAddress: [data.email],
      publicMetadata: { role: "parent" },
    });

    // 2. Create the parent record in your database
    await db.insert(parents).values({
      clerkId: user.id,
      username: data.username,
      name: data.name,
      surname: data.surname,
      email: data.email || null,
      phone: data.phone,
      address: data.address,
      bloodType: data.bloodType,
    });

    revalidatePath("/list/parents");
    return { success: true, error: false };
  } catch (err) {
    console.error("Error creating parent:", err);
    return { success: false, error: true };
  }
};

// Update Parent
export const updateParent = async (
  // currentState: CurrentState,
  data: ParentSchema
) => {
  if (!data.id) {
    return { success: false, error: true };
  }

  try {
    // 1. Update the user in Clerk
    const existingParent = await db.query.parents.findFirst({
      where: eq(parents.id, data.id),
    });

    if (!existingParent) {
      return { success: false, error: true };
    }

    await clerkClient.users.updateUser(existingParent.clerkId, {
      username: data.username,
      ...(data.password !== "" && { password: data.password }), // Update password if provided
      firstName: data.name,
      lastName: data.surname,
      emailAddress: [data.email],
    });

    // 2. Update the parent record in the database
    await db
      .update(parents)
      .set({
        username: data.username,
        name: data.name,
        surname: data.surname,
        email: data.email || null,
        phone: data.phone,
        address: data.address,
        bloodType: data.bloodType,
      })
      .where(eq(parents.id, existingParent.id));

    revalidatePath("/list/parents");
    return { success: true, error: false };
  } catch (err) {
    console.error("Error updating parent:", err);
    return { success: false, error: true };
  }
};

// Delete Parent
export const deleteParent = async (
  // currentState: CurrentState,
  data: FormData
) => {
  const id = data.get("id") as string;

  try {
    // 1. Delete the user from Clerk
    const existingParent = await db.query.parents.findFirst({
      where: eq(parents.id, id),
    });

    if (!existingParent) {
      return { success: false, error: true };
    }

    await clerkClient.users.deleteUser(existingParent.clerkId);

    await db.delete(parents).where(eq(parents.id, existingParent.id));

    revalidatePath("/list/parents");
    return { success: true, error: false };
  } catch (err) {
    console.error("Error deleting parent:", err);
    return { success: false, error: true };
  }
};

// Fees management
export type FeeSchema = {
  id?: string;
  title: string;
  amount: number;
  dueDate: Date;
  classId?: string;
  studentId?: string;
  status?: "PENDING" | "PAID" | "PARTIAL";
};

export const createFee = async ( data: FeeSchema) => {
  try {
    await db.insert(fees).values({
      title: data.title,
      amount: data.amount,
      dueDate: data.dueDate,
      status: data.status ?? "PENDING",
      classId: data.classId ?? null,
      studentId: data.studentId ?? null,
    });
    revalidatePath("/list/fees");
    return { success: true, error: false };
  } catch (err) {
    console.error("Error creating fee:", err);
    return { success: false, error: true };
  }
};

export const updateFee = async ( data: FeeSchema) => {
  try {
    if (!data.id) return { success: false, error: true };
    await db
      .update(fees)
      .set({
        title: data.title,
        amount: data.amount,
        dueDate: data.dueDate,
        status: data.status ?? "PENDING",
        classId: data.classId ?? null,
        studentId: data.studentId ?? null,
      })
      .where(eq(fees.id, data.id));
    revalidatePath("/list/fees");
    return { success: true, error: false };
  } catch (err) {
    console.error("Error updating fee:", err);
    return { success: false, error: true };
  }
};

export const deleteFee = async (_: any, data: FormData) => {
  const id = data.get("id") as string;
  try {
    await db.delete(fees).where(eq(fees.id, id));
    revalidatePath("/list/fees");
    return { success: true, error: false };
  } catch (err) {
    console.error("Error deleting fee:", err);
    return { success: false, error: true };
  }
};


export const createGrade = async (prevState: any, formData: FormData) => {
  // Extract data from FormData
  const rawData = {
    level: formData.get('level') as string,
    description: formData.get('description') as string,
  };

  const validatedFields = gradeSchema.safeParse(rawData);

  if (!validatedFields.success) {
    return {
      success: false,
      error: true,
      message: 'Invalid fields: ' + validatedFields.error.errors.map(e => e.message).join(', '),
    };
  }

  const { level, description } = validatedFields.data;

  try {
    // Check if grade level already exists
    const existingGrade = await db.query.grades.findFirst({
      where: eq(grades.level, Number(level)),
    });

    if (existingGrade) {
      return {
        success: false,
        error: true,
        message: `Grade ${level} already exists!`,
      };
    }

    await db.insert(grades).values({
      level: Number(level),
      description,
    });

    revalidatePath('/list/grades');
    return {
      success: true,
      error: false,
      message: 'Grade created successfully!',
    };
  } catch (error) {
    console.error('Error creating grade:', error);
    return {
      success: false,
      error: true,
      message: 'Failed to create grade. Please try again.',
    };
  }
};

export const updateGrade = async (prevState: any, formData: FormData) => {
  // Extract data from FormData
  const rawData = {
    id: formData.get('id') as string,
    level: formData.get('level') as string,
    description: formData.get('description') as string,
  };

  const validatedFields = gradeSchema.safeParse(rawData);

  if (!validatedFields.success) {
    return {
      success: false,
      error: true,
      message: 'Invalid fields: ' + validatedFields.error.errors.map(e => e.message).join(', '),
    };
  }

  const { id, level, description } = validatedFields.data;

  try {
    // Check if another grade with the same level exists (excluding current grade)
    const existingGrade = await db.query.grades.findFirst({
      where: and(eq(grades.level, Number(level)), ne(grades.id, id)),
    });

    if (existingGrade) {
      return {
        success: false,
        error: true,
        message: `Grade ${level} already exists!`,
      };
    }

    await db
      .update(grades)
      .set({
        level: Number(level),
        description,
      })
      .where(eq(grades.id, id));

    revalidatePath('/list/grades');
    return {
      success: true,
      error: false,
      message: 'Grade updated successfully!',
    };
  } catch (error) {
    console.error('Error updating grade:', error);
    return {
      success: false,
      error: true,
      message: 'Failed to update grade. Please try again.',
    };
  }
};

export const deleteGrade = async (prevState: any, formData: FormData) => {
  const id = formData.get('id') as string;

  try {
    // Check if grade has classes or students before deleting
    const gradeWithRelations = await db.query.grades.findFirst({
      where: eq(grades.id, id),
      with: {
        classes: true,
        students: true,
      },
    });

    if (!gradeWithRelations) {
      return {
        success: false,
        error: true,
        message: 'Grade not found!',
      };
    }

    if (gradeWithRelations.classes.length > 0 || gradeWithRelations.students.length > 0) {
      return {
        success: false,
        error: true,
        message: 'Cannot delete grade with existing classes or students. Please reassign them first.',
      };
    }

    await db.delete(grades).where(eq(grades.id, id));

    revalidatePath('/list/grades');
    return {
      success: true,
      error: false,
      message: 'Grade deleted successfully!',
    };
  } catch (error) {
    console.error('Error deleting grade:', error);
    return {
      success: false,
      error: true,
      message: 'Failed to delete grade. Please try again.',
    };
  }
};
