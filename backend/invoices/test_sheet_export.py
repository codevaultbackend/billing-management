from datetime import date, datetime, timezone

from decimal import Decimal

from types import SimpleNamespace

from unittest.mock import Mock

from uuid import uuid4

from django.test import SimpleTestCase

from .google_sheets import (
    HEADERS,
    ALL_HEADERS,
    DETAIL_MARKER,
    SheetSyncError,
    _detail_rows,
    _ensure_detail_sheet,
    _ensure_sheet,
    _write_invoice,
    detail_title,
    month_title,
)


# ==========================================
# SAMPLE INVOICE
# ==========================================

def sample_invoice():

    return SimpleNamespace(

        pk=uuid4(),

        sheet_spreadsheet_id="example-id",

        sheet_tab="December 2026",

        sheet_row=2,

        sheet_detail_id=None,

        invoice_number="INV-0001",

        invoice_date=date(2026, 12, 24),

        company_details={
            "name": "Example Company"
        },

        buyer_details={
            "name": "=literal text",
            "gstin": "TEST"
        },

        consignee_details={
            "name": "Example Buyer"
        },

        invoice_details={
            "PO Number": "PO-01"
        },

        custom_fields={
            "Site": "Example Site"
        },

        items=[

            {

                "description": "=literal item",

                "hsn": "0012",

                "quantity": "1",

                "rate": "10000",

                "unit": "Nos",

                "discount": "0",

                "gstRate": "18",

            }

        ],

        tax_summary=[],

        declaration="Example declaration",

        amount_in_words=(
            "Eleven thousand eight hundred"
        ),

        tax_amount_in_words=(
            "One thousand eight hundred"
        ),

        get_tax_type_display=lambda: "CGST + SGST",

        subtotal=Decimal("10000"),

        discount=Decimal("0"),

        taxable_amount=Decimal("10000"),

        cgst=Decimal("900"),

        sgst=Decimal("900"),

        igst=Decimal("0"),

        total_tax=Decimal("1800"),

        round_off=Decimal("0"),

        total_amount=Decimal("11800"),

        created_at=datetime(
            2026,
            12,
            24,
            tzinfo=timezone.utc
        ),

    )


# ==========================================
# MOCK GOOGLE SHEETS CLIENT
# ==========================================

def fake_client(
    header=None,
    target=None,
    ids=None
):

    client = Mock()

    values = (

        client.spreadsheets.return_value

        .values.return_value

    )

    values.batchGet.return_value.execute.return_value = {

        "valueRanges": [

            {
                "values": [header]
            } if header else {},

            {
                "values": [target]
            } if target else {},

            {
                "values": ids
            } if ids else {},

        ]

    }

    return client


# ==========================================
# SAMPLE MONTH TAB PROPERTIES
# ==========================================

def month_props():

    return {

        "title": "December 2026",

        "sheetId": 123,

        "gridProperties": {

            "rowCount": 1000,

            "columnCount": 26,

        },

    }


# ==========================================
# SAMPLE DETAIL TAB PROPERTIES
# ==========================================

def detail_props(invoice):

    return {

        "title": detail_title(invoice),

        "sheetId": 456,

    }


# ==========================================
# FETCH API REQUESTS
# ==========================================

def requests_for(client):

    return (

        client.spreadsheets.return_value

        .batchUpdate.call_args.kwargs

        ["body"]["requests"]

    )


# ==========================================
# GOOGLE SHEETS TEST CASES
# ==========================================

class SheetExportTests(SimpleTestCase):

    # ==========================================
    # TEST MONTH GENERATION
    # ==========================================

    def test_month_from_invoice_date(self):

        self.assertEqual(

            month_title(
                date(2026, 12, 31)
            ),

            "December 2026"

        )

        self.assertEqual(

            month_title(
                date(2027, 1, 1)
            ),

            "January 2027"

        )

    # ==========================================
    # TEST AUTOMATIC MONTH TAB CREATION
    # ==========================================

    def test_create_missing_month_tab(self):

        client = Mock()

        sheets = client.spreadsheets.return_value

        sheets.get.return_value.execute.return_value = {

            "sheets": []

        }

        sheets.batchUpdate.return_value.execute.return_value = {

            "replies": [

                {

                    "addSheet": {

                        "properties": month_props()

                    }

                }

            ]

        }

        self.assertEqual(

            _ensure_sheet(

                client,

                "example-id",

                "December 2026",

                2

            ),

            month_props()

        )

        self.assertEqual(

            requests_for(client)[0]

            ["addSheet"]["properties"]["title"],

            "December 2026"

        )

    # ==========================================
    # TEST FIRST EXPORT
    # ==========================================

    def test_first_write_uses_literal_text_and_original_amount(self):

        invoice = sample_invoice()

        client = fake_client()

        _write_invoice(

            client,

            invoice,

            month_props()

        )

        requests = requests_for(client)

        headers = (

            requests[0]["updateCells"]

            ["rows"][0]["values"]

        )

        self.assertEqual(

            [

                cell["userEnteredValue"]["stringValue"]

                for cell in headers

            ],

            ALL_HEADERS

        )

        cells = (

            requests[1]["updateCells"]

            ["rows"][0]["values"]

        )

        self.assertEqual(

            cells[0]["userEnteredValue"]["stringValue"],

            str(invoice.pk)

        )

        self.assertEqual(

            cells[4]["userEnteredValue"],

            {
                "stringValue": "=literal text"
            }

        )

        self.assertEqual(

            cells[17]["userEnteredValue"],

            {
                "numberValue": 11800.0
            }

        )

    # ==========================================
    # TEST BACKFILL AND CLICKABLE LINK
    # ==========================================

    def test_backfill_preserves_existing_row_except_link_and_draft(self):

        invoice = sample_invoice()

        client = fake_client(

            HEADERS,

            [
                str(invoice.pk),
                "INV-0001"
            ],

            [
                [str(invoice.pk)]
            ]

        )

        _write_invoice(

            client,

            invoice,

            month_props(),

            detail_props(invoice)

        )

        requests = requests_for(client)

        self.assertEqual(
            len(requests),
            3
        )

        self.assertEqual(

            [

                request["updateCells"]["start"]["columnIndex"]

                for request in requests

            ],

            [19, 1, 19]

        )

        linked = (

            requests[1]["updateCells"]

            ["rows"][0]["values"][0]

        )

        self.assertEqual(

            linked["userEnteredValue"],

            {
                "stringValue": "INV-0001"
            }

        )

        self.assertIn(

            "#gid=456",

            linked["userEnteredFormat"]

            ["textFormat"]["link"]["uri"]

        )

        draft = (

            requests[2]["updateCells"]

            ["rows"][0]["values"][0]

        )

        self.assertEqual(

            draft["userEnteredValue"]["formulaValue"],

            f"='{detail_title(invoice)}'!B6"

        )

    # ==========================================
    # TEST MONTHLY SUMMARY RETRY PROTECTION
    # ==========================================

    def test_retry_without_detail_does_not_rewrite_existing_summary(self):

        invoice = sample_invoice()

        client = fake_client(

            ALL_HEADERS,

            [str(invoice.pk)],

            [[str(invoice.pk)]]

        )

        _write_invoice(

            client,

            invoice,

            month_props()

        )

        client.spreadsheets.return_value.batchUpdate.assert_not_called()

    # ==========================================
    # TEST CONFLICTING ROW PROTECTION
    # ==========================================

    def test_conflicting_row_is_not_overwritten(self):

        invoice = sample_invoice()

        client = fake_client(

            HEADERS,

            ["other-id"]

        )

        with self.assertRaises(SheetSyncError):

            _write_invoice(

                client,

                invoice,

                month_props(),

                detail_props(invoice)

            )

        client.spreadsheets.return_value.batchUpdate.assert_not_called()

    # ==========================================
    # TEST EXISTING HEADER PROTECTION
    # ==========================================

    def test_existing_header_is_not_overwritten(self):

        invoice = sample_invoice()

        client = fake_client(
            ["Other header"]
        )

        with self.assertRaises(SheetSyncError):

            _write_invoice(

                client,

                invoice,

                month_props()

            )

        client.spreadsheets.return_value.batchUpdate.assert_not_called()

    # ==========================================
    # TEST MOVED INVOICE PROTECTION
    # ==========================================

    def test_moved_invoice_is_not_duplicated(self):

        invoice = sample_invoice()

        client = fake_client(

            HEADERS,

            ids=[

                [],

                [str(invoice.pk)],

            ]

        )

        with self.assertRaises(SheetSyncError):

            _write_invoice(

                client,

                invoice,

                month_props()

            )

        client.spreadsheets.return_value.batchUpdate.assert_not_called()

    # ==========================================
    # TEST EXISTING DRAFT VALUE PROTECTION
    # ==========================================

    def test_existing_unrelated_draft_value_is_not_overwritten(self):

        invoice = sample_invoice()

        client = fake_client(

            ALL_HEADERS,

            [str(invoice.pk)] + [""] * 18 + [999]

        )

        with self.assertRaises(SheetSyncError):

            _write_invoice(

                client,

                invoice,

                month_props(),

                detail_props(invoice)

            )

        client.spreadsheets.return_value.batchUpdate.assert_not_called()

    # ==========================================
    # TEST DETAIL TAB CELLS AND FORMULAS
    # ==========================================

    def test_detail_cells_and_formulas(self):

        invoice = sample_invoice()

        rows, first, last = _detail_rows(
            invoice,
            123
        )

        self.assertEqual(

            last - first + 1,

            6

        )

        cells = rows[first - 1]["values"]

        self.assertEqual(

            cells[0]["userEnteredValue"],

            {
                "stringValue": "=literal item"
            }

        )

        self.assertEqual(

            cells[1]["userEnteredValue"],

            {
                "stringValue": "0012"
            }

        )

        self.assertEqual(

            cells[6]["userEnteredValue"],

            {
                "numberValue": 18.0
            }

        )

        self.assertIn(

            "ROUND(",

            cells[13]["userEnteredValue"]["formulaValue"]

        )

        self.assertEqual(

            rows[5]["values"][1]

            ["userEnteredValue"]["formulaValue"],

            f"=ROUND(SUM(N{first}:N{last})+B9,2)"

        )

    # ==========================================
    # TEST INVALID ITEM STRUCTURE
    # ==========================================

    def test_missing_item_field_fails_instead_of_guessing(self):

        invoice = sample_invoice()

        del invoice.items[0]["gstRate"]

        with self.assertRaises(SheetSyncError):

            _detail_rows(
                invoice,
                123
            )

    # ==========================================
    # TEST DETAIL TAB ATOMIC CREATION
    # ==========================================

    def test_new_detail_created_atomically(self):

        invoice = sample_invoice()

        client = Mock()

        sheets = client.spreadsheets.return_value

        sheets.get.return_value.execute.return_value = {

            "sheets": []

        }

        sheets.batchUpdate.return_value.execute.return_value = {

            "replies": [

                {

                    "addSheet": {

                        "properties": detail_props(invoice)

                    }

                }

            ]

        }

        _ensure_detail_sheet(

            client,

            invoice,

            123

        )

        requests = requests_for(client)

        gid = (

            requests[0]["addSheet"]

            ["properties"]["sheetId"]

        )

        self.assertEqual(

            requests[1]["updateCells"]["start"]["sheetId"],

            gid

        )

        self.assertEqual(

            requests[1]["updateCells"]

            ["rows"][0]["values"][1]["userEnteredValue"],

            {
                "stringValue": str(invoice.pk)
            }

        )

    # ==========================================
    # TEST EXISTING DETAIL TAB PROTECTION
    # ==========================================

    def test_existing_detail_is_not_rewritten(self):

        invoice = sample_invoice()

        invoice.sheet_detail_id = 456

        client = Mock()

        sheets = client.spreadsheets.return_value

        props = detail_props(invoice)

        sheets.get.return_value.execute.return_value = {

            "sheets": [

                {
                    "properties": props
                }

            ]

        }

        sheets.values.return_value.get.return_value.execute.return_value = {

            "values": [

                [
                    DETAIL_MARKER,
                    str(invoice.pk)
                ]

            ]

        }

        self.assertEqual(

            _ensure_detail_sheet(

                client,

                invoice,

                123

            ),

            props

        )

        sheets.batchUpdate.assert_not_called()

    # ==========================================
    # TEST DETAIL TAB RECOVERY
    # ==========================================

    def test_recovers_detail_by_title_without_rewriting(self):

        invoice = sample_invoice()

        client = Mock()

        sheets = client.spreadsheets.return_value

        props = detail_props(invoice)

        sheets.get.return_value.execute.return_value = {

            "sheets": [

                {
                    "properties": props
                }

            ]

        }

        sheets.values.return_value.get.return_value.execute.return_value = {

            "values": [

                [
                    DETAIL_MARKER,
                    str(invoice.pk)
                ]

            ]

        }

        self.assertEqual(

            _ensure_detail_sheet(

                client,

                invoice,

                123

            ),

            props

        )

        sheets.batchUpdate.assert_not_called()

    # ==========================================
    # TEST DELETED DETAIL TAB PROTECTION
    # ==========================================

    def test_deleted_recorded_detail_is_not_recreated(self):

        invoice = sample_invoice()

        invoice.sheet_detail_id = 456

        client = Mock()

        sheets = client.spreadsheets.return_value

        sheets.get.return_value.execute.return_value = {

            "sheets": []

        }

        with self.assertRaises(SheetSyncError):

            _ensure_detail_sheet(

                client,

                invoice,

                123

            )

        sheets.batchUpdate.assert_not_called()

    # ==========================================
    # TEST DETAIL UUID CONFLICT PROTECTION
    # ==========================================

    def test_detail_marker_conflict_does_not_overwrite(self):

        invoice = sample_invoice()

        client = Mock()

        sheets = client.spreadsheets.return_value

        sheets.get.return_value.execute.return_value = {

            "sheets": [

                {

                    "properties": detail_props(invoice)

                }

            ]

        }

        sheets.values.return_value.get.return_value.execute.return_value = {

            "values": [

                [
                    DETAIL_MARKER,
                    "some-other-uuid"
                ]

            ]

        }

        with self.assertRaises(SheetSyncError):

            _ensure_detail_sheet(

                client,

                invoice,

                123

            )

        sheets.batchUpdate.assert_not_called()