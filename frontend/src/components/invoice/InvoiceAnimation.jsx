import { useEffect, useState } from "react";
import { Check, Printer } from "lucide-react";

import "./InvoiceAnimation.css";

/* ==========================================
   ANIMATION DURATION - 8 SECONDS
========================================== */

export const INVOICE_ANIMATION_DURATION = 8000;

/* ==========================================
   INVOICE ANIMATION
========================================== */

export default function InvoiceAnimation({
  invoice,
  image,
}) {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (!image) return;

    const start = performance.now();

    let frame;

    const animate = (time) => {
      const elapsed = time - start;

      const percentage = Math.min(
        Math.floor(
          (elapsed / INVOICE_ANIMATION_DURATION) * 100
        ),
        100
      );

      setProgress(percentage);

      if (percentage < 100) {
        frame = requestAnimationFrame(animate);
      }
    };

    frame = requestAnimationFrame(animate);

    return () => cancelAnimationFrame(frame);
  }, [image]);

  /* ==========================================
     STATUS MESSAGE
  ========================================== */

  const getStatus = () => {
    if (!image) {
      return "Preparing Invoice...";
    }

    if (progress < 20) {
      return "Generating Invoice...";
    }

    if (progress < 80) {
      return "Printing Your Invoice...";
    }

    if (progress < 95) {
      return "Finalizing Your PDF...";
    }

    return "Invoice Ready!";
  };

  return (
    <div
      className="invoice-animation-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Generating invoice"
    >
      <div className="invoice-animation-container">

        {/* ==========================================
            PRINTER MACHINE
        ========================================== */}

        <div className="printer-wrapper">

          <div className="printer-machine">

            <div className="printer-highlight" />

            <div className="printer-brand">
              <Printer size={22} />
              <span>Billing Management</span>
            </div>

            <div className="printer-lights">
              <span className="printer-light green" />
              <span className="printer-light blue" />
            </div>

            <div className="printer-slot" />

          </div>

          {/* ==========================================
              ACTUAL HIGHLIGHTED INVOICE PAPER
          ========================================== */}

          <div className="printer-paper-mask">

            {image && (
              <div
                className="printer-paper"
                style={{
                  animationDuration:
                    `${INVOICE_ANIMATION_DURATION}ms`,
                }}
              >
                <img
                  src={image}
                  alt="Generated invoice"
                  className="printer-invoice-image"
                />
              </div>
            )}

          </div>

        </div>

        {/* ==========================================
            STATUS MESSAGE
        ========================================== */}

        <div className="printer-status">

          {progress >= 95 ? (
            <div className="printer-success">
              <Check size={22} strokeWidth={3} />
            </div>
          ) : (
            <div className="printer-loader" />
          )}

          <h2>{getStatus()}</h2>

          <p>{invoice.invoiceNumber}</p>

        </div>

        {/* ==========================================
            PROGRESS BAR
        ========================================== */}

        <div className="printer-progress-section">

          <div
            className="printer-progress-track"
            role="progressbar"
            aria-valuenow={progress}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Invoice generation progress"
          >
            <div
              className="printer-progress-fill"
              style={{
                width: `${progress}%`,
              }}
            />
          </div>

          <div className="printer-progress-info">

            <span>
              {progress >= 95
                ? "Preparing to save & download..."
                : "Generating your PDF..."}
            </span>

            <span className="printer-percentage">
              {progress}%
            </span>

          </div>

        </div>

      </div>
    </div>
  );
}