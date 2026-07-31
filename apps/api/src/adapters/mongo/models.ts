import { Schema, model } from "mongoose";
import type { InvoiceDraft, IssuerProfile } from "../../domain/types.js";

const profileSchema = new Schema<IssuerProfile & { key: string }>(
  {
    key: { type: String, required: true, unique: true },
    fullName: { type: String, required: true },
    role: { type: String, default: "" },
    idLabel: { type: String, required: true },
    idNumber: { type: String, required: true },
    phone: { type: String, default: "" },
    paymentDetails: { type: String, default: "" },
    signatureDataUrl: { type: String },
    footerStatus: { type: String, required: true }
  },
  { timestamps: true, versionKey: false }
);

const workItemSchema = new Schema(
  {
    azureId: { type: Number, required: true },
    title: { type: String, required: true },
    type: { type: String, required: true },
    state: { type: String, required: true },
    iterationPath: { type: String, required: true },
    iterationName: { type: String, required: true },
    tags: [{ type: String }],
    url: { type: String, required: true }
  },
  { _id: false }
);

const embeddedProfileSchema = new Schema(
  {
    fullName: String,
    role: String,
    idLabel: String,
    idNumber: String,
    phone: String,
    paymentDetails: String,
    signatureDataUrl: String,
    footerStatus: String
  },
  { _id: false }
);

const invoiceSchema = new Schema<InvoiceDraft & {
  number: number;
  htmlPath: string;
  pdfPath: string;
  createdAt: Date;
}>(
  {
    number: { type: Number, required: true, unique: true, index: true },
    issueDate: { type: String, required: true },
    currency: { type: String, required: true },
    subtotal: { type: Number, required: true },
    taxLabel: { type: String, default: "" },
    taxAmount: { type: Number, default: 0 },
    total: { type: Number, required: true },
    notes: { type: String, default: "" },
    profile: { type: embeddedProfileSchema, required: true },
    items: { type: [workItemSchema], required: true },
    htmlPath: { type: String, required: true },
    pdfPath: { type: String, required: true },
    createdAt: { type: Date, required: true }
  },
  { versionKey: false }
);

const counterSchema = new Schema(
  {
    key: { type: String, required: true, unique: true },
    value: { type: Number, required: true }
  },
  { versionKey: false }
);

export const ProfileModel = model("IssuerProfile", profileSchema);
export const InvoiceModel = model("Invoice", invoiceSchema);
export const CounterModel = model("Counter", counterSchema);
