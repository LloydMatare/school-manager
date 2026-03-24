# WARP.md

This file provides guidance to WARP (warp.dev) when working with code in this repository.

## Commands you’ll use

- Development server
  - npm run dev
- Build and run production
  - npm run build
  - npm run start
- Lint
  - npm run lint
- Drizzle (Postgres)
  - Generate migrations: npm run db:generate
  - Run migrations: npm run db:migrate
- Tests
  - No test framework is configured in this repo (no jest/vitest/playwright/cypress settings or scripts found).

## High-level architecture

- Framework and routing
  - Next.js 14 App Router with source under src/app. Uses route groups (e.g., src/app/(dashboard)/...) and dynamic routes like [id].
  - Auth is handled by Clerk. The sign-in flow lives at src/app/[[...sign-in]]/page.tsx and redirects users to /{role} based on Clerk user publicMetadata.role.
  - Images are configured in next.config.mjs to allow remote images from Pexels and Cloudinary.

- Data layer
  - Drizzle ORM with a Postgres datasource (see src/lib/schema.ts). Models cover core LMS entities: Admin, Student, Teacher, Parent, Grade, Class, Subject, Lesson, Exam, Assignment, Result, Attendance, Event, Announcement, plus explicit many-to-many join tables TeacherSubject and TeacherClass.
  - Database access is centralized in src/lib/db.ts with a pooled connection.

- Server actions and APIs
  - Server Actions: src/lib/actions.ts contains create/update/delete logic for most entities and uses next/cache revalidatePath to refresh relevant pages. These actions integrate with Clerk (e.g., creating/updating/deleting corresponding Clerk users for teachers, students, and parents).
  - API Routes: src/app/api/* provide fetch endpoints (e.g., students, teachers, subjects, classes, parent) implemented with NextResponse and Drizzle.

- UI and styling
  - Tailwind CSS is used (tailwind.config.ts and postcss.config.mjs). Components largely follow a shadcn/Radix-style composition in src/components/ui. Domain-specific forms live under src/components/forms.

- Conventions and config
  - TypeScript path alias @/* maps to ./src/* (see tsconfig.json). You’ll see imports like "@/lib/db" and "@/components/...".
  - Linting is via next lint (eslint + eslint-config-next). No separate formatter config is present in the repo.

## Notes from README

- Start the development server with npm run dev and open http://localhost:3000.
- The primary entry for editing UI is under src/app (App Router).
