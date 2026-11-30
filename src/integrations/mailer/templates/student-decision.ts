export function studentApprovedEmail(p: { fullName: string }) {
  return {
    subject: "Your student mess account is approved",
    text: [
      `Hello ${p.fullName},`,
      "",
      "Your student mess account has been approved. You can now log in and load your wallet.",
    ].join("\n"),
  };
}

export function studentRejectedEmail(p: { fullName: string; reason: string }) {
  return {
    subject: "Your student mess account was not approved",
    text: [
      `Hello ${p.fullName},`,
      "",
      "Your student mess account was not approved.",
      `Reason: ${p.reason}`,
      "",
      "Please contact the mess office if you think this is a mistake.",
    ].join("\n"),
  };
}
