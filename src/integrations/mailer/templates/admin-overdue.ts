export function adminOverdueEmail(p: {
  fullName: string;
  regNumber: string;
  createdAt: string;
}) {
  return {
    subject: `Overdue signup: ${p.regNumber} has waited over 24 hours`,
    text: [
      `The signup for ${p.fullName} (${p.regNumber}) was received on ${p.createdAt} and has not been decided.`,
      "",
      "Approve or reject it in the admin signup queue.",
    ].join("\n"),
  };
}
