export const ITEM_PER_PAGE = 10

type RouteAccessMap = {
  [key: string]: string[];
};

export const routeAccessMap: RouteAccessMap = {
  "/admin(.*)": ["admin"],
  "/student(.*)": ["student"],
  "/teacher(.*)": ["teacher"],
  "/parent(.*)": ["parent"],
  "/analytics(.*)": ["admin", "teacher"],
  "/report-card(.*)": ["student", "parent"],
  "/settings(.*)": ["admin", "teacher", "student", "parent"],

  // List routes: include detail pages via (.*)
  "/list/teachers(.*)": ["admin", "teacher", "parent"],
  "/list/students(.*)": ["admin", "teacher", "parent"],
  "/list/parents(.*)": ["admin", "teacher", "parent"],
  "/list/subjects(.*)": ["admin"],
  "/list/classes(.*)": ["admin", "teacher"],
  "/list/grades(.*)": ["admin", "teacher"],
  "/list/lessons(.*)": ["admin", "teacher", "student", "parent"],
  "/list/fees(.*)": ["admin", "teacher", "student", "parent"],
  "/list/messages(.*)": ["admin", "teacher", "student", "parent"],
  "/list/exams(.*)": ["admin", "teacher", "student", "parent"],
  "/list/assignments(.*)": ["admin", "teacher", "student", "parent"],
  "/list/results(.*)": ["admin", "teacher", "student", "parent"],
  "/list/attendance(.*)": ["admin", "teacher", "student", "parent"],
  "/list/events(.*)": ["admin", "teacher", "student", "parent"],
  "/list/announcements(.*)": ["admin", "teacher", "student", "parent"],
};
