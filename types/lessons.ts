import type { Lesson } from "@/lib/schema";

export type LessonWithRelations = Lesson & {
  subject: { name: string };
  class: { name: string };
  teacher: { name: string; surname: string };
};
