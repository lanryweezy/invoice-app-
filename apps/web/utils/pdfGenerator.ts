export interface PdfExportOptions {
  filename: string;
  quality?: number;
  scale?: number;
  windowWidth?: number;
}

async function buildJsPdfFromElement(
  element: HTMLElement,
  options: Omit<PdfExportOptions, 'filename'>
) {
  const { quality = 0.95, scale = 2, windowWidth } = options;

  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Continue even if font loading check rejects
    }
  }

  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
    import('html2canvas-pro'),
    import('jspdf'),
  ]);

  const markerAttr = 'data-pdf-capture-target';
  element.setAttribute(markerAttr, 'true');

  try {
    const canvas = await html2canvas(element, {
      scale,
      useCORS: true,
      allowTaint: false,
      logging: false,
      backgroundColor: '#ffffff',
      ...(windowWidth ? { windowWidth } : {}),
      onclone: (clonedDoc) => {
        const clonedEl = clonedDoc.querySelector(`[${markerAttr}="true"]`) as HTMLElement | null;
        if (!clonedEl) return;

        // Reset CSS scale transforms on ancestors (e.g., responsive preview scale wrapper)
        let parent = clonedEl.parentElement;
        while (parent) {
          if (parent.style.transform && parent.style.transform !== 'none') {
            parent.style.transform = 'none';
          }
          parent = parent.parentElement;
        }

        clonedEl.style.transform = 'none';
        clonedEl.style.boxShadow = 'none';
        clonedEl.style.borderRadius = '0';
        clonedEl.style.border = 'none';
      },
    });

    const imgData = canvas.toDataURL('image/jpeg', quality);

    const pdf = new jsPDF('p', 'mm', 'a4');
    const pdfWidth = pdf.internal.pageSize.getWidth();
    const pdfHeight = pdf.internal.pageSize.getHeight();

    const imgWidth = pdfWidth;
    const imgHeight = (canvas.height * pdfWidth) / canvas.width;

    let heightLeft = imgHeight;
    let position = 0;

    pdf.addImage(imgData, 'JPEG', 0, position, imgWidth, imgHeight, undefined, 'FAST');
    heightLeft -= pdfHeight;

    // Add continuation pages if content exceeds a single A4 page (2mm rounding tolerance)
    while (heightLeft > 2) {
      position -= pdfHeight;
      pdf.addPage();
      pdf.addImage(imgData, 'JPEG', 0, position, imgWidth, imgHeight, undefined, 'FAST');
      heightLeft -= pdfHeight;
    }

    return pdf;
  } finally {
    element.removeAttribute(markerAttr);
  }
}

/**
 * Captures a DOM element at true 1:1 scale (stripping ancestor CSS preview scaling)
 * using html2canvas-pro (which supports Tailwind v4 oklch/oklab colors) and downloads
 * a properly proportioned, multi-page A4 PDF via jsPDF.
 */
export async function exportElementToPdf(
  element: HTMLElement,
  options: PdfExportOptions
): Promise<void> {
  const pdf = await buildJsPdfFromElement(element, options);
  pdf.save(options.filename);
}

/**
 * Generates an in-memory PDF Blob from the invoice element so it can be attached
 * directly to WhatsApp / native share sheets via Web Share API Level 2.
 */
export async function generatePdfBlob(
  element: HTMLElement,
  options: Omit<PdfExportOptions, 'filename'> = {}
): Promise<Blob> {
  const pdf = await buildJsPdfFromElement(element, options);
  return pdf.output('blob');
}

/**
 * Attempts to share the generated A4 PDF file directly using the Web Share API
 * (e.g., straight into WhatsApp on Android/iOS). Returns 'shared' if native file
 * sharing succeeded, 'cancelled' if the user aborted, or 'unsupported' if the
 * browser does not support file sharing (caller should fall back to wa.me link).
 */
export async function shareElementAsPdfFile(
  element: HTMLElement,
  options: PdfExportOptions & { title: string; text: string }
): Promise<'shared' | 'cancelled' | 'unsupported'> {
  if (typeof navigator === 'undefined' || typeof navigator.share !== 'function' || typeof File === 'undefined') {
    return 'unsupported';
  }

  const blob = await generatePdfBlob(element, options);
  const file = new File([blob], options.filename, { type: 'application/pdf' });

  if (typeof navigator.canShare === 'function' && !navigator.canShare({ files: [file] })) {
    return 'unsupported';
  }

  try {
    await navigator.share({
      title: options.title,
      text: options.text,
      files: [file],
    });
    return 'shared';
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      return 'cancelled';
    }
    return 'unsupported';
  }
}
