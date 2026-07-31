import type {
  InvoiceRepositoryPort,
  ProfileRepositoryPort
} from "../../application/ports.js";
import type {
  InvoiceSummary,
  IssuedInvoice,
  IssuerProfile
} from "../../domain/types.js";
import { CounterModel, InvoiceModel, ProfileModel } from "./models.js";

const PROFILE_KEY = "default";
const INVOICE_COUNTER_KEY = "invoice-number";

export class MongoProfileRepository implements ProfileRepositoryPort {
  /** Gets the local profile without Mongo metadata. */
  public async get(): Promise<IssuerProfile | null> {
    const profile = await ProfileModel.findOne({ key: PROFILE_KEY }).lean().exec();
    if (!profile) return null;
    return {
      fullName: profile.fullName,
      role: profile.role,
      idLabel: profile.idLabel,
      idNumber: profile.idNumber,
      phone: profile.phone,
      paymentDetails: profile.paymentDetails,
      signatureDataUrl: profile.signatureDataUrl,
      footerStatus: profile.footerStatus
    };
  }

  /** Upserts the single local issuer profile. */
  public async save(profile: IssuerProfile): Promise<IssuerProfile> {
    await ProfileModel.updateOne(
      { key: PROFILE_KEY },
      { $set: { ...profile, key: PROFILE_KEY } },
      { upsert: true }
    ).exec();
    return profile;
  }
}

export class MongoInvoiceRepository implements InvoiceRepositoryPort {
  /** Reconciles the Mongo sequence with documents already present on disk. */
  public async ensureSequenceAtLeast(value: number): Promise<void> {
    await CounterModel.updateOne(
      { key: INVOICE_COUNTER_KEY },
      { $max: { value }, $setOnInsert: { key: INVOICE_COUNTER_KEY } },
      { upsert: true }
    ).exec();
  }

  /** Reserves a unique invoice number using an atomic Mongo increment. */
  public async reserveNumber(): Promise<number> {
    const counter = await CounterModel.findOneAndUpdate(
      { key: INVOICE_COUNTER_KEY },
      { $inc: { value: 1 }, $setOnInsert: { key: INVOICE_COUNTER_KEY } },
      { upsert: true, new: true }
    ).lean().exec();
    return counter.value;
  }

  /** Persists the immutable invoice snapshot. */
  public async save(invoice: IssuedInvoice): Promise<InvoiceSummary> {
    const created = await InvoiceModel.create({
      ...invoice,
      createdAt: new Date(invoice.createdAt)
    });
    return {
      id: created.id,
      number: created.number,
      issueDate: created.issueDate,
      currency: created.currency,
      total: created.total,
      itemCount: created.items.length,
      htmlPath: created.htmlPath,
      pdfPath: created.pdfPath,
      createdAt: created.createdAt.toISOString()
    };
  }

  /** Lists invoice summaries newest first. */
  public async list(): Promise<readonly InvoiceSummary[]> {
    const invoices = await InvoiceModel.find().sort({ number: -1 }).lean().exec();
    return invoices.map((invoice) => ({
      id: invoice._id.toString(),
      number: invoice.number,
      issueDate: invoice.issueDate,
      currency: invoice.currency,
      total: invoice.total,
      itemCount: invoice.items.length,
      htmlPath: invoice.htmlPath,
      pdfPath: invoice.pdfPath,
      createdAt: invoice.createdAt.toISOString()
    }));
  }
}
