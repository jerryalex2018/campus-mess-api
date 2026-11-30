export function adminTopupEmail(p: {
  fullName: string;
  regNumber: string;
  nationalId: string;
  receipt: string;
  phone: string;
  transactionTime: string;
  amount: number;
  date: string;
}) {
  return {
    subject: `M-Pesa top-up ${p.receipt}: KSh ${p.amount}`,
    text: [
      "A wallet top-up was received.",
      "",
      `Full name: ${p.fullName}`,
      `M-Pesa transaction code: ${p.receipt}`,
      `M-Pesa number: ${p.phone}`,
      `Transaction time: ${p.transactionTime}`,
      `Amount: KSh ${p.amount}`,
      `Date: ${p.date}`,
      `Registration number: ${p.regNumber}`,
      `National ID: ${p.nationalId}`,
    ].join("\n"),
  };
}
