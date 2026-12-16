export interface PdfExportOptions {
  filename: string;
  quality?: number;
  scale?: number;
  windowWidth?: number;
}

/**
 * Captures a DOM element at true 1:1 scale (stripping ancestor CSS preview scaling)
 * using html2canvas-pro (which supports Tailwind v4 oklch/oklab colors) and writes
 * a properly proportioned, multi-page A4 PDF via jsPDF.
 */
export async function exportElementToPdf(
  element: HTMLElement,
  options: PdfExportOptions
): Promise<void> {
  const { filename, quality = 0.95, scale = 2, windowWidth } = options;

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

    pdf.save(filename);
  } finally {
    element.removeAttribute(markerAttr);
  }
}
