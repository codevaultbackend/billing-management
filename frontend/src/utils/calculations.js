export const round = (value) =>
  Math.round((Number(value) + Number.EPSILON) * 100) / 100;

export const formatCurrency = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);

/* ITEM CALCULATION */

export function calculateItem(item) {
  const quantity = Math.max(0, Number(item.quantity) || 0);
  const rate = Math.max(0, Number(item.rate) || 0);
  const discount = Math.min(
    100,
    Math.max(0, Number(item.discount) || 0)
  );
  const gstRate = Math.max(0, Number(item.gstRate) || 0);

  const grossAmount = round(quantity * rate);
  const discountAmount = round(
    grossAmount * discount / 100
  );

  const taxableAmount = round(
    grossAmount - discountAmount
  );

  const taxAmount = round(
    taxableAmount * gstRate / 100
  );

  return {
    grossAmount,
    discountAmount,
    taxableAmount,
    taxAmount,
    totalAmount: round(taxableAmount + taxAmount),
  };
}

/* INVOICE CALCULATION */

export function calculateInvoice(items, taxType) {
  let subtotal = 0;
  let discount = 0;
  let taxableAmount = 0;
  let cgst = 0;
  let sgst = 0;
  let igst = 0;

  const taxGroups = {};

  items.forEach((item) => {
    const result = calculateItem(item);

    subtotal += result.grossAmount;
    discount += result.discountAmount;
    taxableAmount += result.taxableAmount;

    const gstRate = Number(item.gstRate) || 0;

    const itemCgst =
      taxType === "intra"
        ? round(result.taxableAmount * gstRate / 200)
        : 0;

    const itemSgst = itemCgst;

    const itemIgst =
      taxType === "inter" ? result.taxAmount : 0;

    cgst += itemCgst;
    sgst += itemSgst;
    igst += itemIgst;

    const key = `${item.hsn || "N/A"}-${gstRate}`;

    if (!taxGroups[key]) {
      taxGroups[key] = {
        hsn: item.hsn || "N/A",
        gstRate,
        taxableAmount: 0,
        cgst: 0,
        sgst: 0,
        igst: 0,
      };
    }

    taxGroups[key].taxableAmount += result.taxableAmount;
    taxGroups[key].cgst += itemCgst;
    taxGroups[key].sgst += itemSgst;
    taxGroups[key].igst += itemIgst;
  });

  const taxAmount = round(cgst + sgst + igst);

  const beforeRoundOff = round(
    taxableAmount + taxAmount
  );

  const totalAmount = Math.round(beforeRoundOff);

  return {
    subtotal: round(subtotal),
    discount: round(discount),
    taxableAmount: round(taxableAmount),
    cgst: round(cgst),
    sgst: round(sgst),
    igst: round(igst),
    taxAmount,
    roundOff: round(totalAmount - beforeRoundOff),
    totalAmount,
    taxSummary: Object.values(taxGroups).map((group) => ({
      ...group,
      taxableAmount: round(group.taxableAmount),
      cgst: round(group.cgst),
      sgst: round(group.sgst),
      igst: round(group.igst),
    })),
  };
}

/* AMOUNT IN WORDS */

const ones = [
  "", "One", "Two", "Three", "Four",
  "Five", "Six", "Seven", "Eight", "Nine",
  "Ten", "Eleven", "Twelve", "Thirteen",
  "Fourteen", "Fifteen", "Sixteen",
  "Seventeen", "Eighteen", "Nineteen",
];

const tens = [
  "", "", "Twenty", "Thirty", "Forty",
  "Fifty", "Sixty", "Seventy", "Eighty", "Ninety",
];

function numberToWords(number) {
  const n = Math.floor(number);

  if (n < 20) return ones[n];

  if (n < 100) {
    return `${tens[Math.floor(n / 10)]} ${ones[n % 10]}`.trim();
  }

  if (n < 1000) {
    return `${ones[Math.floor(n / 100)]} Hundred ${
      numberToWords(n % 100)
    }`.trim();
  }

  if (n < 100000) {
    return `${numberToWords(Math.floor(n / 1000))} Thousand ${
      numberToWords(n % 1000)
    }`.trim();
  }

  if (n < 10000000) {
    return `${numberToWords(Math.floor(n / 100000))} Lakh ${
      numberToWords(n % 100000)
    }`.trim();
  }

  return `${numberToWords(Math.floor(n / 10000000))} Crore ${
    numberToWords(n % 10000000)
  }`.trim();
}

export function amountInWords(amount) {
  const totalPaise = Math.round(Number(amount) * 100);
  const rupees = Math.floor(totalPaise / 100);
  const paise = totalPaise % 100;

  return `INR ${numberToWords(rupees) || "Zero"}${
    paise ? ` and ${numberToWords(paise)} Paise` : ""
  } Only`;
}