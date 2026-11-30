export function adminSignupEmail(p: {
  fullName: string;
  regNumber: string;
  phone: string;
  email: string;
}) {
  return {
    subject: `New signup waiting for approval: ${p.regNumber}`,
    text: [
      "A new student has signed up and is waiting for approval.",
      "",
      `Name: ${p.fullName}`,
      `Registration number: ${p.regNumber}`,
      `Phone: ${p.phone}`,
      `Email: ${p.email}`,
      "",
      "Open the admin signup queue to approve or reject. The national ID is shown there, not in this email.",
    ].join("\n"),
  };
}
