import { describe, expect, it } from "vitest";
import { findPaymentDetails } from "./payment-text";

const read = (text: string, due = 2000) => findPaymentDetails(text, { due, today: "2026-12-23" });

describe("findPaymentDetails", () => {
  it("takes the UPI ID, not Google's own ID", () => {
    const text = "To KGR Academy\n+91 95530 94444\n22,000\nCompleted\n22 Dec 2026, 10:15 am\nGoogle transaction ID\nCICAgKDx9Zq4Xw\nUPI transaction ID\n635612345678\nFrom: RAVI (State Bank of India)";
    expect(read(text)).toEqual({ reference: "635612345678", amount: 2000, paidOn: "2026-12-22", mode: "upi" });
  });
  it("prefers the UTR over an app's transaction ID", () => {
    const text = "Transaction Successful\n10:15 AM on 21 Dec 2026\nPaid to\nKGR Academy ₹1,500\nTransaction ID\nT2612211015123456789012\nDebited from\nXXXXXX1234 ₹1,500\nUTR: 635512345678";
    expect(read(text)).toEqual({ reference: "635512345678", amount: 1500, paidOn: "2026-12-21", mode: null });
  });
  it("reads grouped digits, bank transfers and payment IDs", () => {
    expect(read("Paid Successfully\nUPI Ref No: 6355 1234 5678").reference).toBe("635512345678");
    expect(read("NEFT transfer\nRs. 2,000.00\nDate 20/12/2026\nUTR Number HDFCN52026122012345678")).toEqual({
      reference: "HDFCN52026122012345678", amount: 2000, paidOn: "2026-12-20", mode: "bank_transfer",
    });
    expect(read("Payment ID: pay_NxK3v9QwLm21Zr").reference).toBe("pay_NxK3v9QwLm21Zr");
    expect(read("Transaction ID\nT2612211015123456789012").reference).toBe("T2612211015123456789012");
  });
  it("finds an unlabelled 12-digit number but never a phone number", () => {
    expect(read("Sent to 919866615501\n635612345678").reference).toBe("635612345678");
    expect(read("Mobile 9866615501\n919866615501").reference).toBeNull();
  });
  it("leaves out what it is not sure about", () => {
    expect(read("Hello from the ground")).toEqual({ reference: null, amount: null, paidOn: null, mode: null });
    expect(read("Paid 25,000 today").amount).toBeNull(); // may be a misread ₹5,000
    expect(read("25 Dec 2026").paidOn).toBeNull(); // future
    expect(read("31/02/2026").paidOn).toBeNull();
  });
});
