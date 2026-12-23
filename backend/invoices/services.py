from decimal import Decimal, ROUND_HALF_UP
from uuid import uuid4

from num2words import num2words


ZERO = Decimal("0.00")
MONEY = Decimal("0.01")
MAX_MONEY = Decimal("99999999999999.99")


def money(value):

    return Decimal(value).quantize(
        MONEY,
        rounding=ROUND_HALF_UP
    )


def amount_in_words(amount):

    paise_total = int(money(amount) * 100)

    rupees, paise = divmod(paise_total, 100)

    def words(number):

        return num2words(
            number,
            lang="en_IN"
        ).replace(",", "").replace("-", " ").title()

    result = f"INR {words(rupees)}"

    if paise:
        result += f" And {words(paise)} Paise"

    return result + " Only"


def calculate_invoice(items, tax_type):

    totals = dict.fromkeys(
        [
            "subtotal",
            "discount",
            "taxable_amount",
            "cgst",
            "sgst",
            "igst"
        ],
        ZERO
    )

    rows = []
    groups = {}

    for item in items:

        quantity = item["quantity"]
        rate = item["rate"]
        percent = item["discount"]
        gst_rate = item["gstRate"]

        gross = money(quantity * rate)

        discount_amount = money(
            gross * percent / 100
        )

        taxable = gross - discount_amount

        cgst = ZERO
        sgst = ZERO
        igst = ZERO

        if tax_type == "intra":

            cgst = money(
                taxable * gst_rate / 200
            )

            sgst = cgst

        elif tax_type == "inter":

            igst = money(
                taxable * gst_rate / 100
            )

        tax = cgst + sgst + igst

        totals["subtotal"] += gross
        totals["discount"] += discount_amount
        totals["taxable_amount"] += taxable
        totals["cgst"] += cgst
        totals["sgst"] += sgst
        totals["igst"] += igst

        rows.append({

            "id": str(uuid4()),

            "description": item["description"],
            "hsn": item["hsn"],
            "quantity": str(quantity),
            "rate": str(rate),
            "unit": item["unit"],
            "discount": str(percent),
            "gstRate": str(gst_rate),

            "grossAmount": str(gross),
            "discountAmount": str(discount_amount),
            "taxableAmount": str(taxable),

            "cgst": str(cgst),
            "sgst": str(sgst),
            "igst": str(igst),

            "taxAmount": str(tax),

            "totalAmount": str(taxable + tax)

        })

        group = groups.setdefault(

            (item["hsn"], gst_rate),

            {
                "hsn": item["hsn"],
                "gstRate": str(gst_rate),
                "taxableAmount": ZERO,
                "cgst": ZERO,
                "sgst": ZERO,
                "igst": ZERO
            }
        )

        group["taxableAmount"] += taxable
        group["cgst"] += cgst
        group["sgst"] += sgst
        group["igst"] += igst

    total_tax = (
        totals["cgst"]
        + totals["sgst"]
        + totals["igst"]
    )

    before_round = (
        totals["taxable_amount"] + total_tax
    )

    grand = before_round.quantize(
        Decimal("1"),
        rounding=ROUND_HALF_UP
    )

    totals.update(

        total_tax=total_tax,

        round_off=money(
            grand - before_round
        ),

        total_amount=money(grand)
    )

    if any(
        abs(value) > MAX_MONEY
        for value in totals.values()
    ):

        raise ValueError(
            "Invoice amount exceeds the supported limit."
        )

    return {

        **totals,

        "items": rows,

        "tax_summary": [

            {
                key: str(value)
                if isinstance(value, Decimal)
                else value

                for key, value in group.items()
            }

            for group in groups.values()
        ],

        "amount_in_words": amount_in_words(grand),

        "tax_amount_in_words": amount_in_words(total_tax)
    }


def company_snapshot(company):

    config = (
        company.invoice_config
        if isinstance(company.invoice_config, dict)
        else {}
    )

    return {

        "id": company.pk,
        "name": company.name,
        "company_code": company.company_code,

        "logo": company.logo.url
        if company.logo else "",

        "address": company.address,
        "gstin": company.gstin,
        "state": company.state,
        "state_code": company.state_code,

        "invoice_config": config
    }


def next_invoice_number(company):

    from .models import Invoice

    config = (
        company.invoice_config
        if isinstance(company.invoice_config, dict)
        else {}
    )

    prefix = str(
        config.get("invoice_prefix") or "INV"
    ).strip().upper()[:70]

    numbers = Invoice.objects.filter(

        company=company,

        invoice_number__istartswith=prefix + "-"

    ).values_list(
        "invoice_number",
        flat=True
    )

    highest = 0

    for number in numbers.iterator():

        suffix = number[len(prefix) + 1:]

        if suffix.isascii() and suffix.isdigit():

            highest = max(
                highest,
                int(suffix)
            )

    return f"{prefix}-{highest + 1:04d}"