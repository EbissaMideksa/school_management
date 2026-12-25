import { Prisma, PrismaClient } from "@prisma/client";
import { PERMISSIONS } from "@/lib/permissions";
import { hashPassword } from "@/lib/auth/password";
import { logAudit } from "@/lib/audit";
import { createStudent } from "@/lib/services/students";
import { createTeacher, assignTeacher } from "@/lib/services/teachers";
import { createAcademicYear, createGrade, createSection, createSubject } from "@/lib/services/academics";

const DEMO_PASSWORD = "Password123!";

type RoleSeed = {
  code: string;
  name: string;
  description: string;
  permissions: string[];
};

const ROLES: RoleSeed[] = [
  {
    code: "super-admin",
    name: "Super Administrator",
    description: "Full system access and configuration.",
    permissions: PERMISSIONS.map((permission) => permission.code),
  },
  {
    code: "school-admin",
    name: "School Administrator",
    description: "Manages users, school settings and operational oversight.",
    permissions: [
      "dashboard.view",
      "users.view",
      "users.create",
      "users.update",
      "users.activate",
      "roles.view",
      "roles.manage",
      "settings.view",
      "settings.manage",
      "audit.view",
      "students.view",
      "students.create",
      "students.update",
      "students.delete",
      "teachers.view",
      "teachers.create",
      "teachers.update",
      "classes.view",
      "classes.manage",
      "assessments.view",
      "assessments.create",
      "assessments.update",
      "assessments.delete",
      "attendance.view",
      "attendance.create",
      "attendance.update",
      "attendance.delete",
      "fees.view",
      "fees.manage",
      "fees.invoice",
      "fees.payment",
      "reports.view",
    ],
  },
  {
    code: "principal",
    name: "Principal",
    description: "Oversees academic and administrative operations.",
    permissions: ["dashboard.view", "users.view", "settings.view", "students.view", "classes.view", "reports.view"],
  },
  { code: "accountant", name: "Accountant", description: "Financial operations and reporting.", permissions: ["dashboard.view", "fees.view", "reports.view"] },
  { code: "teacher", name: "Teacher", description: "Teaching, attendance and assessment duties.", permissions: ["dashboard.view", "assessments.view", "assessments.create", "attendance.view", "attendance.create", "attendance.update", "fees.view"] },

  { code: "student", name: "Student", description: "View personal academic information.", permissions: ["dashboard.view"] },
];

const DEMO_USERS: Array<{
  email: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  roles: string[];
}> = [
  { email: "super.admin@school.test", firstName: "Ada", lastName: "Thompson", phone: "+100000000001", roles: ["super-admin"] },
  { email: "admin@school.test", firstName: "Morgan", lastName: "Reed", phone: "+100000000002", roles: ["school-admin"] },
  { email: "principal@school.test", firstName: "Jordan", lastName: "Young", phone: "+100000000003", roles: ["principal"] },
  { email: "accountant@school.test", firstName: "Casey", lastName: "Ngozi", phone: "+100000000004", roles: ["accountant"] },
  { email: "teacher@school.test", firstName: "Riley", lastName: "Shah", phone: "+100000000005", roles: ["teacher"] },
  { email: "student@school.test", firstName: "Alex", lastName: "Ali", phone: "+100000000007", roles: ["student"] },
];

const SETTINGS: Array<{ key: string; value: Prisma.InputJsonValue; description: string }> = [
  { key: "maintenance_mode", value: false, description: "Put the school portal into maintenance mode." },
  { key: "page_size", value: 25, description: "Default page size for list views." },
  { key: "date_format", value: "YYYY-MM-DD", description: "Default date format." },
  { key: "timezone", value: "UTC", description: "Default school timezone." },
];

export async function seedDatabase(prisma: PrismaClient) {
  const school = await prisma.school.upsert({
    where: { code: "SIS" },
    update: { name: "Springfield International School" },
    create: {
      name: "Springfield International School",
      code: "SIS",
      address: "100 Education Road, Springfield",
      phone: "+10000000000",
      email: "office@school.test",
      timezone: "UTC",
      currency: "USD",
    },
  });

  const permissions = await Promise.all(
    PERMISSIONS.map((permission) =>
      prisma.permission.upsert({
        where: { code: permission.code },
        update: { module: permission.module, description: permission.description },
        create: {
          code: permission.code,
          module: permission.module,
          description: permission.description,
        },
      }),
    ),
  );

  const roles = new Map<string, { id: string; code: string }>();

  for (const definition of ROLES) {
    const existing = await prisma.role.findFirst({
      where: { schoolId: school.id, code: definition.code },
    });
    const role = existing
      ? await prisma.role.update({
          where: { id: existing.id },
          data: { name: definition.name, description: definition.description },
        })
      : await prisma.role.create({
          data: {
            schoolId: school.id,
            code: definition.code,
            name: definition.name,
            description: definition.description,
          },
        });
    roles.set(definition.code, role);

    const assigned = await prisma.rolePermission.findMany({
      where: { roleId: role.id },
      select: { permissionId: true },
    });
    const assignedIds = new Set(assigned.map((entry) => entry.permissionId));
    const missing = permissions.filter(
      (permission) =>
        definition.permissions.includes(permission.code) && !assignedIds.has(permission.id),
    );

    if (missing.length > 0) {
      await prisma.rolePermission.createMany({
        data: missing.map((permission) => ({ roleId: role.id, permissionId: permission.id })),
      });
    }
  }

  for (const entry of DEMO_USERS) {
    const existing = await prisma.user.findFirst({
      where: { schoolId: school.id, email: entry.email },
    });

    const user = existing
      ? await prisma.user.update({
          where: { id: existing.id },
          data: {
            firstName: entry.firstName,
            lastName: entry.lastName,
            phone: entry.phone,
            status: "ACTIVE",
          },
        })
      : await prisma.user.create({
          data: {
            schoolId: school.id,
            email: entry.email,
            passwordHash: await hashPassword(DEMO_PASSWORD),
            firstName: entry.firstName,
            lastName: entry.lastName,
            phone: entry.phone,
            status: "ACTIVE",
          },
        });

    const desiredRoleIds = entry.roles.map((code) => {
      const role = roles.get(code);
      if (!role) throw new Error(`Missing role for seed user: ${code}`);
      return role.id;
    });

    const assigned = await prisma.userRole.findMany({
      where: { userId: user.id },
      select: { roleId: true },
    });
    const assignedIds = new Set(assigned.map((entry) => entry.roleId));
    const missing = desiredRoleIds.filter((roleId) => !assignedIds.has(roleId));

    if (missing.length > 0) {
      await prisma.userRole.createMany({
        data: missing.map((roleId) => ({ userId: user.id, roleId })),
      });
    }
  }

  for (const setting of SETTINGS) {
    await prisma.systemSetting.upsert({
      where: { key: setting.key },
      update: { value: setting.value, description: setting.description },
      create: {
        key: setting.key,
        value: setting.value,
        description: setting.description,
        schoolId: null,
      },
    });
  }

  const currentYear = await createAcademicYear({
    schoolId: school.id,
    name: "2026/2027",
    startDate: new Date("2026-09-01T00:00:00Z"),
    endDate: new Date("2027-06-30T00:00:00Z"),
    current: true,
  });

  const previousYear = await createAcademicYear({
    schoolId: school.id,
    name: "2025/2026",
    startDate: new Date("2025-09-01T00:00:00Z"),
    endDate: new Date("2026-06-30T00:00:00Z"),
    current: false,
  });

  const terms = [
    { sequence: 1, name: "Term 1", start: "2026-09-01", end: "2026-12-15" },
    { sequence: 2, name: "Term 2", start: "2026-12-16", end: "2027-03-31" },
    { sequence: 3, name: "Term 3", start: "2027-04-01", end: "2027-06-30" },
  ];

  for (const term of terms) {
    const existing = await prisma.term.findFirst({
      where: { academicYearId: currentYear.id, sequence: term.sequence },
    });
    const data = {
      schoolId: school.id,
      academicYearId: currentYear.id,
      name: term.name,
      sequence: term.sequence,
      startDate: new Date(`${term.start}T00:00:00Z`),
      endDate: new Date(`${term.end}T00:00:00Z`),
    };
    if (existing) {
      await prisma.term.update({ where: { id: existing.id }, data });
    } else {
      await prisma.term.create({ data });
    }
  }

  const grades = [1, 2, 3, 4, 5, 6].map((level) => `${level}`);
  for (const code of grades) {
    const existing = await prisma.grade.findFirst({ where: { schoolId: school.id, code } });
    if (!existing) {
      await createGrade({
        schoolId: school.id,
        code,
        name: `Grade ${code}`,
        level: Number(code),
      });
    }
  }

  const sections = ["A", "B"];
  for (const code of grades) {
    for (const sectionCode of sections) {
      const grade = await prisma.grade.findFirstOrThrow({ where: { schoolId: school.id, code } });
      const existing = await prisma.section.findFirst({
        where: { gradeId: grade.id, code: sectionCode },
      });
      if (!existing) {
        await createSection({
          schoolId: school.id,
          gradeId: grade.id,
          code: sectionCode,
          capacity: 30,
        });
      }
    }
  }

  const subjects = [
    { code: "MATH", name: "Mathematics" },
    { code: "ENG", name: "English" },
    { code: "SCI", name: "Science" },
    { code: "SST", name: "Social Studies" },
  ];

  for (const subject of subjects) {
    const existing = await prisma.subject.findFirst({ where: { schoolId: school.id, code: subject.code } });
    if (!existing) {
      await createSubject({ schoolId: school.id, ...subject });
    }
  }

  for (const code of grades) {
    const grade = await prisma.grade.findFirstOrThrow({ where: { schoolId: school.id, code } });
    for (const subject of subjects) {
      const subjectRecord = await prisma.subject.findFirstOrThrow({
        where: { schoolId: school.id, code: subject.code },
      });
      const existing = await prisma.gradeSubject.findUnique({
        where: { gradeId_subjectId: { gradeId: grade.id, subjectId: subjectRecord.id } },
      });
      if (!existing) {
        await prisma.gradeSubject.create({
          data: { gradeId: grade.id, subjectId: subjectRecord.id, credits: 1 },
        });
      }
    }
  }

  const teacherSeed = [
    {
      employeeNumber: "TCH-001",
      firstName: "Daniel",
      lastName: "Carter",
      email: "daniel.carter@teachers.school.test",
      qualification: "BSc Mathematics",
      specialization: "Mathematics",
      assignments: [
        { subject: "MATH", grade: "1", section: "A" },
        { subject: "MATH", grade: "2", section: "A" },
      ],
    },
    {
      employeeNumber: "TCH-002",
      firstName: "Amara",
      lastName: "Diallo",
      email: "amara.diallo@teachers.school.test",
      qualification: "BEng English",
      specialization: "English",
      assignments: [
        { subject: "ENG", grade: "1", section: "B" },
        { subject: "ENG", grade: "2", section: "A" },
      ],
    },
    {
      employeeNumber: "TCH-003",
      firstName: "Hiroshi",
      lastName: "Tanaka",
      email: "hiroshi.tanaka@teachers.school.test",
      qualification: "BSc Biology",
      specialization: "Science",
      assignments: [{ subject: "SCI", grade: "3", section: "B" }],
    },
  ];

  const teachers: Array<{ id: string; employeeNumber: string }> = [];
  for (const entry of teacherSeed) {
    const existing = await prisma.teacher.findFirst({
      where: { schoolId: school.id, employeeNumber: entry.employeeNumber },
    });
    if (existing) {
      teachers.push({ id: existing.id, employeeNumber: existing.employeeNumber });
      continue;
    }
    const teacher = await createTeacher({
      schoolId: school.id,
      employeeNumber: entry.employeeNumber,
      firstName: entry.firstName,
      lastName: entry.lastName,
      email: entry.email,
      qualification: entry.qualification,
      specialization: entry.specialization,
    });
    teachers.push({ id: teacher.id, employeeNumber: teacher.employeeNumber });
  }

  for (const entry of teacherSeed) {
    const teacher = teachers.find((item) => item.employeeNumber === entry.employeeNumber);
    if (!teacher) continue;
    for (const assignment of entry.assignments) {
      const subject = await prisma.subject.findFirstOrThrow({
        where: { schoolId: school.id, code: assignment.subject },
      });
      const grade = await prisma.grade.findFirstOrThrow({
        where: { schoolId: school.id, code: assignment.grade },
      });
      const section = await prisma.section.findFirstOrThrow({
        where: { gradeId: grade.id, code: assignment.section },
      });
      const existing = await prisma.teacherAssignment.findFirst({
        where: {
          teacherId: teacher.id,
          subjectId: subject.id,
          gradeId: grade.id,
          sectionId: section.id,
          academicYearId: currentYear.id,
        },
      });
      if (!existing) {
        await assignTeacher({
          schoolId: school.id,
          teacherId: teacher.id,
          subjectId: subject.id,
          gradeId: grade.id,
          sectionId: section.id,
          academicYearId: currentYear.id,
        });
      }
    }
  }

  const studentSeed = [
    {
      email: "amina.yusuf@students.school.test",
      firstName: "Amina",
      lastName: "Yusuf",
      dateOfBirth: "2018-04-18",
      gender: "FEMALE" as const,
      grade: "1",
      section: "A",
      guardian: { firstName: "Ibrahim", lastName: "Yusuf", email: "ibrahim.yusuf@guardians.school.test", phone: "+100000000011", relation: "FATHER" },
    },
    {
      email: "kwame.mensah@students.school.test",
      firstName: "Kwame",
      lastName: "Mensah",
      dateOfBirth: "2019-09-02",
      gender: "MALE" as const,
      grade: "1",
      section: "B",
      guardian: { firstName: "Akosua", lastName: "Mensah", email: "akosua.mensah@guardians.school.test", phone: "+100000000012", relation: "MOTHER" },
    },
    {
      email: "sofia.rossi@students.school.test",
      firstName: "Sofia",
      lastName: "Rossi",
      dateOfBirth: "2017-12-11",
      gender: "FEMALE" as const,
      grade: "2",
      section: "A",
      guardian: { firstName: "Marco", lastName: "Rossi", email: "marco.rossi@guardians.school.test", phone: "+100000000013", relation: "FATHER" },
    },
    {
      email: "liam.oconnor@students.school.test",
      firstName: "Liam",
      lastName: "O'Connor",
      dateOfBirth: "2016-06-23",
      gender: "MALE" as const,
      grade: "3",
      section: "B",
      guardian: { firstName: "Aoife", lastName: "O'Connor", email: "aoife.oconnor@guardians.school.test", phone: "+100000000014", relation: "MOTHER" },
    },
  ];

  for (const entry of studentSeed) {
    const existing = await prisma.student.findFirst({ where: { schoolId: school.id, email: entry.email } });
    if (existing) continue;

    const grade = await prisma.grade.findFirstOrThrow({ where: { schoolId: school.id, code: entry.grade } });
    const section = await prisma.section.findFirstOrThrow({
      where: { gradeId: grade.id, code: entry.section },
    });

    await createStudent(
      {
        schoolId: school.id,
        firstName: entry.firstName,
        lastName: entry.lastName,
        email: entry.email,
        dateOfBirth: new Date(`${entry.dateOfBirth}T00:00:00Z`),
        gender: entry.gender,
        guardian: entry.guardian,
        academicYearId: currentYear.id,
        gradeId: grade.id,
        sectionId: section.id,
      },
      prisma,
    );
  }

  const amina = await prisma.student.findFirst({
    where: { schoolId: school.id, email: studentSeed[0].email },
  });
  if (amina) {
    const hasPrevious = await prisma.enrollment.findFirst({
      where: { studentId: amina.id, academicYearId: previousYear.id },
    });
    if (!hasPrevious) {
      const grade = await prisma.grade.findFirstOrThrow({ where: { schoolId: school.id, code: "1" } });
      const section = await prisma.section.findFirstOrThrow({
        where: { gradeId: grade.id, code: "A" },
      });
      await prisma.enrollment.create({
        data: {
          studentId: amina.id,
          academicYearId: previousYear.id,
          gradeId: grade.id,
          sectionId: section.id,
          status: "COMPLETED",
          completedAt: new Date("2026-06-30T00:00:00Z"),
        },
      });
    }
  }

  const studentCount = await prisma.student.count({ where: { schoolId: school.id, deletedAt: null } });
  const teacherCount = await prisma.teacher.count({ where: { schoolId: school.id } });

  await logAudit({
    schoolId: school.id,
    action: "system.seed",
    entityType: "System",
    metadata: {
      school: school.code,
      users: DEMO_USERS.length,
      roles: ROLES.length,
      students: studentCount,
      teachers: teacherCount,
    },
  });

  return { school, users: DEMO_USERS.length, roles: ROLES.length, students: studentCount, teachers: teacherCount };
}

async function main() {
  const prisma = new PrismaClient();
  try {
    const summary = await seedDatabase(prisma);
    console.log("Seed complete.");
    console.log(`School: ${summary.school.name} (${summary.school.code})`);
    console.log(`Users: ${summary.users}, roles: ${summary.roles}, students: ${summary.students}, teachers: ${summary.teachers}`);
    console.log(`Demo password: ${DEMO_PASSWORD}`);
    for (const entry of DEMO_USERS) console.log(`  ${entry.email}`);
  } finally {
    await prisma.$disconnect();
  }
}

if (process.argv[1]?.endsWith("seed.ts")) {
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}