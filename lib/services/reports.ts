import { prisma } from "@/lib/prisma";

export type StudentTranscript = {
  student: {
    id: string;
    studentNumber: string;
    firstName: string;
    lastName: string;
    email: string | null;
  };
  enrollments: Array<{
    academicYear: string;
    grade: string;
    section: string;
    status: string;
  }>;
  assessments: Array<{
    subject: string;
    subjectCode: string;
    term: string;
    academicYear: string;
    score: number;
    maxScore: number;
    letterGrade: string | null;
    percentage: number;
    assessedAt: Date;
  }>;
  attendanceSummary: {
    total: number;
    present: number;
    absent: number;
    late: number;
    excused: number;
    attendanceRate: number;
  };
  feeSummary: {
    totalInvoiced: number;
    totalPaid: number;
    outstanding: number;
  };
};

export async function getStudentTranscript(schoolId: string, studentId: string): Promise<StudentTranscript | null> {
  const student = await prisma.student.findFirst({
    where: { id: studentId, schoolId, deletedAt: null },
    select: {
      id: true,
      studentNumber: true,
      firstName: true,
      lastName: true,
      email: true,
    },
  });

  if (!student) return null;

  const [enrollments, assessments, attendanceRecords, invoices] = await Promise.all([
    prisma.enrollment.findMany({
      where: { studentId },
      include: {
        academicYear: { select: { name: true } },
        grade: { select: { name: true } },
        section: { select: { code: true } },
      },
      orderBy: { enrolledAt: "desc" },
    }),
    prisma.studentAssessment.findMany({
      where: { studentId, schoolId },
      include: {
        subject: { select: { name: true, code: true } },
        term: { select: { name: true } },
        academicYear: { select: { name: true } },
      },
      orderBy: { assessedAt: "desc" },
    }),
    prisma.attendance.findMany({
      where: { studentId, schoolId },
    }),
    prisma.studentInvoice.findMany({
      where: { studentId, schoolId },
      select: { totalAmount: true, paidAmount: true },
    }),
  ]);

  const present = attendanceRecords.filter((a) => a.status === "PRESENT").length;
  const absent = attendanceRecords.filter((a) => a.status === "ABSENT").length;
  const late = attendanceRecords.filter((a) => a.status === "LATE").length;
  const excused = attendanceRecords.filter((a) => a.status === "EXCUSED").length;
  const total = attendanceRecords.length;
  const attendanceRate = total > 0 ? Math.round(((present + late + excused) / total) * 100) : 0;

  const totalInvoiced = invoices.reduce((sum, inv) => sum + inv.totalAmount.toNumber(), 0);
  const totalPaid = invoices.reduce((sum, inv) => sum + inv.paidAmount.toNumber(), 0);

  return {
    student: {
      id: student.id,
      studentNumber: student.studentNumber,
      firstName: student.firstName,
      lastName: student.lastName,
      email: student.email,
    },
    enrollments: enrollments.map((e) => ({
      academicYear: e.academicYear.name,
      grade: e.grade.name,
      section: e.section.code,
      status: e.status,
    })),
    assessments: assessments.map((a) => ({
      subject: a.subject.name,
      subjectCode: a.subject.code,
      term: a.term.name,
      academicYear: a.academicYear.name,
      score: a.score.toNumber(),
      maxScore: a.maxScore.toNumber(),
      letterGrade: a.letterGrade,
      percentage: Math.round((a.score.toNumber() / a.maxScore.toNumber()) * 100),
      assessedAt: a.assessedAt,
    })),
    attendanceSummary: {
      total,
      present,
      absent,
      late,
      excused,
      attendanceRate,
    },
    feeSummary: {
      totalInvoiced,
      totalPaid,
      outstanding: totalInvoiced - totalPaid,
    },
  };
}

export type ClassAttendanceSummary = {
  sectionId: string;
  sectionCode: string;
  gradeName: string;
  totalStudents: number;
  presentCount: number;
  absentCount: number;
  lateCount: number;
  excusedCount: number;
  attendanceRate: number;
};

export async function getClassAttendanceSummary(
  schoolId: string,
  academicYearId: string,
  date: Date,
): Promise<ClassAttendanceSummary[]> {
  const sections = await prisma.section.findMany({
    where: { grade: { schoolId } },
    include: {
      grade: { select: { name: true } },
      enrollments: {
        where: { academicYearId, status: "ACTIVE" },
        select: { studentId: true },
      },
    },
  });

  const results: ClassAttendanceSummary[] = [];

  for (const section of sections) {
    const studentIds = section.enrollments.map((e) => e.studentId);
    if (studentIds.length === 0) continue;

    const attendance = await prisma.attendance.findMany({
      where: {
        schoolId,
        sectionId: section.id,
        date,
        studentId: { in: studentIds },
      },
    });

    const present = attendance.filter((a) => a.status === "PRESENT").length;
    const absent = attendance.filter((a) => a.status === "ABSENT").length;
    const late = attendance.filter((a) => a.status === "LATE").length;
    const excused = attendance.filter((a) => a.status === "EXCUSED").length;
    const total = attendance.length;
    const attendanceRate = total > 0 ? Math.round(((present + late + excused) / total) * 100) : 0;

    results.push({
      sectionId: section.id,
      sectionCode: section.code,
      gradeName: section.grade.name,
      totalStudents: studentIds.length,
      presentCount: present,
      absentCount: absent,
      lateCount: late,
      excusedCount: excused,
      attendanceRate,
    });
  }

  return results;
}

export type FeeCollectionSummary = {
  totalInvoiced: number;
  totalPaid: number;
  outstanding: number;
  invoiceCount: number;
  paidCount: number;
  partialCount: number;
  overdueCount: number;
};

export async function getFeeCollectionSummary(
  schoolId: string,
  academicYearId?: string,
): Promise<FeeCollectionSummary> {
  const invoices = await prisma.studentInvoice.findMany({
    where: {
      schoolId,
      ...(academicYearId ? { academicYearId } : {}),
    },
    select: { totalAmount: true, paidAmount: true, status: true },
  });

  const totalInvoiced = invoices.reduce((sum, inv) => sum + inv.totalAmount.toNumber(), 0);
  const totalPaid = invoices.reduce((sum, inv) => sum + inv.paidAmount.toNumber(), 0);

  return {
    totalInvoiced,
    totalPaid,
    outstanding: totalInvoiced - totalPaid,
    invoiceCount: invoices.length,
    paidCount: invoices.filter((inv) => inv.status === "PAID").length,
    partialCount: invoices.filter((inv) => inv.status === "PARTIAL").length,
    overdueCount: invoices.filter((inv) => inv.status === "OVERDUE").length,
  };
}

export type DashboardStats = {
  totalStudents: number;
  totalTeachers: number;
  totalClasses: number;
  totalSubjects: number;
  totalAssessments: number;
  totalAttendanceRecords: number;
  totalInvoices: number;
  totalPayments: number;
  outstandingFees: number;
};

export async function getDashboardStats(schoolId: string): Promise<DashboardStats> {
  const [
    totalStudents,
    totalTeachers,
    totalClasses,
    totalSubjects,
    totalAssessments,
    totalAttendanceRecords,
    totalInvoices,
    totalPayments,
    invoices,
  ] = await Promise.all([
    prisma.student.count({ where: { schoolId, deletedAt: null } }),
    prisma.teacher.count({ where: { schoolId } }),
    prisma.section.count({ where: { grade: { schoolId } } }),
    prisma.subject.count({ where: { schoolId } }),
    prisma.studentAssessment.count({ where: { schoolId } }),
    prisma.attendance.count({ where: { schoolId } }),
    prisma.studentInvoice.count({ where: { schoolId } }),
    prisma.payment.count({ where: { schoolId } }),
    prisma.studentInvoice.findMany({ where: { schoolId }, select: { totalAmount: true, paidAmount: true } }),
  ]);

  const outstandingFees = invoices.reduce(
    (sum, inv) => sum + (inv.totalAmount.toNumber() - inv.paidAmount.toNumber()),
    0,
  );

  return {
    totalStudents,
    totalTeachers,
    totalClasses,
    totalSubjects,
    totalAssessments,
    totalAttendanceRecords,
    totalInvoices,
    totalPayments,
    outstandingFees,
  };
}
