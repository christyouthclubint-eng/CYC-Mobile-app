import * as Linking from "expo-linking";

import { longDate } from "./format";
import type { Certificate } from "./types";

/** Address a QR code or shared link opens to check a certificate. */
export const verifyLink = (n: string) => Linking.createURL("/verify", { queryParams: { number: n } });

export const SIGNATORY = { name: "National President", role: "Christ Youth Club" };

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** The certificate as an A4 landscape page, for the PDF. */
export function certificateHtml(cert: Certificate, qrDataUrl?: string) {
  return `<!doctype html><html><head><meta charset="utf-8"><style>
  @page { size: A4 landscape; margin: 0 }
  body { margin:0; font-family: Helvetica, Arial, sans-serif; color:#1B1815 }
  .page { box-sizing:border-box; width:297mm; height:210mm; padding:18mm; background:#FFFDF8; border:10mm solid #F2C14E; position:relative }
  .crest { width:56px; height:56px; border-radius:28px; background:#B3261E; color:#fff; font-weight:800; display:flex; align-items:center; justify-content:center }
  .org { color:#B3261E; font-weight:700; letter-spacing:2px; margin-left:14px }
  h1 { font-size:46px; margin:10px 0 }
  .course { font-size:28px; color:#B3261E; font-weight:700 }
  .small { color:#6F6860; letter-spacing:1px }
  .foot { position:absolute; left:18mm; right:18mm; bottom:16mm; display:flex; justify-content:space-between; align-items:flex-end }
  .sig { border-top:1px solid #1B1815; padding-top:6px; width:220px }
  </style></head><body><div class="page">
  <div style="display:flex;align-items:center"><div class="crest">CYC</div><div class="org">CHRIST YOUTH CLUB</div></div>
  <p class="small" style="margin-top:36px">CERTIFICATE OF COMPLETION</p>
  <p class="small">This certifies that</p>
  <h1>${esc(cert.user_name ?? "CYC member")}</h1>
  <p class="small">has completed the course</p>
  <div class="course">${esc(cert.course_title)}</div>
  <div class="foot">
    <div><div class="small">COMPLETED</div><div>${esc(longDate(cert.completed_at))}</div>
      <div class="sig" style="margin-top:28px">${SIGNATORY.name}<br><span class="small">${SIGNATORY.role}</span></div></div>
    <div style="text-align:center">${qrDataUrl ? `<img src="${qrDataUrl}" width="110" height="110"/>` : ""}
      <div class="small">${esc(cert.certificate_number ?? "")}</div></div>
  </div></div></body></html>`;
}
