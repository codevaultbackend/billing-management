import json
import logging
import re
import secrets

from decimal import Decimal, InvalidOperation
from pathlib import Path

import httplib2

from google.auth.exceptions import GoogleAuthError
from google.oauth2 import service_account
from google_auth_httplib2 import AuthorizedHttp
from googleapiclient.discovery import build
from googleapiclient.errors import HttpError

from django.conf import settings
from django.db import transaction
from django.db.models import Max
from django.utils import timezone

from companies.models import Company

from .models import Invoice


logger = logging.getLogger(__name__)


# ==========================================
# GOOGLE SHEETS CONFIGURATION
# ==========================================

SCOPES = [
    "https://www.googleapis.com/auth/spreadsheets"
]

MONTHS = (
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
)


# ==========================================
# MONTHLY SHEET HEADERS
# ==========================================

HEADERS = [
    "Invoice ID",
    "Invoice Number",
    "Invoice Date",
    "Company",
    "Buyer Name",
    "Buyer GSTIN",
    "Ship To Name",
    "Ship To GSTIN",
    "Tax Type",
    "Subtotal",
    "Discount",
    "Taxable Amount",
    "CGST",
    "SGST",
    "IGST",
    "Total Tax",
    "Round Off",
    "Total Amount",
    "Created At",
]

DRAFT_HEADER = "Draft Total (Sheets)"

ALL_HEADERS = HEADERS + [DRAFT_HEADER]

DETAIL_MARKER = "Invoice UUID"

DRAFT_TOTAL_CELL = "B6"

EXTRA_ITEM_ROWS = 5


# ==========================================
# INVOICE ITEMS HEADERS
# ==========================================

ITEM_HEADERS = [
    "Description",
    "HSN/SAC",
    "Qty",
    "Rate",
    "Unit",
    "Disc %",
    "GST %",
    "Gross",
    "Discount",
    "Taxable",
    "CGST",
    "SGST",
    "IGST",
    "Total",
]


# ==========================================
# SHEET FORMATTING
# ==========================================

EDITABLE_FORMAT = {

    "backgroundColor": {
        "red": 0.91,
        "green": 0.95,
        "blue": 1.0
    },

    "wrapStrategy": "WRAP",

}


HEADING_FORMAT = {

    "backgroundColor": {
        "red": 0.12,
        "green": 0.23,
        "blue": 0.42
    },

    "textFormat": {
        "bold": True,

        "foregroundColor": {
            "red": 1,
            "green": 1,
            "blue": 1,
        },
    },

    "wrapStrategy": "WRAP",

}


MONEY_FORMAT = {

    "numberFormat": {
        "type": "NUMBER",
        "pattern": "#,##0.00",
    },

}


# ==========================================
# CUSTOM EXCEPTION
# ==========================================

class SheetSyncError(Exception):
    pass


# ==========================================
# MONTH TAB NAME
# ==========================================

def month_title(invoice_date):

    return (
        f"{MONTHS[invoice_date.month - 1]} "
        f"{invoice_date.year}"
    )


# ==========================================
# GOOGLE SHEET RANGE
# ==========================================

def a1_range(title, cells):

    safe_title = title.replace(
        chr(39),
        chr(39) * 2
    )

    return f"'{safe_title}'!{cells}"


# ==========================================
# INVOICE DETAIL TAB NAME
# ==========================================

def detail_title(invoice):

    label = re.sub(
        r"[^A-Za-z0-9 _-]",
        "_",
        invoice.invoice_number
    )[:35]

    return f"Invoice {label} - {invoice.pk.hex}"


# ==========================================
# INTERNAL GOOGLE SHEET LINK
# ==========================================

def sheet_link(spreadsheet_id, sheet_id, cell="A1"):

    return (
        f"https://docs.google.com/spreadsheets/d/"
        f"{spreadsheet_id}/edit"
        f"#gid={sheet_id}&range={cell}"
    )


# ==========================================
# GOOGLE API CLIENT
# ==========================================

def build_client():

    filename = settings.GOOGLE_SERVICE_ACCOUNT_FILE

    if not filename or not Path(filename).is_file():

        raise SheetSyncError(
            "Google service account file is not configured."
        )

    credentials = (
        service_account.Credentials.from_service_account_file(
            filename,
            scopes=SCOPES
        )
    )

    http = AuthorizedHttp(
        credentials,
        http=httplib2.Http(
            timeout=settings.GOOGLE_SHEETS_TIMEOUT
        ),
        max_refresh_attempts=1,
    )

    return build(
        "sheets",
        "v4",
        http=http,
        cache_discovery=False,
        static_discovery=True,
    )


# ==========================================
# SAFE ERROR HANDLING
# ==========================================

def safe_error(exc):

    if isinstance(exc, SheetSyncError):
        return str(exc)

    if isinstance(exc, HttpError):

        code = exc.resp.status

        messages = {

            400:
                "Invalid Google Sheets request, layout "
                "or spreadsheet limit.",

            401:
                "Google authentication failed.",

            403:
                "Check Google API, Editor access or quota.",

            404:
                "Spreadsheet not found. Check ID and access.",

            429:
                "Google API rate limit exceeded. Retry later.",

        }

        return (
            f"Google HTTP {code}: "
            f"{messages.get(code, 'Google request failed.')}"
        )

    if isinstance(exc, GoogleAuthError):

        return "Google authentication or connection failed."

    return (
        f"Sheets synchronization failed "
        f"({type(exc).__name__})."
    )


# ==========================================
# RECORD FAILED SYNCHRONIZATION
# ==========================================

def _record_failure(invoice_id, message):

    Invoice.objects.filter(

        pk=invoice_id,

        sheet_detail_linked_at__isnull=True,

        sheet_sync_status__in=[

            Invoice.SheetSyncStatus.PENDING,

            Invoice.SheetSyncStatus.FAILED,

            Invoice.SheetSyncStatus.SYNCED,

        ],

    ).update(

        sheet_sync_status=(
            Invoice.SheetSyncStatus.FAILED
        ),

        sheet_sync_error=message[:500],

        sheet_sync_attempted_at=timezone.now(),

    )

    logger.warning(
        "Invoice %s Sheets sync failed: %s",
        invoice_id,
        message,
    )


# ==========================================
# RESERVE SPREADSHEET DESTINATION
# ==========================================

def _reserve_destination(invoice_id):

    company_id = Invoice.objects.values_list(
        "company_id",
        flat=True
    ).get(pk=invoice_id)

    with transaction.atomic():

        company = Company.objects.select_for_update().get(
            pk=company_id
        )

        invoice = Invoice.objects.select_for_update().get(
            pk=invoice_id
        )

        if (

            invoice.sheet_sync_status
            == Invoice.SheetSyncStatus.SYNCED

            and invoice.sheet_detail_linked_at is not None

        ):

            return invoice, False

        if invoice.sheet_sync_status not in (

            Invoice.SheetSyncStatus.PENDING,

            Invoice.SheetSyncStatus.FAILED,

            Invoice.SheetSyncStatus.SYNCED,

        ):

            raise SheetSyncError(
                "Invoice is not queued for synchronization."
            )

        if invoice.sheet_row is None:

            sheet_id = company.google_sheet_id.strip()

            if not sheet_id:

                raise SheetSyncError(
                    "Company Google spreadsheet ID is missing."
                )

            if Invoice.objects.filter(

                sheet_spreadsheet_id=sheet_id

            ).exclude(

                company_id=company_id

            ).exists():

                raise SheetSyncError(
                    "Spreadsheet belongs to another company."
                )

            tab = month_title(
                invoice.invoice_date
            )

            last_row = Invoice.objects.filter(

                sheet_spreadsheet_id=sheet_id,

                sheet_tab=tab

            ).aggregate(
                last=Max("sheet_row")
            )["last"]

            invoice.sheet_spreadsheet_id = sheet_id

            invoice.sheet_tab = tab

            invoice.sheet_row = max(
                1,
                last_row or 1
            ) + 1

        invoice.sheet_sync_attempted_at = timezone.now()

        invoice.save(
            update_fields=[

                "sheet_spreadsheet_id",

                "sheet_tab",

                "sheet_row",

                "sheet_sync_attempted_at",

            ]
        )

        return invoice, True


# ==========================================
# FETCH ALL SPREADSHEET TABS
# ==========================================

def _sheets(client, spreadsheet_id):

    response = client.spreadsheets().get(

        spreadsheetId=spreadsheet_id,

        fields=(
            "sheets(properties("
            "sheetId,title,"
            "gridProperties(rowCount,columnCount)"
            "))"
        ),

    ).execute(num_retries=0)

    return [

        sheet["properties"]

        for sheet in response.get("sheets", [])

    ]


# ==========================================
# FIND SHEET BY TITLE
# ==========================================

def _sheet_properties(
    client,
    spreadsheet_id,
    title
):

    return next(

        (

            properties

            for properties in _sheets(
                client,
                spreadsheet_id
            )

            if properties["title"] == title

        ),

        None,

    )


# ==========================================
# CREATE MONTHLY TAB IF MISSING
# ==========================================

def _ensure_sheet(
    client,
    spreadsheet_id,
    title,
    row_number
):

    properties = _sheet_properties(
        client,
        spreadsheet_id,
        title
    )

    if properties is None:

        try:

            result = client.spreadsheets().batchUpdate(

                spreadsheetId=spreadsheet_id,

                body={

                    "requests": [

                        {

                            "addSheet": {

                                "properties": {

                                    "title": title,

                                    "gridProperties": {

                                        "rowCount": max(
                                            1000,
                                            row_number
                                        ),

                                        "columnCount": 26,

                                        "frozenRowCount": 1,

                                    },

                                }

                            }

                        }

                    ]

                },

            ).execute(num_retries=0)

            properties = (
                result["replies"][0]
                ["addSheet"]["properties"]
            )

        except HttpError as exc:

            if exc.resp.status != 400:
                raise

            properties = _sheet_properties(
                client,
                spreadsheet_id,
                title
            )

            if properties is None:
                raise

    grid = properties.get(
        "gridProperties"
    )

    if not grid:

        raise SheetSyncError(
            "Monthly tab is not a normal spreadsheet grid."
        )

    requests = []

    if grid["rowCount"] < row_number:

        requests.append({

            "appendDimension": {

                "sheetId": properties["sheetId"],

                "dimension": "ROWS",

                "length": max(
                    1000,
                    row_number - grid["rowCount"]
                ),

            }

        })

    if grid["columnCount"] < len(ALL_HEADERS):

        requests.append({

            "appendDimension": {

                "sheetId": properties["sheetId"],

                "dimension": "COLUMNS",

                "length": (
                    len(ALL_HEADERS)
                    - grid["columnCount"]
                ),

            }

        })

    if requests:

        client.spreadsheets().batchUpdate(

            spreadsheetId=spreadsheet_id,

            body={
                "requests": requests
            },

        ).execute(num_retries=0)

    return properties


# ==========================================
# MONTHLY INVOICE VALUES
# ==========================================

def invoice_values(invoice):

    company = invoice.company_details or {}

    buyer = invoice.buyer_details or {}

    consignee = invoice.consignee_details or {}

    return [

        str(invoice.pk),

        invoice.invoice_number,

        invoice.invoice_date.isoformat(),

        company.get("name") or invoice.company.name,

        buyer.get("name") or "",

        buyer.get("gstin") or "",

        consignee.get("name") or "",

        consignee.get("gstin") or "",

        invoice.get_tax_type_display(),

        float(invoice.subtotal),

        float(invoice.discount),

        float(invoice.taxable_amount),

        float(invoice.cgst),

        float(invoice.sgst),

        float(invoice.igst),

        float(invoice.total_tax),

        float(invoice.round_off),

        float(invoice.total_amount),

        invoice.created_at.isoformat(),

    ]


# ==========================================
# CREATE SHEET CELL
# ==========================================

def _cell(value=None, fmt=None):

    if value is None:

        data = {}

    elif isinstance(value, bool):

        data = {
            "userEnteredValue": {
                "boolValue": value
            }
        }

    elif isinstance(value, (int, float, Decimal)):

        data = {
            "userEnteredValue": {
                "numberValue": float(value)
            }
        }

    else:

        if isinstance(value, (dict, list)):

            value = json.dumps(
                value,
                ensure_ascii=False,
                default=str
            )

        data = {
            "userEnteredValue": {
                "stringValue": str(value)
            }
        }

    if fmt:

        data["userEnteredFormat"] = fmt

    return data


# ==========================================
# CREATE FORMULA CELL
# ==========================================

def _formula(formula):

    return {

        "userEnteredValue": {
            "formulaValue": formula
        },

        "userEnteredFormat": MONEY_FORMAT,

    }


# ==========================================
# CREATE CLICKABLE CELL
# ==========================================

def _linked_cell(label, url):

    return _cell(

        label,

        {

            "textFormat": {

                "link": {
                    "uri": url
                },

                "underline": True,

                "foregroundColor": {
                    "red": 0.10,
                    "green": 0.40,
                    "blue": 0.85,
                },

            }

        }

    )


# ==========================================
# CREATE ROW
# ==========================================

def _row(*cells):

    return {
        "values": list(cells)
    }


# ==========================================
# VALIDATE NUMERIC ITEM VALUES
# ==========================================

def _numeric(item, keys, default=0):

    for key in keys:

        if key in item:

            value = item[key]

            if value is None or value == "":
                return default

            try:

                amount = Decimal(str(value))

                if not amount.is_finite():
                    raise InvalidOperation()

                return amount

            except (InvalidOperation, ValueError):

                raise SheetSyncError(
                    f"Invalid numeric invoice item field: {key}."
                )

    raise SheetSyncError(
        f"Invoice item is missing {keys[0]}."
    )


# ==========================================
# GENERATE COMPLETE INVOICE DETAIL ROWS
# ==========================================

def _detail_rows(invoice, monthly_sheet_id):

    rows = [

        _row(
            _cell(DETAIL_MARKER),
            _cell(str(invoice.pk))
        ),

        _row(
            _linked_cell(

                "Back to monthly summary",

                sheet_link(
                    invoice.sheet_spreadsheet_id,
                    monthly_sheet_id,
                    f"B{invoice.sheet_row}"
                ),

            )
        ),

        _row(

            _cell(

                "EDITABLE INVOICE COPY - NOT THE DATABASE INVOICE",

                HEADING_FORMAT

            )

        ),

        _row(
            _cell("Invoice Number"),
            _cell(invoice.invoice_number)
        ),

        _row(

            _cell("Invoice Date"),

            _cell(
                invoice.invoice_date.isoformat(),
                EDITABLE_FORMAT
            )

        ),

        _row(
            _cell("Draft Total (Sheets)"),
            _cell()
        ),

        _row(

            _cell("Original Total (Database)"),

            _cell(
                invoice.total_amount,
                MONEY_FORMAT
            )

        ),

        _row(

            _cell("Tax Type"),

            _cell(
                invoice.get_tax_type_display()
            )

        ),

        _row(

            _cell("Round Off"),

            _cell(

                invoice.round_off,

                {
                    **EDITABLE_FORMAT,
                    **MONEY_FORMAT
                }

            )

        ),

        _row(

            _cell("Created At"),

            _cell(
                invoice.created_at.isoformat()
            )

        ),

        _row(

            _cell("Original Amount in Words"),

            _cell(invoice.amount_in_words)

        ),

        _row(

            _cell("Original Tax Amount in Words"),

            _cell(invoice.tax_amount_in_words)

        ),

        _row(

            _cell(
                "Edit blue cells only. "
                "Draft formulas do not update Billing Management."
            )

        ),

    ]

    # ADD SECTION HELPER

    def section(title, values, editable=True):

        rows.append(

            _row(
                _cell(
                    title,
                    HEADING_FORMAT
                )
            )

        )

        if isinstance(values, dict):

            for key, value in values.items():

                rows.append(

                    _row(

                        _cell(key),

                        _cell(

                            value,

                            EDITABLE_FORMAT
                            if editable
                            else None

                        )

                    )

                )

        elif values:

            rows.append(

                _row(

                    _cell("Details"),

                    _cell(

                        values,

                        EDITABLE_FORMAT
                        if editable
                        else None

                    )

                )

            )

    # COMPANY DETAILS

    section(
        "Company Details",
        invoice.company_details
    )

    # BILL TO

    section(
        "Bill To",
        invoice.buyer_details
    )

    # SHIP TO

    section(
        "Ship To",
        invoice.consignee_details
    )

    # INVOICE DETAILS

    section(
        "Invoice Details",
        invoice.invoice_details
    )

    # CUSTOM COMPANY FIELDS

    section(
        "Custom Fields",
        invoice.custom_fields
    )

    # DECLARATION

    section(

        "Declaration",

        {
            "Text": invoice.declaration
        }

    )

    # ORIGINAL TAX SUMMARY

    section(

        "Original Tax Summary (Database)",

        invoice.tax_summary,

        editable=False

    )

    # ORIGINAL SAVED AMOUNTS

    section(

        "Original Amounts (Database)",

        {

            "Subtotal": invoice.subtotal,

            "Discount": invoice.discount,

            "Taxable Amount": invoice.taxable_amount,

            "CGST": invoice.cgst,

            "SGST": invoice.sgst,

            "IGST": invoice.igst,

            "Total Tax": invoice.total_tax,

            "Round Off": invoice.round_off,

            "Total Amount": invoice.total_amount,

        },

        editable=False

    )

    # INVOICE ITEMS HEADER

    rows.append(

        _row(

            _cell(

                "INVOICE ITEMS (editable inputs in blue)",

                HEADING_FORMAT

            )

        )

    )

    rows.append(

        _row(

            *[

                _cell(
                    heading,
                    HEADING_FORMAT
                )

                for heading in ITEM_HEADERS

            ]

        )

    )

    first = len(rows) + 1

    original_items = invoice.items or []

    if not isinstance(original_items, list):

        raise SheetSyncError(
            "Invoice items must be a list."
        )

    items = original_items + [None] * EXTRA_ITEM_ROWS

    # INVOICE ITEMS WITH AUTOMATIC FORMULAS

    for index, item in enumerate(
        items,
        start=first
    ):

        if item is None:

            inputs = [None] * 7

        else:

            if not isinstance(item, dict):

                raise SheetSyncError(
                    "Invalid invoice item."
                )

            inputs = [

                item.get(
                    "description",
                    ""
                ),

                item.get(
                    "hsn",
                    ""
                ),

                _numeric(
                    item,
                    ("quantity", "qty")
                ),

                _numeric(
                    item,
                    ("rate",)
                ),

                item.get(
                    "unit",
                    "Nos"
                ),

                _numeric(

                    item,

                    (
                        "discount",
                        "discountRate",
                        "discount_rate"
                    )

                ),

                _numeric(
                    item,
                    ("gstRate", "gst_rate")
                ),

            ]

        r = index

        def guarded(expression):

            return _formula(

                f'=IF(COUNTA(A{r}:G{r})=0,"",{expression})'

            )

        rows.append(

            _row(

                *[

                    _cell(
                        value,
                        EDITABLE_FORMAT
                    )

                    for value in inputs

                ],

                # GROSS AMOUNT

                guarded(
                    f"ROUND(C{r}*D{r},2)"
                ),

                # DISCOUNT AMOUNT

                guarded(
                    f"ROUND(H{r}*F{r}/100,2)"
                ),

                # TAXABLE AMOUNT

                guarded(
                    f"ROUND(H{r}-I{r},2)"
                ),

                # CGST

                guarded(

                    f'IF($B$8="CGST + SGST",'
                    f'ROUND(J{r}*G{r}/200,2),0)'

                ),

                # SGST

                guarded(

                    f'IF($B$8="CGST + SGST",'
                    f'ROUND(J{r}*G{r}/200,2),0)'

                ),

                # IGST

                guarded(

                    f'IF($B$8="IGST",'
                    f'ROUND(J{r}*G{r}/100,2),0)'

                ),

                # ITEM GRAND TOTAL

                guarded(
                    f"ROUND(SUM(J{r}:M{r}),2)"
                ),

            )

        )

    last = first + len(items) - 1

    # TOP LEVEL DRAFT TOTAL

    rows[5]["values"][1] = _formula(

        f"=ROUND(SUM(N{first}:N{last})+B9,2)"

    )

    # DRAFT SUBTOTAL

    rows.append(

        _row(

            _cell("Draft Subtotal"),

            _formula(
                f"=SUM(H{first}:H{last})"
            )

        )

    )

    # DRAFT DISCOUNT

    rows.append(

        _row(

            _cell("Draft Discount"),

            _formula(
                f"=SUM(I{first}:I{last})"
            )

        )

    )

    # DRAFT TAXABLE AMOUNT

    rows.append(

        _row(

            _cell("Draft Taxable"),

            _formula(
                f"=SUM(J{first}:J{last})"
            )

        )

    )

    # DRAFT TAX TOTALS

    for name, column in [

        ("CGST", "K"),

        ("SGST", "L"),

        ("IGST", "M"),

    ]:

        rows.append(

            _row(

                _cell(f"Draft {name}"),

                _formula(

                    f"=SUM({column}{first}:"
                    f"{column}{last})"

                )

            )

        )

    # GRAND TOTAL

    rows.append(

        _row(

            _cell(
                "Draft Grand Total",
                HEADING_FORMAT
            ),

            _formula("=B6")

        )

    )

    return rows, first, last


# ==========================================
# VERIFY EXISTING DETAIL TAB
# ==========================================

def _verify_detail(client, invoice, properties):

    values = client.spreadsheets().values().get(

        spreadsheetId=invoice.sheet_spreadsheet_id,

        range=a1_range(

            properties["title"],

            "A1:B1"

        ),

        valueRenderOption="FORMULA",

    ).execute(
        num_retries=0
    ).get(
        "values",
        []
    )

    if values != [

        [
            DETAIL_MARKER,
            str(invoice.pk)
        ]

    ]:

        raise SheetSyncError(

            "Detail tab belongs to another invoice "
            "or its ID was edited."

        )

    return properties


# ==========================================
# CREATE INDIVIDUAL INVOICE DETAIL TAB
# ==========================================

def _ensure_detail_sheet(
    client,
    invoice,
    monthly_sheet_id
):

    spreadsheet_id = invoice.sheet_spreadsheet_id

    title = detail_title(invoice)

    properties_list = _sheets(
        client,
        spreadsheet_id
    )

    # CHECK PREVIOUSLY CREATED DETAIL TAB

    if invoice.sheet_detail_id is not None:

        properties = next(

            (

                item

                for item in properties_list

                if item["sheetId"] == invoice.sheet_detail_id

            ),

            None,

        )

        if properties is None:

            raise SheetSyncError(

                "Previously created detail tab is missing. "
                "Restore it before retrying."

            )

        return _verify_detail(
            client,
            invoice,
            properties
        )

    # RECOVER EXISTING TAB WITHOUT OVERWRITING EDITS

    existing = next(

        (

            item

            for item in properties_list

            if item["title"] == title

        ),

        None,

    )

    if existing:

        return _verify_detail(
            client,
            invoice,
            existing
        )

    # GENERATE UNIQUE GOOGLE SHEET ID

    occupied = {

        item["sheetId"]

        for item in properties_list

    }

    gid = secrets.randbelow(
        2_147_483_646
    ) + 1

    while gid in occupied:

        gid = secrets.randbelow(
            2_147_483_646
        ) + 1

    rows, first, last = _detail_rows(
        invoice,
        monthly_sheet_id
    )

    # CREATE TAB AND CONTENT TOGETHER

    requests = [

        {

            "addSheet": {

                "properties": {

                    "sheetId": gid,

                    "title": title,

                    "gridProperties": {

                        "rowCount": max(
                            40,
                            len(rows) + 3
                        ),

                        "columnCount": 14,

                        "frozenRowCount": 3,

                    },

                }

            }

        },

        {

            "updateCells": {

                "start": {

                    "sheetId": gid,

                    "rowIndex": 0,

                    "columnIndex": 0,

                },

                "rows": rows,

                "fields": (
                    "userEnteredValue,"
                    "userEnteredFormat"
                ),

            }

        },

        # DEFAULT COLUMN WIDTH

        {

            "updateDimensionProperties": {

                "range": {

                    "sheetId": gid,

                    "dimension": "COLUMNS",

                    "startIndex": 0,

                    "endIndex": 14,

                },

                "properties": {
                    "pixelSize": 120
                },

                "fields": "pixelSize",

            }

        },

        # DESCRIPTION / CUSTOMER COLUMN WIDTH

        {

            "updateDimensionProperties": {

                "range": {

                    "sheetId": gid,

                    "dimension": "COLUMNS",

                    "startIndex": 0,

                    "endIndex": 2,

                },

                "properties": {
                    "pixelSize": 300
                },

                "fields": "pixelSize",

            }

        },

    ]

    # VALIDATE NUMERIC INPUTS

    for column, low, high in [

        (2, 0.001, None),

        (3, 0, None),

        (5, 0, 100),

        (6, 0, 100),

    ]:

        condition = {

            "type": (

                "NUMBER_GREATER_THAN_EQ"

                if high is None

                else "NUMBER_BETWEEN"

            ),

            "values": [

                {
                    "userEnteredValue": str(low)
                }

            ] + (

                []

                if high is None

                else [

                    {
                        "userEnteredValue": str(high)
                    }

                ]

            ),

        }

        requests.append({

            "setDataValidation": {

                "range": {

                    "sheetId": gid,

                    "startRowIndex": first - 1,

                    "endRowIndex": last,

                    "startColumnIndex": column,

                    "endColumnIndex": column + 1,

                },

                "rule": {

                    "condition": condition,

                    "strict": True,

                    "showCustomUi": True,

                },

            }

        })

    try:

        result = client.spreadsheets().batchUpdate(

            spreadsheetId=spreadsheet_id,

            body={
                "requests": requests
            },

        ).execute(num_retries=0)

        return (

            result["replies"][0]

            ["addSheet"]["properties"]

        )

    except HttpError as exc:

        if exc.resp.status != 400:
            raise

        properties = _sheet_properties(
            client,
            spreadsheet_id,
            title
        )

        if properties is None:
            raise

        return _verify_detail(
            client,
            invoice,
            properties
        )


# ==========================================
# WRITE MONTHLY INVOICE AND CLICKABLE LINK
# ==========================================

def _write_invoice(
    client,
    invoice,
    month,
    detail=None
):

    row_number = invoice.sheet_row

    title = month["title"]

    spreadsheet_id = invoice.sheet_spreadsheet_id

    response = client.spreadsheets().values().batchGet(

        spreadsheetId=spreadsheet_id,

        ranges=[

            a1_range(
                title,
                "A1:T1"
            ),

            a1_range(
                title,
                f"A{row_number}:T{row_number}"
            ),

            a1_range(
                title,
                "A2:A"
            ),

        ],

        valueRenderOption="FORMULA",

    ).execute(num_retries=0)

    headers, target, ids = response["valueRanges"]

    header = (

        headers.get("values") or [[]]

    )[0]

    row = (

        target.get("values") or [[]]

    )[0]

    # PROTECT EXISTING HEADERS

    if (

        any(cell != "" for cell in header)

        and header not in (
            HEADERS,
            ALL_HEADERS
        )

    ):

        raise SheetSyncError(

            "Monthly tab header does not match "
            "invoice export layout."

        )

    # PROTECT EXISTING RESERVED ROW

    occupied = any(
        cell != ""
        for cell in row
    )

    if occupied and row[0] != str(invoice.pk):

        raise SheetSyncError(
            "Reserved row contains other data."
        )

    # PREVENT DUPLICATE INVOICES

    for index, cells in enumerate(

        ids.get("values", []),

        start=2

    ):

        if (

            cells

            and cells[0] == str(invoice.pk)

            and index != row_number

        ):

            raise SheetSyncError(

                "Invoice ID is already present "
                "at a different row."

            )

    # DRAFT TOTAL FORMULA

    if detail is not None:

        draft_formula = "=" + a1_range(

            detail["title"],

            DRAFT_TOTAL_CELL

        )

        if (

            len(row) > 19

            and row[19] not in (
                "",
                draft_formula
            )

        ):

            raise SheetSyncError(

                "Draft total cell contains unrelated data."

            )

    # UPDATE CELL HELPER

    def update(
        start_row,
        start_col,
        cells,
        fields="userEnteredValue"
    ):

        return {

            "updateCells": {

                "start": {

                    "sheetId": month["sheetId"],

                    "rowIndex": start_row,

                    "columnIndex": start_col,

                },

                "rows": [
                    _row(*cells)
                ],

                "fields": fields,

            }

        }

    requests = []

    # INITIALIZE HEADERS

    if not header or not any(
        cell != ""
        for cell in header
    ):

        requests.append(

            update(

                0,

                0,

                [
                    _cell(heading)
                    for heading in ALL_HEADERS
                ],

            )

        )

    # ADD NEW COLUMN TO OLD MONTHLY TABS

    elif header == HEADERS:

        requests.append(

            update(

                0,

                19,

                [
                    _cell(DRAFT_HEADER)
                ],

            )

        )

    # WRITE INVOICE IF RESERVED ROW IS EMPTY

    if not occupied:

        requests.append(

            update(

                row_number - 1,

                0,

                [

                    _cell(value)

                    for value in invoice_values(
                        invoice
                    )

                ],

            )

        )

    # CREATE CLICKABLE INVOICE NUMBER

    if detail is not None:

        requests.append(

            update(

                row_number - 1,

                1,

                [

                    _linked_cell(

                        invoice.invoice_number,

                        sheet_link(

                            spreadsheet_id,

                            detail["sheetId"]

                        )

                    )

                ],

                (

                    "userEnteredValue,"

                    "userEnteredFormat.textFormat.link,"

                    "userEnteredFormat.textFormat.underline,"

                    "userEnteredFormat.textFormat.foregroundColor"

                ),

            )

        )

        # UPDATE DRAFT TOTAL COLUMN

        requests.append(

            update(

                row_number - 1,

                19,

                [
                    _formula(draft_formula)
                ],

                (
                    "userEnteredValue,"
                    "userEnteredFormat.numberFormat"
                ),

            )

        )

    if requests:

        client.spreadsheets().batchUpdate(

            spreadsheetId=spreadsheet_id,

            body={
                "requests": requests
            },

        ).execute(num_retries=0)


# ==========================================
# MAIN INVOICE SYNCHRONIZATION
# ==========================================

def sync_invoice(invoice_id, client=None):

    owned_client = None

    try:

        # RESERVE DATABASE DESTINATION

        invoice, should_write = _reserve_destination(
            invoice_id
        )

        if not should_write:

            return True

        # INITIALIZE CLIENT

        if client is None:

            owned_client = build_client()

            client = owned_client

        # ENSURE MONTHLY TAB EXISTS

        month = _ensure_sheet(

            client,

            invoice.sheet_spreadsheet_id,

            invoice.sheet_tab,

            invoice.sheet_row,

        )

        # SAVE NORMAL MONTHLY INVOICE FIRST

        _write_invoice(

            client,

            invoice,

            month

        )

        # CREATE COMPLETE DETAIL TAB

        detail = _ensure_detail_sheet(

            client,

            invoice,

            month["sheetId"]

        )

        # SAVE DETAIL TAB ID

        Invoice.objects.filter(

            pk=invoice_id,

            sheet_detail_id__isnull=True

        ).update(

            sheet_detail_id=detail["sheetId"]

        )

        invoice.refresh_from_db(

            fields=[
                "sheet_detail_id"
            ]

        )

        if invoice.sheet_detail_id != detail["sheetId"]:

            raise SheetSyncError(
                "Conflicting invoice detail destination."
            )

        # ADD MONTHLY INVOICE NUMBER LINK

        _write_invoice(

            client,

            invoice,

            month,

            detail

        )

        # MARK AS SUCCESSFULLY SYNCHRONIZED

        Invoice.objects.filter(

            pk=invoice_id

        ).update(

            sheet_sync_status=(
                Invoice.SheetSyncStatus.SYNCED
            ),

            sheet_sync_error="",

            sheet_synced_at=timezone.now(),

            sheet_detail_linked_at=timezone.now(),

        )

        return True

    except Exception as exc:

        _record_failure(

            invoice_id,

            safe_error(exc)

        )

        return False

    finally:

        if owned_client is not None:

            try:

                owned_client.close()

            except Exception:

                pass