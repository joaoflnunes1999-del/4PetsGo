/**
 * Web: the contract opens in the browser's print dialog (an invisible frame), where « Enregistrer au format PDF »
 * saves it. Nothing leaves the browser.
 */
export async function saveContractPdf(html: string, _fileName: string): Promise<boolean> {
  try {
    const frame = document.createElement('iframe');
    frame.setAttribute('aria-hidden', 'true');
    Object.assign(frame.style, { position: 'fixed', right: '0', bottom: '0', width: '0', height: '0', border: '0' });
    document.body.appendChild(frame);
    const doc = frame.contentDocument;
    if (!doc || !frame.contentWindow) return false;
    doc.open();
    doc.write(html);
    doc.close();
    await new Promise((r) => setTimeout(r, 250));
    frame.contentWindow.focus();
    frame.contentWindow.print();
    setTimeout(() => frame.remove(), 60_000);
    return true;
  } catch {
    return false;
  }
}
