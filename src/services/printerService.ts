
/// <reference types="w3c-web-usb" />

export class PrinterService {
  private device: USBDevice | null = null;

  async connect() {
    try {
      this.device = await navigator.usb.requestDevice({
        filters: [] // You can add specific vendorId/productId filters here if known
      });
      await this.device.open();
      if (this.device.configuration === null) {
        await this.device.selectConfiguration(1);
      }
      await this.device.claimInterface(0);
      return true;
    } catch (error) {
      console.error('USB Connection Error:', error);
      return false;
    }
  }

  async print(data: Uint8Array) {
    if (!this.device) {
      throw new Error('Printer not connected');
    }

    // Find the bulk out endpoint
    const interface_ = this.device.configuration?.interfaces[0];
    const alternate = interface_?.alternates[0];
    const endpoint = alternate?.endpoints.find(e => e.direction === 'out' && e.type === 'bulk');

    if (!endpoint) {
      throw new Error('No bulk out endpoint found');
    }

    await this.device.transferOut(endpoint.endpointNumber, data);
  }

  // ESC/POS Commands
  static ESC = 0x1B;
  static GS = 0x1D;
  static LF = 0x0A;

  static commands = {
    INIT: new Uint8Array([PrinterService.ESC, 0x40]),
    ALIGN_LEFT: new Uint8Array([PrinterService.ESC, 0x61, 0x00]),
    ALIGN_CENTER: new Uint8Array([PrinterService.ESC, 0x61, 0x01]),
    ALIGN_RIGHT: new Uint8Array([PrinterService.ESC, 0x61, 0x02]),
    BOLD_ON: new Uint8Array([PrinterService.ESC, 0x45, 0x01]),
    BOLD_OFF: new Uint8Array([PrinterService.ESC, 0x45, 0x00]),
    DOUBLE_HEIGHT_ON: new Uint8Array([PrinterService.ESC, 0x21, 0x10]),
    DOUBLE_WIDTH_ON: new Uint8Array([PrinterService.ESC, 0x21, 0x20]),
    TEXT_SIZE_NORMAL: new Uint8Array([PrinterService.ESC, 0x21, 0x00]),
    CUT: new Uint8Array([PrinterService.GS, 0x56, 0x41, 0x03]),
    DRAWER_KICK: new Uint8Array([PrinterService.ESC, 0x70, 0x00, 0x19, 0xFA]),
  };

  generateReceipt(transaction: any, settings: any) {
    const encoder = new TextEncoder();
    const chunks: Uint8Array[] = [];

    const add = (data: Uint8Array) => chunks.push(data);
    const addText = (text: string) => chunks.push(encoder.encode(text + '\n'));

    add(PrinterService.commands.INIT);
    
    // Header
    add(PrinterService.commands.ALIGN_CENTER);
    add(PrinterService.commands.BOLD_ON);
    add(PrinterService.commands.DOUBLE_HEIGHT_ON);
    addText(settings.store_name || 'Reyz Coffee');
    add(PrinterService.commands.TEXT_SIZE_NORMAL);
    add(PrinterService.commands.BOLD_OFF);
    addText(settings.store_address || '');
    addText(settings.store_phone || '');
    addText('--------------------------------');

    // Transaction Info
    add(PrinterService.commands.ALIGN_LEFT);
    addText(`No: ${transaction.invoice_no}`);
    addText(`Tgl: ${new Date(transaction.created_at || Date.now()).toLocaleString()}`);
    addText(`Kasir: ${transaction.cashier_name || 'Staff'}`);
    addText('--------------------------------');

    // Items
    transaction.items.forEach((item: any) => {
      const name = item.name.substring(0, 20);
      const qty = item.quantity.toString().padStart(2);
      const price = (item.price * item.quantity).toLocaleString('id-ID').padStart(10);
      addText(`${name}`);
      addText(`${qty} x ${item.price.toLocaleString('id-ID')} ${price}`);
    });
    addText('--------------------------------');

    // Totals
    add(PrinterService.commands.ALIGN_RIGHT);
    addText(`Subtotal: Rp ${transaction.total_amount.toLocaleString('id-ID')}`);
    if (transaction.discount > 0) addText(`Diskon: Rp ${transaction.discount.toLocaleString('id-ID')}`);
    addText(`Pajak: Rp ${transaction.tax.toLocaleString('id-ID')}`);
    add(PrinterService.commands.BOLD_ON);
    addText(`TOTAL: Rp ${transaction.payable_amount.toLocaleString('id-ID')}`);
    add(PrinterService.commands.BOLD_OFF);
    addText('--------------------------------');
    addText(`Bayar: Rp ${transaction.paid_amount.toLocaleString('id-ID')}`);
    addText(`Kembali: Rp ${transaction.change_amount.toLocaleString('id-ID')}`);

    // Footer
    add(PrinterService.commands.ALIGN_CENTER);
    addText('\nTerima Kasih');
    addText('Selamat Menikmati!\n\n');
    
    add(PrinterService.commands.CUT);

    // Combine all chunks
    const totalLength = chunks.reduce((acc, chunk) => acc + chunk.length, 0);
    const result = new Uint8Array(totalLength);
    let offset = 0;
    chunks.forEach(chunk => {
      result.set(chunk, offset);
      offset += chunk.length;
    });

    return result;
  }
}

export const printer = new PrinterService();
