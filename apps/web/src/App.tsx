/**
 * THESIS: A local issuing desk turns verified Azure work into a printable artifact, not a metrics dashboard.
 * OWN-WORLD: Ink, warm gold, paper, tight rules, data-only mono type, and compact editorial controls.
 * STORY: Connect, review five sprints, select stories, complete commercial data, preview, then issue both files.
 * FIRST VIEWPORT: Work controls occupy the left rail while a dominant A4 proof stays visible on the right.
 * FORM: Two-part composition selected from the approved implementation brief; the invoice template is visual authority.
 */
import {
  Check,
  ChevronRight,
  CircleAlert,
  Cloud,
  FileCheck2,
  FileText,
  KeyRound,
  LoaderCircle,
  LogOut,
  RefreshCw,
  Upload,
  X
} from "lucide-react";
import {
  type ChangeEvent,
  startTransition,
  useEffect,
  useMemo,
  useState
} from "react";
import { ApiError, api } from "./api";
import type {
  AzureResult,
  AzureWorkItem,
  BootstrapData,
  InvoiceDraft,
  InvoiceSummary,
  IssuerProfile
} from "./types";

const EMPTY_PROFILE: IssuerProfile = {
  fullName: "",
  role: "",
  idLabel: "Documento",
  idNumber: "",
  phone: "",
  paymentDetails: "",
  footerStatus: "Emitida"
};

const PREFERRED_TYPES = ["User Story", "Product Backlog Item", "Historia de usuario", "HU"];
const MAX_SIGNATURE_BYTES = 1_500_000;

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

function formatMoney(value: number, currency: string): string {
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency,
    minimumFractionDigits: 2
  }).format(value || 0);
}

function App() {
  const [bootstrap, setBootstrap] = useState<BootstrapData | null>(null);
  const [profile, setProfile] = useState<IssuerProfile>(EMPTY_PROFILE);
  const [azureResult, setAzureResult] = useState<AzureResult | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [assignee, setAssignee] = useState("");
  const [workItemType, setWorkItemType] = useState("");
  const [pat, setPat] = useState("");
  const [issueDate, setIssueDate] = useState(today());
  const [currency, setCurrency] = useState("USD");
  const [subtotal, setSubtotal] = useState(0);
  const [taxLabel, setTaxLabel] = useState("Impuestos");
  const [taxAmount, setTaxAmount] = useState(0);
  const [total, setTotal] = useState(0);
  const [notes, setNotes] = useState("");
  const [previewHtml, setPreviewHtml] = useState("");
  const [previewReady, setPreviewReady] = useState(false);
  const [invoices, setInvoices] = useState<InvoiceSummary[]>([]);
  const [busy, setBusy] = useState<"boot" | "connect" | "sync" | "preview" | "issue" | null>("boot");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    api
      .bootstrap()
      .then((data) => {
        setBootstrap(data);
        setProfile(data.profile ?? EMPTY_PROFILE);
        setAssignee(data.azure.defaultAssignee);
        setInvoices(data.invoices);
      })
      .catch((reason: unknown) => setError(messageFrom(reason)))
      .finally(() => setBusy(null));
  }, []);

  useEffect(() => {
    if (!bootstrap || (!error && !notice)) return;
    const timer = window.setTimeout(() => {
      setError("");
      setNotice("");
    }, 3_000);
    return () => window.clearTimeout(timer);
  }, [bootstrap, error, notice]);

  const selectedItems = useMemo(
    () => azureResult?.items.filter((item) => selectedIds.has(item.azureId)) ?? [],
    [azureResult, selectedIds]
  );

  const groupedItems = useMemo(() => {
    if (!azureResult) return [];
    const itemsByPath = new Map<string, AzureWorkItem[]>();
    for (const item of azureResult.items) {
      itemsByPath.set(item.iterationPath, [...(itemsByPath.get(item.iterationPath) ?? []), item]);
    }
    return azureResult.iterations.flatMap((iteration) => {
      const items = itemsByPath.get(iteration.path) ?? [];
      return items.length > 0
        ? [{ iterationPath: iteration.path, iterationName: iteration.name, items }]
        : [];
    });
  }, [azureResult]);

  const draft = useMemo<InvoiceDraft>(
    () => ({
      issueDate,
      currency,
      subtotal,
      taxLabel,
      taxAmount,
      total,
      notes,
      profile,
      items: selectedItems
    }),
    [currency, issueDate, notes, profile, selectedItems, subtotal, taxAmount, taxLabel, total]
  );

  const canPreview =
    selectedItems.length > 0 &&
    profile.fullName.trim().length >= 2 &&
    profile.idNumber.trim().length >= 2;

  useEffect(() => {
    if (!bootstrap || !canPreview) {
      setPreviewHtml("");
      setPreviewReady(false);
      return;
    }
    setPreviewReady(false);
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setBusy((current) => current ?? "preview");
      api
        .preview(draft, bootstrap.csrfToken, controller.signal)
        .then((html) => {
          setPreviewHtml(html);
          setPreviewReady(true);
        })
        .catch((reason: unknown) => {
          if (!(reason instanceof DOMException && reason.name === "AbortError")) {
            setError(messageFrom(reason));
          }
        })
        .finally(() => setBusy((current) => (current === "preview" ? null : current)));
    }, 260);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [bootstrap, canPreview, draft]);

  async function connectAzure(): Promise<void> {
    if (!bootstrap || pat.trim().length < 20) {
      setError("Introduce un PAT vigente con permiso Work Items: Read.");
      return;
    }
    setBusy("connect");
    clearMessages();
    try {
      const connection = await api.connect(pat.trim(), bootstrap.csrfToken);
      const detectedType =
        PREFERRED_TYPES.find((type) => connection.workItemTypes.includes(type)) ?? "";
      setWorkItemType(detectedType);
      setBootstrap({ ...bootstrap, azure: { ...bootstrap.azure, connected: true } });
      setPat("");
      await syncAzure(detectedType);
      setNotice("Azure conectado. Las credenciales solo viven durante esta sesion.");
    } catch (reason) {
      setError(messageFrom(reason));
    } finally {
      setBusy(null);
    }
  }

  async function disconnectAzure(): Promise<void> {
    if (!bootstrap) return;
    setBusy("connect");
    clearMessages();
    try {
      await api.disconnect(bootstrap.csrfToken);
      setBootstrap({ ...bootstrap, azure: { ...bootstrap.azure, connected: false } });
      setAzureResult(null);
      setSelectedIds(new Set());
      setNotice("La credencial se elimino de la memoria del servidor.");
    } catch (reason) {
      setError(messageFrom(reason));
    } finally {
      setBusy(null);
    }
  }

  async function syncAzure(selectedType = workItemType): Promise<void> {
    if (!bootstrap) return;
    setBusy("sync");
    clearMessages();
    try {
      const result = await api.workItems(assignee, selectedType || undefined);
      setAzureResult(result);
      setWorkItemType(result.workItemType);
      const latestIterationPath = result.iterations[0]?.path;
      setSelectedIds(
        new Set(
          result.items
            .filter((item) => item.iterationPath === latestIterationPath)
            .map((item) => item.azureId)
        )
      );
      if (result.items.length === 0) {
        setNotice("No se encontraron HUs para ese usuario en la ventana de cinco sprints.");
      }
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 401) {
        setBootstrap({ ...bootstrap, azure: { ...bootstrap.azure, connected: false } });
      }
      setError(messageFrom(reason));
    } finally {
      setBusy(null);
    }
  }

  function toggleItem(id: number): void {
    startTransition(() => {
      setSelectedIds((current) => {
        const next = new Set(current);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        return next;
      });
    });
  }

  function toggleSprint(items: AzureWorkItem[]): void {
    startTransition(() => {
      setSelectedIds((current) => {
        const next = new Set(current);
        const shouldSelect = items.some((item) => !next.has(item.azureId));
        for (const item of items) {
          if (shouldSelect) next.add(item.azureId);
          else next.delete(item.azureId);
        }
        return next;
      });
    });
  }

  async function handleSignature(event: ChangeEvent<HTMLInputElement>): Promise<void> {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      setError("La firma debe ser PNG, JPG o WEBP.");
      return;
    }
    if (file.size > MAX_SIGNATURE_BYTES) {
      setError("La firma no puede superar 1.5 MB.");
      return;
    }
    const signatureDataUrl = await readFileAsDataUrl(file);
    setProfile((current) => ({ ...current, signatureDataUrl }));
  }

  async function issueInvoice(): Promise<void> {
    if (!bootstrap || !canPreview) {
      setError("Completa el perfil y selecciona al menos una HU antes de emitir.");
      return;
    }
    setBusy("issue");
    clearMessages();
    try {
      await api.saveProfile(profile, bootstrap.csrfToken);
      const invoice = await api.issue(draft, bootstrap.csrfToken);
      setInvoices((current) => [invoice, ...current]);
      setNotice(`Factura ${String(invoice.number).padStart(3, "0")} emitida en HTML y PDF.`);
    } catch (reason) {
      setError(messageFrom(reason));
    } finally {
      setBusy(null);
    }
  }

  function clearMessages(): void {
    setError("");
    setNotice("");
  }

  if (busy === "boot") {
    return (
      <main className="boot-screen">
        <LoaderCircle className="spin" aria-hidden="true" />
        <p>Preparando la mesa de emision</p>
      </main>
    );
  }

  if (!bootstrap) {
    return (
      <main className="boot-screen error-screen">
        <CircleAlert aria-hidden="true" />
        <h1>No se pudo iniciar la aplicacion</h1>
        <p>{error}</p>
        <button type="button" className="button button-primary" onClick={() => window.location.reload()}>
          Reintentar
        </button>
      </main>
    );
  }

  const isConnected = bootstrap.azure.connected;

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand-block">
          <span className="brand-mark" aria-hidden="true">F</span>
          <div>
            <h1>Mesa de facturacion</h1>
            <p>{bootstrap.azure.project} / {bootstrap.azure.team}</p>
          </div>
        </div>
        <div className={`connection-chip ${isConnected ? "connected" : ""}`}>
          <span className="connection-dot" aria-hidden="true" />
          {isConnected ? "Azure conectado" : "Azure sin conexion"}
        </div>
      </header>

      <nav className="workflow-line" aria-label="Flujo de emision">
        <span className={isConnected ? "done" : "active"}><b>1</b> Conectar</span>
        <ChevronRight aria-hidden="true" />
        <span className={azureResult ? "done" : isConnected ? "active" : ""}><b>2</b> Seleccionar HUs</span>
        <ChevronRight aria-hidden="true" />
        <span className={selectedItems.length ? "active" : ""}><b>3</b> Emitir</span>
      </nav>

      {(error || notice) && (
        <div
          className={`status-banner ${error ? "is-error" : "is-success"}`}
          role={error ? "alert" : "status"}
          aria-live={error ? "assertive" : "polite"}
          aria-atomic="true"
        >
          {error ? <CircleAlert aria-hidden="true" /> : <Check aria-hidden="true" />}
          <span>{error || notice}</span>
          <button type="button" aria-label="Cerrar mensaje" onClick={clearMessages}><X aria-hidden="true" /></button>
        </div>
      )}

      <main className="workspace">
        <section className="control-column" aria-label="Compositor de factura">
          <div className="section-heading">
            <div><span className="section-kicker">Origen</span><h2>Trabajo facturable</h2></div>
            {isConnected && (
              <button type="button" className="icon-button" onClick={disconnectAzure} aria-label="Desconectar Azure" title="Desconectar Azure">
                <LogOut aria-hidden="true" />
              </button>
            )}
          </div>

          {!isConnected ? (
            <div className="connection-panel">
              <div className="connection-copy"><KeyRound aria-hidden="true" /><div><strong>Conexion temporal</strong><p>El PAT se valida y se conserva solo en memoria durante una hora.</p></div></div>
              <label className="field"><span>Personal Access Token</span><input type="password" value={pat} onChange={(event) => setPat(event.target.value)} autoComplete="new-password" placeholder="Azure DevOps PAT" /></label>
              <button type="button" className="button button-primary full-width" onClick={connectAzure} disabled={busy === "connect"}>
                {busy === "connect" ? <LoaderCircle className="spin" /> : <Cloud />}
                Conectar con Azure
              </button>
              <p className="security-note">Usa un PAT con permiso minimo <code>Work Items: Read</code>. Nunca se guarda en MongoDB.</p>
            </div>
          ) : (
            <div className="sync-controls">
              <label className="field grow"><span>Usuario asignado</span><input type="email" value={assignee} onChange={(event) => setAssignee(event.target.value)} /></label>
              {azureResult && (
                <label className="field"><span>Tipo de HU</span><select value={workItemType} onChange={(event) => setWorkItemType(event.target.value)}>{azureResult.availableWorkItemTypes.map((type) => <option key={type} value={type}>{type}</option>)}</select></label>
              )}
              <button type="button" className="button button-secondary sync-button" onClick={() => syncAzure()} disabled={busy === "sync"}>
                <RefreshCw className={busy === "sync" ? "spin" : ""} /> Sincronizar
              </button>
            </div>
          )}

          {isConnected && (
            <div className="work-list">
              <div className="list-summary"><span>{selectedItems.length} de {azureResult?.items.length ?? 0} seleccionadas</span><span>5 sprints, incluye el actual</span></div>
              {busy === "sync" && !azureResult ? (
                <div className="list-empty"><LoaderCircle className="spin" /><p>Consultando Azure DevOps</p></div>
              ) : groupedItems.length === 0 ? (
                <div className="list-empty"><FileText /><p>Sin HUs cargadas. Sincroniza para consultar los cinco sprints.</p></div>
              ) : groupedItems.map(({ iterationPath, iterationName, items }) => {
                const selectedCount = items.filter((item) => selectedIds.has(item.azureId)).length;
                return (
                  <div className="sprint-group" key={iterationPath}>
                    <button type="button" className="sprint-heading" onClick={() => toggleSprint(items)}>
                      <span>{iterationName}</span><small>{selectedCount}/{items.length}</small>
                    </button>
                    {items.map((item) => (
                      <label className={`work-row ${selectedIds.has(item.azureId) ? "selected" : ""}`} key={item.azureId}>
                        <input type="checkbox" checked={selectedIds.has(item.azureId)} onChange={() => toggleItem(item.azureId)} />
                        <span className="custom-check" aria-hidden="true">{selectedIds.has(item.azureId) && <Check />}</span>
                        <span className="work-id">HU {item.azureId}</span>
                        <span className="work-copy"><strong>{item.title}</strong><small>{item.state}{item.tags.length ? ` · ${item.tags.join(" · ")}` : ""}</small></span>
                      </label>
                    ))}
                  </div>
                );
              })}
            </div>
          )}

          <div className="section-heading invoice-fields-heading"><div><span className="section-kicker">Documento</span><h2>Datos de emision</h2></div></div>
          <div className="form-grid">
            <label className="field span-2"><span>Nombre del emisor</span><input value={profile.fullName} onChange={(event) => setProfile({ ...profile, fullName: event.target.value })} /></label>
            <label className="field span-2"><span>Rol o descripcion</span><input value={profile.role} onChange={(event) => setProfile({ ...profile, role: event.target.value })} /></label>
            <label className="field"><span>Tipo de documento</span><input value={profile.idLabel} onChange={(event) => setProfile({ ...profile, idLabel: event.target.value })} /></label>
            <label className="field"><span>Numero</span><input value={profile.idNumber} onChange={(event) => setProfile({ ...profile, idNumber: event.target.value })} /></label>
            <label className="field"><span>Telefono</span><input value={profile.phone} onChange={(event) => setProfile({ ...profile, phone: event.target.value })} /></label>
            <label className="field"><span>Estado visible</span><select value={profile.footerStatus} onChange={(event) => setProfile({ ...profile, footerStatus: event.target.value })}><option>Emitida</option><option>Pendiente</option><option>Pagada</option></select></label>
            <label className="field span-2"><span>Datos de pago</span><textarea rows={3} value={profile.paymentDetails} onChange={(event) => setProfile({ ...profile, paymentDetails: event.target.value })} placeholder={"Banco:\nCuenta:\nTitular:"} /></label>
            <div className="signature-control span-2"><div><span className="field-label">Firma</span><small>PNG, JPG o WEBP, maximo 1.5 MB</small></div><label className="button button-secondary upload-button"><Upload /> {profile.signatureDataUrl ? "Cambiar firma" : "Cargar firma"}<input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleSignature} /></label></div>
            <label className="field"><span>Fecha</span><input type="date" value={issueDate} onChange={(event) => setIssueDate(event.target.value)} /></label>
            <label className="field"><span>Moneda</span><select value={currency} onChange={(event) => setCurrency(event.target.value)}><option value="USD">USD</option><option value="COP">COP</option><option value="EUR">EUR</option></select></label>
            <label className="field"><span>Subtotal</span><input type="number" min="0" step="0.01" value={subtotal} onChange={(event) => setSubtotal(Number(event.target.value))} /></label>
            <label className="field"><span>Impuesto</span><input type="number" min="0" step="0.01" value={taxAmount} onChange={(event) => setTaxAmount(Number(event.target.value))} /></label>
            <label className="field"><span>Etiqueta de impuesto</span><input value={taxLabel} onChange={(event) => setTaxLabel(event.target.value)} /></label>
            <label className="field total-field"><span>Total manual</span><input type="number" min="0" step="0.01" value={total} onChange={(event) => setTotal(Number(event.target.value))} /></label>
            <label className="field span-2"><span>Notas</span><textarea rows={2} value={notes} onChange={(event) => setNotes(event.target.value)} /></label>
          </div>
        </section>

        <aside className="preview-column" aria-label="Vista previa de factura">
          <div className="preview-toolbar">
            <div><span>Vista previa A4</span><small>{busy === "preview" ? "Actualizando..." : `${selectedItems.length} conceptos · ${formatMoney(total, currency)}`}</small></div>
            <FileCheck2 aria-hidden="true" />
          </div>
          <div className="paper-stage">
            {previewHtml ? (
              <iframe title="Vista previa de la factura" srcDoc={previewHtml} sandbox="" />
            ) : (
              <div className="preview-empty"><FileText /><strong>La factura aparecera aqui</strong><p>Selecciona una HU y completa nombre y documento del emisor.</p></div>
            )}
          </div>
          <div className="issue-bar">
            <div><span>Destino local</span><code title={bootstrap.outputDirectory}>{bootstrap.outputDirectory}</code></div>
            <button type="button" className="button button-gold" onClick={issueInvoice} disabled={busy === "issue" || !canPreview || !previewReady}>
              {busy === "issue" ? <LoaderCircle className="spin" /> : <FileCheck2 />}
              Emitir HTML + PDF
            </button>
          </div>
        </aside>
      </main>

      <section className="history-section">
        <div className="section-heading"><div><span className="section-kicker">Archivo</span><h2>Emisiones recientes</h2></div><span className="history-count">{invoices.length} facturas</span></div>
        {invoices.length === 0 ? <p className="history-empty">Las facturas emitidas apareceran aqui con sus rutas locales.</p> : (
          <div className="history-table">
            {invoices.slice(0, 8).map((invoice) => (
              <div className="history-row" key={invoice.id}>
                <span className="history-number">#{String(invoice.number).padStart(3, "0")}</span>
                <span>{invoice.issueDate}</span>
                <span>{invoice.itemCount} HUs</span>
                <strong>{formatMoney(invoice.total, invoice.currency)}</strong>
                <span className="history-paths">
                  <code title={invoice.htmlPath}>HTML · {invoice.htmlPath}</code>
                  <code title={invoice.pdfPath}>PDF · {invoice.pdfPath}</code>
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function messageFrom(reason: unknown): string {
  return reason instanceof Error ? reason.message : "Ocurrio un error inesperado.";
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("No se pudo leer la firma."));
    reader.readAsDataURL(file);
  });
}

export default App;
