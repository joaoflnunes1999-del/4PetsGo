import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/** iPhone: the workbook is written to the cache, then the share sheet (Files, Mail…). */
export async function saveXlsx(bytes: Uint8Array, fileName: string): Promise<boolean> {
  try {
    const file = new File(Paths.cache, fileName);
    if (file.exists) file.delete();
    file.create();
    file.write(bytes);
    if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(file.uri, { mimeType: XLSX_MIME, dialogTitle: fileName, UTI: 'org.openxmlformats.spreadsheetml.sheet' });
    return true;
  } catch {
    return false;
  }
}
