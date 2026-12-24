import logging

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


# ==========================================
# MONTH CONFIGURATION
# ==========================================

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
# GOOGLE SHEET HEADERS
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

LAST_COLUMN = "S"


# ==========================================
# CUSTOM EXCEPTION
# ==========================================

class SheetSyncError(Exception):

    pass


# ==========================================
# GENERATE MONTH TAB NAME
# ==========================================

def month_title(invoice_date):

    month = MONTHS[
        invoice_date.month - 1
    ]

    return f"{month} {invoice_date.year}"


# ==========================================
# GOOGLE SHEETS RANGE
# ==========================================

def a1_range(title, cells):

    escaped = title.replace(
        "'",
        "''"
    )

    return f"'{escaped}'!{cells}"


# ==========================================
# CREATE GOOGLE SHEETS CLIENT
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

        max_refresh_attempts=1

    )

    return build(

        "sheets",

        "v4",

        http=http,

        cache_discovery=False,

        static_discovery=True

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

            400: "Invalid Google Sheets request or layout.",

            401: "Google authentication failed.",

            403: "Check Google API, Editor access or quota.",

            404: "Spreadsheet not found. Check ID and access.",

            429: "Google API rate limit exceeded. Retry later.",

        }

        message = messages.get(

            code,

            "Google request failed. Retry later."

        )

        return f"Google HTTP {code}: {message}"

    if isinstance(exc, GoogleAuthError):

        return (

            "Google authentication or connection failed."

        )

    return (

        "Sheets synchronization failed "

        f"({type(exc).__name__})."

    )


# ==========================================
# RECORD FAILED SYNCHRONIZATION
# ==========================================

def _record_failure(invoice_id, message):

    Invoice.objects.filter(

        pk=invoice_id,

        sheet_sync_status__in=[

            Invoice.SheetSyncStatus.PENDING,

            Invoice.SheetSyncStatus.FAILED,

        ]

    ).update(

        sheet_sync_status=Invoice.SheetSyncStatus.FAILED,

        sheet_sync_error=message[:500],

        sheet_sync_attempted_at=timezone.now()

    )

    logger.warning(

        "Invoice %s Sheets sync failed: %s",

        invoice_id,

        message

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

        # Lock company row

        company = Company.objects.select_for_update().get(

            pk=company_id

        )

        # Lock invoice row

        invoice = Invoice.objects.select_for_update().get(

            pk=invoice_id

        )

        # Already successfully synced

        if (

            invoice.sheet_sync_status

            == Invoice.SheetSyncStatus.SYNCED

        ):

            return invoice, False

        # Check valid synchronization state

        if invoice.sheet_sync_status not in (

            Invoice.SheetSyncStatus.PENDING,

            Invoice.SheetSyncStatus.FAILED,

        ):

            raise SheetSyncError(

                "Invoice is not queued for synchronization."

            )

        # Reserve the destination only once

        if invoice.sheet_row is None:

            sheet_id = company.google_sheet_id.strip()

            if not sheet_id:

                raise SheetSyncError(

                    "Company Google spreadsheet ID is missing."

                )

            # Ensure that spreadsheet is not associated
            # with another company's previous exports

            if Invoice.objects.filter(

                sheet_spreadsheet_id=sheet_id

            ).exclude(

                company_id=company_id

            ).exists():

                raise SheetSyncError(

                    "Spreadsheet belongs to another company."

                )

            # Generate month from invoice date

            tab = month_title(

                invoice.invoice_date

            )

            # Fetch last reserved row

            last_row = Invoice.objects.filter(

                sheet_spreadsheet_id=sheet_id,

                sheet_tab=tab

            ).aggregate(

                last=Max("sheet_row")

            )["last"]

            # Save reserved destination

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
# FETCH MONTH TAB INFORMATION
# ==========================================

def _sheet_properties(
    client,
    spreadsheet_id,
    title
):

    result = client.spreadsheets().get(

        spreadsheetId=spreadsheet_id,

        fields=(

            "sheets(properties("

            "sheetId,title,"

            "gridProperties(rowCount,columnCount)"

            "))"

        )

    ).execute(num_retries=0)

    for sheet in result.get("sheets", []):

        properties = sheet["properties"]

        if properties["title"] == title:

            return properties

    return None


# ==========================================
# CREATE MONTH TAB IF NOT AVAILABLE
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

                }

            ).execute(num_retries=0)

            properties = (

                result["replies"][0]["addSheet"]["properties"]

            )

        except HttpError as exc:

            if exc.resp.status != 400:

                raise

            # Handle concurrent month creation

            properties = _sheet_properties(

                client,

                spreadsheet_id,

                title

            )

            if properties is None:

                raise

    grid = properties.get("gridProperties")

    if not grid:

        raise SheetSyncError(

            "Monthly tab is not a normal spreadsheet grid."

        )

    requests = []

    # Increase available rows automatically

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

    # Increase available columns automatically

    if grid["columnCount"] < len(HEADERS):

        requests.append({

            "appendDimension": {

                "sheetId": properties["sheetId"],

                "dimension": "COLUMNS",

                "length": (

                    len(HEADERS) - grid["columnCount"]

                ),

            }

        })

    if requests:

        client.spreadsheets().batchUpdate(

            spreadsheetId=spreadsheet_id,

            body={

                "requests": requests

            }

        ).execute(num_retries=0)


# ==========================================
# PREPARE INVOICE DATA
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
# WRITE INVOICE DATA TO GOOGLE SHEET
# ==========================================

def _write_invoice(client, invoice):

    spreadsheet_id = invoice.sheet_spreadsheet_id

    title = invoice.sheet_tab

    row_number = invoice.sheet_row

    # Ensure monthly tab exists

    _ensure_sheet(

        client,

        spreadsheet_id,

        title,

        row_number

    )

    # Header range

    header_range = a1_range(

        title,

        f"A1:{LAST_COLUMN}1"

    )

    # Reserved invoice row

    row_range = a1_range(

        title,

        f"A{row_number}:{LAST_COLUMN}{row_number}"

    )

    # Invoice ID column

    ids_range = a1_range(

        title,

        "A2:A"

    )

    values = client.spreadsheets().values()

    response = values.batchGet(

        spreadsheetId=spreadsheet_id,

        ranges=[

            header_range,

            row_range,

            ids_range,

        ],

        valueRenderOption="FORMULA"

    ).execute(num_retries=0)

    headers, target, ids = response["valueRanges"]

    existing_header = (

        headers.get("values") or [[]]

    )[0]

    existing_row = (

        target.get("values") or [[]]

    )[0]

    # Prevent unrelated header overwrite

    if (

        any(cell != "" for cell in existing_header)

        and existing_header != HEADERS

    ):

        raise SheetSyncError(

            "Monthly tab header does not match invoice export layout."

        )

    # Prevent conflicting row overwrite

    if any(cell != "" for cell in existing_row):

        if existing_row[0] != str(invoice.pk):

            raise SheetSyncError(

                "Reserved row contains other data."

            )

    # Detect invoice manually moved to another row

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

                "Invoice ID is already present at a different row."

            )

    # Prepare invoice write request

    data = [

        {

            "range": row_range,

            "values": [

                invoice_values(invoice)

            ],

        }

    ]

    # Automatically add headers

    if existing_header != HEADERS:

        data.insert(

            0,

            {

                "range": header_range,

                "values": [

                    HEADERS

                ],

            }

        )

    # RAW prevents user text becoming a formula

    values.batchUpdate(

        spreadsheetId=spreadsheet_id,

        body={

            "valueInputOption": "RAW",

            "data": data,

        }

    ).execute(num_retries=0)


# ==========================================
# MAIN INVOICE SYNCHRONIZATION
# ==========================================

def sync_invoice(invoice_id, client=None):

    owned_client = None

    try:

        # Reserve destination

        invoice, should_write = _reserve_destination(

            invoice_id

        )

        # Invoice already synced

        if not should_write:

            return True

        # Initialize Google client

        if client is None:

            owned_client = build_client()

            client = owned_client

        # Write invoice

        _write_invoice(

            client,

            invoice

        )

        # Update synchronization status

        Invoice.objects.filter(

            pk=invoice_id

        ).update(

            sheet_sync_status=Invoice.SheetSyncStatus.SYNCED,

            sheet_sync_error="",

            sheet_synced_at=timezone.now()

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