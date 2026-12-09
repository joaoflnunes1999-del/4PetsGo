const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/** Web: the workbook is downloaded (opens in Excel, Numbers, LibreOffice or Google Sheets). */
export async function saveXlsx(bytes: Uint8Array, fileName: string): Promise<boolean> {
  try {
    const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: XLSX_MIME }));
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    return true;
  } catch {
    return false;
  }
}

/** Web: the calendar event (.ics) is downloaded; Safari on iPhone and Mac offer to add it to Calendar. */
export async function saveIcs(text: string, fileName: string): Promise<boolean> {
  try {
    const url = URL.createObjectURL(new Blob([text], { type: 'text/calendar;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    return true;
  } catch {
    return false;
  }
}
