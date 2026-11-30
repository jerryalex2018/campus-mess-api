import { sendMail } from "../integrations/mailer/mailer";
import {
  studentApprovedEmail,
  studentRejectedEmail,
} from "../integrations/mailer/templates/student-decision";

/**
 * Tells the student their decision. Failures are logged, not thrown, since the decision
 * itself has already been saved and must not be undone by a mail problem.
 */
export async function notifyStudentApproved(to: string, fullName: string) {
  const e = studentApprovedEmail({ fullName });
  await sendMail(to, e.subject, e.text).catch(() =>
    console.error("Student approval email failed"),
  );
}

export async function notifyStudentRejected(
  to: string,
  fullName: string,
  reason: string,
) {
  const e = studentRejectedEmail({ fullName, reason });
  await sendMail(to, e.subject, e.text).catch(() =>
    console.error("Student rejection email failed"),
  );
}
