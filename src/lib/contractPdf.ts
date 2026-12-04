import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

/** iPhone: the contract becomes a PDF file, then the share sheet (Files, Mail, Messages…). */
export async function saveContractPdf(html: string, fileName: string): Promise<boolean> {
  try {
    const { uri } = await Print.printToFileAsync({ html });
    if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: fileName, UTI: 'com.adobe.pdf' });
    return true;
  } catch {
    return false;
  }
}
